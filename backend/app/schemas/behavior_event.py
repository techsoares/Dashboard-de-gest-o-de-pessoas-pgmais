"""Schemas de evento comportamental."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class BehaviorEventCreate(BaseModel):
    employee_id: str
    date: Optional[datetime] = None
    type: Optional[str] = None
    dimension: Optional[str] = None
    description: str = Field(..., min_length=10)
    score: int = Field(default=2, ge=1, le=4)
    sub_criteria: Optional[str] = None
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    ai_suggested: bool = False


class BehaviorEventUpdate(BaseModel):
    type: Optional[str] = None
    dimension: Optional[str] = None
    description: Optional[str] = None
    score: Optional[int] = Field(default=None, ge=1, le=4)
    sub_criteria: Optional[str] = None
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class BehaviorEventResponse(BaseModel):
    id: str
    employee_id: str
    date: datetime
    type: str
    dimension: str
    description: str
    score: int
    sub_criteria: Optional[str]
    confidence: float
    ai_suggested: bool
    expired: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
