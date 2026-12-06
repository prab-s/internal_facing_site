"""Add durable, independent enquiry email jobs without replaying historic mail."""
from alembic import op
import sqlalchemy as sa

revision = "20261206_000034"
down_revision = "20261115_000033"
branch_labels = None
depends_on = None


def upgrade():
    if "quote_email_jobs" in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        "quote_email_jobs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("quote_request_id", sa.Integer(), sa.ForeignKey("quote_requests.id", ondelete="CASCADE"), nullable=False),
        sa.Column("operation", sa.String(32), nullable=False),
        sa.Column("status", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("quote_request_id", "operation"),
    )
    op.create_index("ix_quote_email_jobs_quote_request_id", "quote_email_jobs", ["quote_request_id"])
    op.create_index("ix_quote_email_jobs_status", "quote_email_jobs", ["status"])


def downgrade():
    op.drop_table("quote_email_jobs")
