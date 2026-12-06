"""PostgreSQL-backed mail work with conservative recovery after uncertain delivery.

Never automatically replay a job that might have submitted a message. A session
advisory lock prevents concurrent workers from recovering an active sender.
"""
import logging
import threading

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from backend.email import SMTPDiagnosticError
from backend.models import QuoteEmailJob, QuoteRequest

logger = logging.getLogger(__name__)
LOCK_NAMESPACE = 684102
UNCERTAIN_DELIVERY = (
    "Email processing was interrupted. The SMTP server may already have accepted this email. "
    "Delivery is unconfirmed; it was not automatically resent to avoid duplicates."
)


def enqueue_enquiry_emails(db, record):
    for operation in ("team", "customer"):
        db.add(QuoteEmailJob(quote_request_id=record.id, operation=operation, status="pending"))


def process_job(engine, job_id, deliver):
    # The same dedicated connection owns the lock across status commits.
    with engine.connect() as connection:
        locked = connection.execute(text("SELECT pg_try_advisory_lock(:namespace, :id)"),
                                    {"namespace": LOCK_NAMESPACE, "id": job_id}).scalar()
        connection.commit()
        if not locked:
            return
        try:
            with Session(bind=connection, expire_on_commit=False) as db:
                job = db.get(QuoteEmailJob, job_id)
                if job is None or job.status not in ("pending", "sending"):
                    return
                record = db.get(QuoteRequest, job.quote_request_id)
                if record is None:
                    db.delete(job)
                    db.commit()
                    return
                prefix = "email" if job.operation == "team" else "acknowledgement_email"
                if job.status == "sending":
                    status, error = "failed", UNCERTAIN_DELIVERY
                else:
                    # Commit intent before any SMTP work. If this commit fails,
                    # no message is sent. If the process dies afterwards, its
                    # outcome is explicitly uncertain rather than blindly retried.
                    job.status = "sending"
                    setattr(record, prefix + "_status", "sending")
                    db.commit()
                    try:
                        if not deliver(db, record, job.operation):
                            raise SMTPDiagnosticError("configuration", "smtp_not_configured", "SMTP is not configured.")
                        status, error = "sent", None
                    except SMTPDiagnosticError as exc:
                        status = "not_configured" if exc.code == "smtp_not_configured" else "failed"
                        error = str(exc)
                        if exc.code == "smtp_partial_rejection" and exc.detail:
                            error += " Rejected recipients: " + exc.detail
                        logger.warning("Enquiry email failed enquiry_id=%s operation=%s stage=%s code=%s",
                                       record.id, job.operation, exc.stage, exc.code)
                    except Exception:
                        status, error = "failed", UNCERTAIN_DELIVERY
                        logger.exception("Enquiry email failed enquiry_id=%s operation=%s", record.id, job.operation)
                job.status = status
                setattr(record, prefix + "_status", status)
                setattr(record, prefix + "_error", error)
                db.commit()
        finally:
            if not connection.invalidated:
                try:
                    connection.rollback()
                    connection.execute(text("SELECT pg_advisory_unlock(:namespace, :id)"),
                                       {"namespace": LOCK_NAMESPACE, "id": job_id})
                    connection.commit()
                except Exception:
                    # Never return a connection still holding a session lock
                    # to the pool after a failed unlock.
                    connection.invalidate()
                    raise


class MailOutboxWorker:
    def __init__(self, engine, deliver):
        self.engine = engine
        self.deliver = deliver
        self.stop_event = threading.Event()
        self.thread = None

    def start(self):
        if self.thread is not None and self.thread.is_alive():
            return
        self.stop_event.clear()
        self.thread = threading.Thread(target=self.run, daemon=True, name="enquiry-mail-outbox")
        self.thread.start()

    def stop(self):
        self.stop_event.set()
        if self.thread is not None:
            self.thread.join(timeout=2)

    def run(self):
        while not self.stop_event.is_set():
            try:
                with Session(self.engine) as db:
                    ids = db.scalars(select(QuoteEmailJob.id).where(
                        QuoteEmailJob.status.in_(("pending", "sending"))
                    ).order_by(QuoteEmailJob.id).limit(100)).all()
                for job_id in ids:
                    if self.stop_event.is_set():
                        break
                    try:
                        process_job(self.engine, job_id, self.deliver)
                    except Exception:
                        logger.exception("Mail outbox job failed job_id=%s", job_id)
            except Exception:
                logger.exception("Mail outbox poll failed")
            self.stop_event.wait(2)
