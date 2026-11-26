"""add horario_funcionamento to recurso

Horário próprio de um espaço, no mesmo formato de `configuracao.horario_funcionamento`. Nulo
(o padrão, inclusive para os espaços que já existem) mantém o espaço no horário do campus.

Revision ID: b7d2c41e9a10
Revises: e4909110340c
Create Date: 2026-11-26 16:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "b7d2c41e9a10"
down_revision: str | Sequence[str] | None = "e4909110340c"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "recurso",
        sa.Column("horario_funcionamento", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("recurso", "horario_funcionamento")
