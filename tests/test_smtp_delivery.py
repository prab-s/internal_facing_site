import asyncio

import pytest

from backend import main
from backend.email import SMTPConfig, SMTPDiagnosticError
from backend.schemas import SMTPTestRequest


@pytest.mark.parametrize('stage,attempts', [
    ('connection', 2), ('greeting', 2), ('ehlo', 2),
    ('authentication', 1), ('tls', 1), ('message_submission', 1),
])
def test_retry_only_before_authentication_or_submission(monkeypatch, stage, attempts):
    calls = []
    def send():
        calls.append(True)
        raise SMTPDiagnosticError(stage, 'smtp_timeout', 'Timed out')
    monkeypatch.setattr(main.time, 'sleep', lambda seconds: None)
    with pytest.raises(SMTPDiagnosticError):
        main._send_quote_request_email_with_connection_retry(send)
    assert len(calls) == attempts


def test_diagnostic_connection_never_submits_email(monkeypatch):
    config = SMTPConfig(host='smtp.example.test', from_address='sender@example.test')
    monkeypatch.setattr(main, '_smtp_config_from_settings', lambda db: (config, 'saved'))
    checked = []
    monkeypatch.setattr(main, 'smtp_connection_test', lambda config: checked.append(True))
    def no_email(*args, **kwargs):
        raise AssertionError('Connection checks must never submit email')
    monkeypatch.setattr(main, 'send_email', no_email)
    result = asyncio.run(main.test_smtp_settings(SMTPTestRequest(operation='connection'), None))
    assert checked == [True]
    assert result.success
    assert 'No email was sent' in result.message


def test_diagnostic_false_send_result_is_not_success(monkeypatch):
    config = SMTPConfig(host='smtp.example.test', from_address='sender@example.test')
    monkeypatch.setattr(main, '_smtp_config_from_settings', lambda db: (config, 'saved'))
    monkeypatch.setattr(main, 'send_email', lambda *args, **kwargs: False)
    result = asyncio.run(main.test_smtp_settings(SMTPTestRequest(operation='delivery', recipient_email='customer@example.test'), None))
    assert not result.success
    assert result.code == 'smtp_not_configured'
