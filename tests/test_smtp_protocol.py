"""Exercise real smtplib exchanges against a local scripted SMTP server."""
import socket
import threading
from contextlib import contextmanager
from unittest.mock import patch

import pytest

from backend.email import SMTPConfig, SMTPDiagnosticError, send_email, smtp_connection_test


@contextmanager
def smtp_server():
    commands, messages, errors = [], [], []
    listener = socket.socket()
    listener.bind(('127.0.0.1', 0))
    listener.listen(1)
    listener.settimeout(5)
    def serve():
        try:
            connection, _ = listener.accept()
            with connection:
                connection.settimeout(5)
                stream = connection.makefile('rwb')
                def reply(value):
                    stream.write(value + b'\r\n')
                    stream.flush()
                reply(b'220 local SMTP test')
                while True:
                    line = stream.readline()
                    if not line:
                        break
                    commands.append(line.decode().strip())
                    verb = line.split()[0].upper()
                    if verb == b'EHLO': reply(b'250 local')
                    elif verb == b'MAIL': reply(b'250 sender accepted')
                    elif verb == b'RCPT': reply(b'550 rejected' if b'bad@' in line else b'250 recipient accepted')
                    elif verb == b'DATA':
                        reply(b'354 send data')
                        message = []
                        while True:
                            line = stream.readline()
                            if line == b'.\r\n': break
                            if not line: raise RuntimeError('Unexpected end of message')
                            message.append(line)
                        messages.append(b''.join(message))
                        reply(b'250 queued')
                    elif verb == b'QUIT':
                        reply(b'221 bye')
                        break
                    else: reply(b'250 OK')
                stream.close()
        except Exception as exc:
            errors.append(exc)
    thread = threading.Thread(target=serve)
    thread.start()
    config = SMTPConfig(host='127.0.0.1', port=listener.getsockname()[1], from_address='sender@example.test', security='none')
    try:
        yield config, commands, messages
    finally:
        listener.close()
        thread.join(6)
        assert not thread.is_alive()
        assert not errors


def test_real_connection_check_sends_no_message():
    with smtp_server() as (config, commands, messages):
        smtp_connection_test(config)
    assert commands[0].startswith('ehlo ')
    assert commands[-1].lower() == 'quit'
    assert not any(command.lower().startswith('mail ') for command in commands)
    assert messages == []


def test_real_submission_identifies_partial_rejection_and_sends_once():
    with smtp_server() as (config, commands, messages):
        with pytest.raises(SMTPDiagnosticError) as error:
            send_email(['good@example.test', 'bad@example.test'], 'Protocol test', 'Body', config=config)
    assert error.value.code == 'smtp_partial_rejection'
    assert len(messages) == 1
    assert b'Message-ID:' in messages[0]
    assert b'Date:' in messages[0]


def test_real_connection_timeout_reports_missing_greeting():
    import smtplib
    listener = socket.socket()
    listener.bind(('127.0.0.1', 0))
    listener.listen(1)
    listener.settimeout(3)
    release = threading.Event()
    def silent_server():
        connection, _ = listener.accept()
        with connection:
            release.wait(3)
    thread = threading.Thread(target=silent_server)
    thread.start()
    original_smtp = smtplib.SMTP
    config = SMTPConfig(host='127.0.0.1', port=listener.getsockname()[1], from_address='sender@example.test', security='none')
    try:
        with patch.object(smtplib, 'SMTP', side_effect=lambda **kwargs: original_smtp(timeout=.2)):
            with pytest.raises(SMTPDiagnosticError) as error:
                smtp_connection_test(config)
        assert error.value.stage == 'greeting'
        assert error.value.code == 'smtp_timeout'
        assert 'Sign-in was not attempted' in str(error.value)
    finally:
        release.set()
        thread.join(4)
        listener.close()
