"""Schemas de membro da equipe."""

import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field


class TeamMemberCreate(BaseModel):
    """Schema para criação de membro."""
    name: str = Field(..., min_length=2, max_length=255)
    role: str = Field(..., min_length=2, max_length=255)
    department: str = Field(..., min_length=2, max_length=255)
    hire_date: date
    evolution_goal: str | None = None
    photo_url: str | None = None
    dimension_weights: dict[str, float] | None = None
    active: bool = True


class TeamMemberUpdate(BaseModel):
    """Schema para atualização de membro."""
    name: str | None = None
    role: str | None = None
    department: str | None = None
    hire_date: date | None = None
    evolution_goal: str | None = None
    photo_url: str | None = None
    dimension_weights: dict[str, float] | None = None
    active: bool | None = None


class TeamMemberResponse(BaseModel):
    """Schema de resposta do membro."""
    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    role: str
    department: str
    hire_date: date
    evolution_goal: str | None
    photo_url: str | None
    dimension_weights: dict[str, float]
    active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TeamMemberDetailResponse(TeamMemberResponse):
    """Schema detalhado com eventos recentes e scores."""
    recent_events: list = []
    current_scores: list = []
