"""Pivot para escala 1-4: adicionar campos score e sub_criteria

Revision ID: 002
Revises: 001
Create Date: 2026-03-25

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Adicionar coluna score (1-4) à tabela behavior_events
    op.add_column(
        "behavior_events",
        sa.Column("score", sa.Integer, nullable=False, server_default="2")
    )

    # Adicionar coluna sub_criteria (ex: "1.1", "2.3", etc)
    op.add_column(
        "behavior_events",
        sa.Column("sub_criteria", sa.String(10), nullable=True)
    )


def downgrade() -> None:
    # Remover coluna sub_criteria
    op.drop_column("behavior_events", "sub_criteria")

    # Remover coluna score
    op.drop_column("behavior_events", "score")
