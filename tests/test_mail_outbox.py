"""Run with MAIL_OUTBOX_TEST_DATABASE_URL pointing at an isolated PostgreSQL DB."""
import os
import threading

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from backend.email import SMTPDiagnosticError
from backend.mail_outbox import enqueue_enquiry_emails, process_job, UNCERTAIN_DELIVERY
from backend.models import QuoteEmailJob, QuoteRequest


@pytest.fixture
def outbox_engine():
    url = os.getenv('MAIL_OUTBOX_TEST_DATABASE_URL')
    if not url:
        pytest.skip('Requires isolated MAIL_OUTBOX_TEST_DATABASE_URL')
    engine = create_engine(url)
    # Only create the two mail tables; never drop an existing database/schema.
    QuoteRequest.__table__.create(engine, checkfirst=True)
    QuoteEmailJob.__table__.create(engine, checkfirst=True)
    yield engine
    engine.dispose()


def enquiry(engine):
    with Session(engine) as db:
        record = QuoteRequest(name='SMTP test', email='customer@example.test', context_json={})
        db.add(record)
        db.flush()
        record_id = record.id
        enqueue_enquiry_emails(db, record)
        db.commit()
        ids = db.scalars(select(QuoteEmailJob.id).where(QuoteEmailJob.quote_request_id == record_id).order_by(QuoteEmailJob.id)).all()
        return record_id, ids


def test_team_failure_does_not_block_customer_and_results_persist(outbox_engine):
    record_id, jobs = enquiry(outbox_engine)
    calls = []
    def deliver(db, record, operation):
        calls.append(operation)
        if operation == 'team':
            raise SMTPDiagnosticError('greeting', 'smtp_timeout', 'Greeting timed out')
        # The team's failure is durable before the customer's send starts.
        with Session(outbox_engine) as observer:
            assert observer.get(QuoteRequest, record_id).email_status == 'failed'
        return True
    for job in jobs:
        process_job(outbox_engine, job, deliver)
    # A repeated worker poll must not send completed jobs again.
    for job in jobs:
        process_job(outbox_engine, job, deliver)
    assert calls == ['team', 'customer']
    with Session(outbox_engine) as db:
        record = db.get(QuoteRequest, record_id)
        assert record.email_status == 'failed'
        assert record.acknowledgement_email_status == 'sent'


def test_interrupted_send_is_not_replayed_but_pending_customer_recovers(outbox_engine):
    record_id, jobs = enquiry(outbox_engine)
    with Session(outbox_engine) as db:
        db.get(QuoteEmailJob, jobs[0]).status = 'sending'
        db.get(QuoteRequest, record_id).email_status = 'sending'
        db.commit()
    calls = []
    def deliver(db, record, operation):
        calls.append(operation)
        return True
    for job in jobs:
        process_job(outbox_engine, job, deliver)
    assert calls == ['customer']
    with Session(outbox_engine) as db:
        record = db.get(QuoteRequest, record_id)
        assert record.email_status == 'failed'
        assert record.email_error == UNCERTAIN_DELIVERY
        assert record.acknowledgement_email_status == 'sent'


def test_concurrent_workers_cannot_send_same_job(outbox_engine):
    _, jobs = enquiry(outbox_engine)
    started, release = threading.Event(), threading.Event()
    calls = []
    errors = []
    def deliver(db, record, operation):
        calls.append(operation)
        started.set()
        assert release.wait(10)
        return True
    def first_worker():
        try:
            process_job(outbox_engine, jobs[0], deliver)
        except Exception as exc:
            errors.append(exc)
    worker = threading.Thread(target=first_worker)
    worker.start()
    try:
        assert started.wait(10)
        process_job(outbox_engine, jobs[0], deliver)
        with Session(outbox_engine) as db:
            assert db.get(QuoteEmailJob, jobs[0]).status == 'sending'
    finally:
        release.set()
        worker.join(10)
    assert not worker.is_alive()
    assert not errors
    assert calls == ['team']


def test_enquiry_and_jobs_rollback_together(outbox_engine):
    with Session(outbox_engine) as db:
        record = QuoteRequest(name='Rollback', email='customer@example.test', context_json={})
        db.add(record)
        db.flush()
        record_id = record.id
        enqueue_enquiry_emails(db, record)
        db.flush()
        db.rollback()
    with Session(outbox_engine) as db:
        assert db.get(QuoteRequest, record_id) is None
        assert not db.scalars(select(QuoteEmailJob.id).where(QuoteEmailJob.quote_request_id == record_id)).all()


def test_deleting_enquiry_removes_jobs(outbox_engine):
    record_id, jobs = enquiry(outbox_engine)
    with Session(outbox_engine) as db:
        db.delete(db.get(QuoteRequest, record_id))
        db.commit()
    with Session(outbox_engine) as db:
        assert all(db.get(QuoteEmailJob, job) is None for job in jobs)


def test_lost_result_commit_does_not_replay_accepted_message(outbox_engine, monkeypatch):
    record_id, jobs = enquiry(outbox_engine)
    calls = []
    original_commit = Session.commit
    fail_result_commit = False
    def deliver(db, record, operation):
        nonlocal fail_result_commit
        calls.append(operation)
        fail_result_commit = True
        return True
    def commit(db):
        nonlocal fail_result_commit
        if fail_result_commit:
            fail_result_commit = False
            raise RuntimeError('Simulated result persistence failure')
        return original_commit(db)
    with monkeypatch.context() as patcher:
        patcher.setattr(Session, 'commit', commit)
        with pytest.raises(RuntimeError, match='persistence failure'):
            process_job(outbox_engine, jobs[0], deliver)
    process_job(outbox_engine, jobs[0], deliver)
    assert calls == ['team']
    with Session(outbox_engine) as db:
        record = db.get(QuoteRequest, record_id)
        assert record.email_status == 'failed'
        assert record.email_error == UNCERTAIN_DELIVERY


def test_outbox_migration_is_idempotent_and_does_not_replay_old_mail(outbox_engine):
    import importlib.util
    from pathlib import Path
    from uuid import uuid4
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from sqlalchemy import inspect, text
    path = Path(__file__).parents[1] / 'alembic/versions/20261206_000034_add_mail_outbox.py'
    spec = importlib.util.spec_from_file_location('mail_outbox_migration', path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    schema = 'mail_test_' + uuid4().hex
    with outbox_engine.connect() as connection:
        transaction = connection.begin()
        try:
            connection.execute(text(f'CREATE SCHEMA {schema}'))
            connection.execute(text(f'SET LOCAL search_path TO {schema}'))
            connection.execute(text('CREATE TABLE quote_requests (id INTEGER PRIMARY KEY)'))
            connection.execute(text('INSERT INTO quote_requests VALUES (1)'))
            migration.op = Operations(MigrationContext.configure(connection))
            migration.upgrade()
            migration.upgrade()
            assert connection.execute(text('SELECT count(*) FROM quote_email_jobs')).scalar() == 0
            assert {index['name'] for index in inspect(connection).get_indexes('quote_email_jobs')} >= {'ix_quote_email_jobs_quote_request_id', 'ix_quote_email_jobs_status'}
            migration.downgrade()
            assert not inspect(connection).has_table('quote_email_jobs')
        finally:
            transaction.rollback()


def test_worker_polls_and_stops_without_sending_completed_jobs(outbox_engine):
    from backend.mail_outbox import MailOutboxWorker
    record_id, jobs = enquiry(outbox_engine)
    done = threading.Event()
    calls = []
    def deliver(db, record, operation):
        if record.id == record_id:
            calls.append(operation)
            if operation == 'customer':
                done.set()
        return True
    worker = MailOutboxWorker(outbox_engine, deliver)
    worker.start()
    worker.start()  # Starting twice must not create duplicate workers.
    try:
        assert done.wait(10)
    finally:
        worker.stop()
    assert not worker.thread.is_alive()
    assert calls == ['team', 'customer']
    with Session(outbox_engine) as db:
        assert all(db.get(QuoteEmailJob, job).status == 'sent' for job in jobs)
