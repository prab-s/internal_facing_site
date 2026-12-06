"""Small, provider-neutral SMTP email abstraction."""

from __future__ import annotations

import os
import base64
import hashlib
import smtplib
import socket
import ssl
from email.utils import formatdate, make_msgid
from dataclasses import dataclass
from email.message import EmailMessage
from collections.abc import Sequence

from cryptography.fernet import Fernet


_TRUE_VALUES = {"1", "true", "yes", "on"}
SMTP_SECURITY_MODES = {"starttls", "ssl", "none"}


class SMTPDiagnosticError(RuntimeError):
    """A safe, staged SMTP error suitable for support diagnostics."""

    def __init__(self, stage: str, code: str, message: str, detail: str = ""):
        self.stage = stage
        self.code = code
        self.user_message = message
        self.detail = detail[:240]
        super().__init__(message)


def _env_flag(value: str) -> bool:
    return value.strip().lower() in _TRUE_VALUES


@dataclass(frozen=True)
class SMTPConfig:
    host: str = ""
    port: int = 587
    username: str = ""
    password: str = ""
    use_tls: bool = True
    from_address: str = ""
    security: str = ""

    @classmethod
    def from_environment(cls) -> "SMTPConfig":
        port_value = os.getenv("SMTP_PORT", "587").strip() or "587"
        try:
            port = int(port_value)
        except ValueError as exc:
            raise ValueError("SMTP_PORT must be an integer") from exc

        security = os.getenv("SMTP_SECURITY", "").strip().lower()
        use_tls = _env_flag(os.getenv("SMTP_USE_TLS", "true"))
        if security in SMTP_SECURITY_MODES:
            use_tls = security == "starttls"
        return cls(
            host=os.getenv("SMTP_HOST", "").strip(),
            port=port,
            username=os.getenv("SMTP_USERNAME", "").strip(),
            password=os.getenv("SMTP_PASSWORD", ""),
            use_tls=use_tls,
            from_address=os.getenv("SMTP_FROM_ADDRESS", "").strip(),
            security=security,
        )

    @property
    def security_mode(self) -> str:
        mode = (self.security or "").strip().lower()
        if mode in SMTP_SECURITY_MODES:
            return mode
        return "starttls" if self.use_tls else "none"

    @property
    def is_configured(self) -> bool:
        if not self.host or not self.from_address or self.port <= 0:
            return False
        return bool(self.username) == bool(self.password)


def _fernet(secret: str | None = None) -> Fernet:
    application_secret = secret if secret is not None else os.getenv("SESSION_SECRET", "")
    if not application_secret:
        raise ValueError("SESSION_SECRET is required to protect SMTP credentials")
    key = base64.urlsafe_b64encode(hashlib.sha256(application_secret.encode("utf-8")).digest())
    return Fernet(key)


def encrypt_smtp_password(password: str, secret: str | None = None) -> str:
    return _fernet(secret).encrypt(password.encode("utf-8")).decode("ascii")


def decrypt_smtp_password(encrypted_password: str | None, secret: str | None = None) -> str:
    if not encrypted_password:
        return ""
    return _fernet(secret).decrypt(encrypted_password.encode("ascii")).decode("utf-8")


def send_email(
    recipient: str | Sequence[str],
    subject: str,
    body: str,
    *,
    html_body: str | None = None,
    reply_to: str | None = None,
    attachments: Sequence[dict] | None = None,
    config: SMTPConfig | None = None,
) -> bool:
    """Send a plain-text email, or return False without connecting if unconfigured."""
    smtp = config or SMTPConfig.from_environment()
    if not smtp.is_configured:
        return False

    recipients = [recipient] if isinstance(recipient, str) else list(recipient)
    recipients = [address.strip() for address in recipients if address.strip()]
    if not recipients:
        raise ValueError("At least one email recipient is required")

    message = EmailMessage()
    message["To"] = ", ".join(recipients)
    message["From"] = smtp.from_address
    message["Subject"] = subject
    message["Date"] = formatdate(localtime=False, usegmt=True)
    message["Message-ID"] = make_msgid()
    if reply_to:
        message["Reply-To"] = reply_to
    message.set_content(body)
    if html_body:
        message.add_alternative(html_body, subtype="html")
    for attachment in attachments or []:
        content = attachment.get("content", b"")
        if isinstance(content, str):
            content = content.encode("utf-8")
        if html_body and attachment.get("disposition") == "inline" and attachment.get("cid"):
            # Add the PNG to the HTML alternative's multipart/related section.
            # This is inline content, not a downloadable email attachment.
            html_part = message.get_payload()[-1]
            html_part.add_related(
                content,
                maintype=attachment.get("maintype", "application"),
                subtype=attachment.get("subtype", "octet-stream"),
                cid=f"<{attachment['cid'].strip('<>')}>",
            )
        else:
            message.add_attachment(
                content,
                maintype=attachment.get("maintype", "application"),
                subtype=attachment.get("subtype", "octet-stream"),
                filename=attachment.get("filename", "attachment"),
            )

    server = None
    try:
        server = _open_smtp_connection(smtp)
        if smtp.username:
            try:
                server.login(smtp.username, smtp.password)
            except Exception as exc:
                raise _diagnostic_error("authentication", exc) from exc
        try:
            refused = server.send_message(message)
            if refused:
                raise SMTPDiagnosticError(
                    "message_submission", "smtp_partial_rejection",
                    "The SMTP server accepted some recipients but rejected others. Do not resend to all recipients.",
                    ", ".join(sorted(refused)),
                )
        except SMTPDiagnosticError:
            raise
        except Exception as exc:
            raise _diagnostic_error("message_submission", exc) from exc
    finally:
        _close_smtp_connection(server)
    return True


def smtp_connection_test(config: SMTPConfig) -> None:
    """Open, negotiate, and authenticate SMTP without sending a message."""
    server = None
    try:
        server = _open_smtp_connection(config)
        if config.username:
            try:
                server.login(config.username, config.password)
            except Exception as exc:
                raise _diagnostic_error("authentication", exc) from exc
    finally:
        _close_smtp_connection(server)


def _close_smtp_connection(server):
    if server is None:
        return
    try:
        server.quit()
    except Exception:
        pass
    finally:
        try:
            server.close()
        except Exception:
            pass


def _open_smtp_connection(smtp: SMTPConfig):
    if not smtp.is_configured:
        raise SMTPDiagnosticError(
            "configuration",
            "smtp_not_configured",
            "Complete the SMTP host, port, and From address before testing.",
        )

    # Construct first so greeting/handshake failures cannot strand an open socket.
    server = None
    stage = "connection"
    try:
        if smtp.security_mode == "ssl":
            server = smtplib.SMTP_SSL(timeout=20, context=ssl.create_default_context())
        else:
            server = smtplib.SMTP(timeout=20)
        # SMTP_SSL.connect uses _host for certificate hostname verification.
        server._host = smtp.host
        original_getreply = server.getreply

        def read_greeting():
            nonlocal stage
            stage = "greeting"
            return original_getreply()

        server.getreply = read_greeting
        try:
            code, greeting = server.connect(smtp.host, smtp.port)
        finally:
            server.getreply = original_getreply
        if code != 220:
            raise smtplib.SMTPConnectError(code, greeting)
        stage = "ehlo"
        code, reply = server.ehlo()
        if code != 250:
            raise smtplib.SMTPHeloError(code, reply)
        if smtp.security_mode == "starttls":
            stage = "tls"
            server.starttls(context=ssl.create_default_context())
            stage = "ehlo"
            code, reply = server.ehlo()
            if code != 250:
                raise smtplib.SMTPHeloError(code, reply)
        return server
    except Exception as exc:
        if server is not None:
            try:
                server.close()
            except Exception:
                pass
        raise _diagnostic_error(stage, exc) from exc


def _diagnostic_error(stage: str, exc: Exception) -> SMTPDiagnosticError:
    detail = str(exc).strip()
    if isinstance(exc, (socket.gaierror,)):
        return SMTPDiagnosticError(stage, "smtp_dns_failed", "The SMTP host could not be resolved.", detail)
    if isinstance(exc, (TimeoutError, socket.timeout)) or (
        isinstance(exc, smtplib.SMTPServerDisconnected) and "timed out" in detail.lower()
    ):
        message = {
            "connection": "Timed out establishing the SMTP connection. Sign-in was not attempted.",
            "greeting": "The connection opened, but the SMTP server did not send its greeting in time. Sign-in was not attempted.",
            "ehlo": "The SMTP server did not respond to the greeting exchange in time.",
            "tls": "Timed out negotiating SMTP connection security.",
            "authentication": "The SMTP server did not respond to sign-in in time.",
            "message_submission": "Timed out submitting the email. The server may have accepted it; delivery is unconfirmed. Do not automatically resend.",
        }.get(stage, "The SMTP server did not respond in time.")
        return SMTPDiagnosticError(stage, "smtp_timeout", message, detail)
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return SMTPDiagnosticError("authentication", "smtp_auth_failed", "SMTP authentication was rejected. Check the username, password, or app password.", detail)
    if isinstance(exc, ssl.SSLError):
        return SMTPDiagnosticError("tls", "smtp_tls_failed", "TLS negotiation failed. Check the security mode and port.", detail)
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        return SMTPDiagnosticError("message_submission", "smtp_recipient_rejected", "The recipient address was rejected by the SMTP server.", detail)
    if isinstance(exc, smtplib.SMTPSenderRefused):
        return SMTPDiagnosticError("message_submission", "smtp_sender_rejected", "The From address was rejected by the SMTP server.", detail)
    if isinstance(exc, smtplib.SMTPException):
        return SMTPDiagnosticError(stage, "smtp_protocol_failed", "The SMTP server rejected the operation.", detail)
    return SMTPDiagnosticError(stage, "smtp_connection_failed", "The application could not complete the SMTP operation.", detail)
