"""Modelo de colaborador."""

import uuid
import json
from datetime import datetime, timezone

from sqlalchemy import String, Text, Boolean, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

DEFAULT_WEIGHTS = '{"execution":1.0,"performance":1.0,"hard_skills":1.0,"soft_skills":1.0,"culture":1.0,"evolution":1.0,"innovation":1.0}'


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str | None] = mapped_column(String(255), nullable=True)
    department: Mapped[str | None] = mapped_column(String(255), nullable=True)
    evolution_goal: Mapped[str | None] = mapped_column(Text, nullable=True)
    dimension_weights: Mapped[str] = mapped_column(Text, nullable=False, default=DEFAULT_WEIGHTS)
    jira_account_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    jira_display_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    behavior_events = relationship("BehaviorEvent", back_populates="employee", lazy="selectin")
    scores = relationship("Score", back_populates="employee", lazy="selectin")
    pdis = relationship("PDI", back_populates="employee", lazy="selectin")
    one_on_ones = relationship("OneOnOne", back_populates="employee", lazy="selectin")
    objectives = relationship("Objective", back_populates="employee", lazy="selectin")
    goals = relationship("Goal", back_populates="employee", lazy="selectin")

    @property
    def dimension_weights_dict(self) -> dict:
        if isinstance(self.dimension_weights, dict):
            return self.dimension_weights
        return json.loads(self.dimension_weights or DEFAULT_WEIGHTS)
