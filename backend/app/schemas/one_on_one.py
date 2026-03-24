"""Schemas de reunião 1:1."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class OneOnOneCreate(BaseModel):
    employee_id: str
    date: Optional[datetime] = None
    summary: str = Field(..., min_length=10)
    strengths: Optional[str] = None
    improvements: Optional[str] = None
    action_plan: Optional[str] = None
    ai_generated: bool = False


class OneOnOneResponse(BaseModel):
    id: str
    employee_id: str
    date: datetime
    summary: str
    strengths: Optional[str]
    improvements: Optional[str]
    action_plan: Optional[str]
    ai_generated: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
