"""Add reversible series primary image inheritance."""
from alembic import op
import sqlalchemy as sa
revision = "20261206_000035"
down_revision = "20261206_000034"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("series", sa.Column("share_primary_image", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("series", sa.Column("primary_product_image_id", sa.Integer(), nullable=True))
    op.create_foreign_key("fk_series_primary_product_image", "series", "product_images", ["primary_product_image_id"], ["id"], ondelete="SET NULL")
    op.add_column("products", sa.Column("override_series_image", sa.Boolean(), nullable=False, server_default=sa.false()))

def downgrade():
    op.drop_column("products", "override_series_image")
    op.drop_constraint("fk_series_primary_product_image", "series", type_="foreignkey")
    op.drop_column("series", "primary_product_image_id")
    op.drop_column("series", "share_primary_image")
