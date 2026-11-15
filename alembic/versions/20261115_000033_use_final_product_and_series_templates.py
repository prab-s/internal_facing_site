"""Assign the retained Final templates to products, series and their defaults."""

from alembic import op
import sqlalchemy as sa


revision = "20261115_000033"
down_revision = "20260920_000032"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for table, columns, template_id, retired_ids in (
        ("products", ("template_id", "printed_template_id", "online_template_id"),
         "product-final-1", ("product-default", "product-compact", "product-original_backup", "product-lol")),
        ("series", ("template_id", "printed_template_id", "online_template_id"),
         "series-final-1", ("series-default", "series-compact", "series-series_type_2")),
        ("product_types", ("product_template_id", "printed_product_template_id", "online_product_template_id"),
         "product-final-1", ("product-default", "product-compact", "product-original_backup", "product-lol")),
        ("product_types", ("series_template_id",),
         "series-final-1", ("series-default", "series-compact", "series-series_type_2")),
    ):
        for column in columns:
            statement = sa.text(
                f"UPDATE {table} SET {column} = :template_id "
                f"WHERE {column} IS NULL OR {column} IN :retired_ids"
            ).bindparams(sa.bindparam("retired_ids", expanding=True))
            op.execute(statement.bindparams(template_id=template_id, retired_ids=retired_ids))


def downgrade() -> None:
    # Prior per-record choices cannot be inferred after consolidation. Keep the
    # valid Final assignments; restore a database backup to recover old choices.
    pass
