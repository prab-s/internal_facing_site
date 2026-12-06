import smtplib
import ssl
from unittest.mock import ANY
from unittest.mock import patch

from backend.email import SMTPConfig, send_email, smtp_connection_test


def test_send_email_does_not_connect_when_smtp_is_unconfigured():
    config = SMTPConfig()

    with patch.object(smtplib, "SMTP") as smtp:
        assert send_email("recipient@example.test", "Subject", "Body", config=config) is False

    smtp.assert_not_called()


def test_send_email_uses_generic_smtp_configuration():
    config = SMTPConfig(
        host="smtp.example.test",
        port=587,
        username="user",
        password="password",
        use_tls=True,
        from_address="catalogue@example.test",
    )

    with patch.object(smtplib, "SMTP") as smtp_class:
        smtp = smtp_class.return_value
        smtp.connect.return_value = (220, b"Ready")
        smtp.ehlo.return_value = (250, b"OK")
        smtp.send_message.return_value = {}
        assert send_email("recipient@example.test", "Subject", "Body", config=config) is True

    smtp_class.assert_called_once_with(timeout=20)
    smtp.connect.assert_called_once_with("smtp.example.test", 587)
    smtp.starttls.assert_called_once()
    smtp.login.assert_called_once_with("user", "password")
    smtp.send_message.assert_called_once()


def test_smtp_connection_uses_implicit_ssl_mode():
    config = SMTPConfig(
        host="smtp.example.test",
        port=465,
        from_address="catalogue@example.test",
        security="ssl",
    )

    with patch.object(smtplib, "SMTP_SSL") as smtp_class:
        smtp_class.return_value.connect.return_value = (220, b"Ready")
        smtp_class.return_value.ehlo.return_value = (250, b"OK")
        smtp_connection_test(config)

    smtp_class.assert_called_once_with(timeout=20, context=ANY)
    context = smtp_class.call_args.kwargs["context"]
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname
    smtp_class.return_value.connect.assert_called_once_with("smtp.example.test", 465)
    smtp_class.return_value.starttls.assert_not_called()


def test_smtp_connection_authenticates_without_sending():
    config = SMTPConfig(
        host="smtp.example.test",
        port=587,
        username="user",
        password="password",
        from_address="catalogue@example.test",
    )

    with patch.object(smtplib, "SMTP") as smtp_class:
        smtp_class.return_value.connect.return_value = (220, b"Ready")
        smtp_class.return_value.ehlo.return_value = (250, b"OK")
        smtp_connection_test(config)

    smtp_class.return_value.login.assert_called_once_with("user", "password")
    smtp_class.return_value.send_message.assert_not_called()


def test_failed_security_negotiation_closes_connection():
    import pytest
    from backend.email import SMTPDiagnosticError

    config = SMTPConfig(host="smtp.example.test", from_address="sender@example.test")
    with patch.object(smtplib, "SMTP") as smtp_class:
        smtp_class.return_value.connect.return_value = (220, b"Ready")
        smtp_class.return_value.ehlo.return_value = (250, b"OK")
        smtp_class.return_value.starttls.side_effect = smtplib.SMTPException("TLS unavailable")
        with pytest.raises(SMTPDiagnosticError):
            smtp_connection_test(config)
    smtp_class.return_value.close.assert_called_once()
    smtp_class.return_value.send_message.assert_not_called()


def test_smtp_test_request_requires_recipient_for_delivery():
    import pytest
    from pydantic import ValidationError
    from backend.schemas import SMTPTestRequest

    for recipient in (None, '', '   ', 'invalid', 'a@example.test,b@example.test', 'a@example.test\r\nBcc: b@example.test'):
        with pytest.raises(ValidationError):
            SMTPTestRequest(operation='delivery', recipient_email=recipient)
    request = SMTPTestRequest(operation='delivery', recipient_email=' person@example.test ')
    assert request.recipient_email == 'person@example.test'


def test_smtp_connection_request_cannot_send_email():
    import pytest
    from pydantic import ValidationError
    from backend.schemas import SMTPTestRequest

    with pytest.raises(ValidationError):
        SMTPTestRequest(operation='connection', recipient_email='person@example.test')
    assert SMTPTestRequest().operation == 'connection'
    assert SMTPTestRequest(recipient_email='person@example.test').operation == 'delivery'


def test_partial_recipient_rejection_is_not_reported_as_success():
    import pytest
    from backend.email import SMTPDiagnosticError
    config = SMTPConfig(host='smtp.example.test', from_address='sender@example.test')
    with patch.object(smtplib, 'SMTP') as smtp_class:
        smtp = smtp_class.return_value
        smtp.connect.return_value = (220, b'Ready')
        smtp.ehlo.return_value = (250, b'OK')
        smtp.send_message.return_value = {'bad@example.test': (550, b'Rejected')}
        with pytest.raises(SMTPDiagnosticError) as error:
            send_email(['good@example.test', 'bad@example.test'], 'Test', 'Body', config=config)
        assert error.value.code == 'smtp_partial_rejection'
        assert 'bad@example.test' in error.value.detail
        smtp.send_message.assert_called_once()


def test_greeting_timeout_closes_socket_and_identifies_stage():
    import pytest
    from backend.email import SMTPDiagnosticError
    config = SMTPConfig(host='smtp.example.test', from_address='sender@example.test', security='ssl')
    with patch.object(smtplib, 'SMTP_SSL') as smtp_class:
        smtp_class.return_value.getreply.side_effect = smtplib.SMTPServerDisconnected('read timed out')
        smtp_class.return_value.connect.side_effect = lambda *args: smtp_class.return_value.getreply()
        with pytest.raises(SMTPDiagnosticError) as error:
            smtp_connection_test(config)
        assert error.value.stage == 'greeting'
        assert error.value.code == 'smtp_timeout'
        assert 'port' not in str(error.value)
        smtp_class.return_value.close.assert_called_once()


def test_rejected_ehlo_cannot_pass_connection_test():
    import pytest
    from backend.email import SMTPDiagnosticError
    config = SMTPConfig(host='smtp.example.test', from_address='sender@example.test')
    with patch.object(smtplib, 'SMTP') as smtp_class:
        smtp_class.return_value.connect.return_value = (220, b'Ready')
        smtp_class.return_value.ehlo.return_value = (550, b'No')
        with pytest.raises(SMTPDiagnosticError) as error:
            smtp_connection_test(config)
        assert error.value.stage == 'ehlo'
        smtp_class.return_value.close.assert_called_once()
