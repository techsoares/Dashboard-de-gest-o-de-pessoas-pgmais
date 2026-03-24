"""Schemas de PDI."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class PDICreate(BaseModel):
    employee_id: str
    title: str = Field(..., min_length=3, max_length=255)
    specific: str = Field(..., min_length=10)
    measurable: str = Field(..., min_length=10)
    achievable: str = Field(..., min_length=10)
    relevant: str = Field(..., min_length=10)
    time_bound: str
    status: str = "pending"


class PDIUpdate(BaseModel):
    title: Optional[str] = None
    specific: Optional[str] = None
    measurable: Optional[str] = None
    achievable: Optional[str] = None
    relevant: Optional[str] = None
    time_bound: Optional[str] = None
    status: Optional[str] = None
    progress: Optional[float] = Field(default=None, ge=0.0, le=100.0)


class PDIResponse(BaseModel):
    id: str
    employee_id: str
    title: str
    specific: str
    measurable: str
    achievable: str
    relevant: str
    time_bound: str
    status: str
    progress: float
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
