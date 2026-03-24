"""Schemas de Objetivo e Meta."""

from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel, ConfigDict, Field


# --- Goal schemas ---

class GoalCreate(BaseModel):
    objective_id: str
    employee_id: str
    title: str = Field(..., min_length=2, max_length=500)
    description: Optional[str] = None
    target_value: Optional[float] = None
    current_value: Optional[float] = None
    unit: Optional[str] = None
    due_date: Optional[str] = None
    status: Optional[str] = "active"


class GoalUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=500)
    description: Optional[str] = None
    target_value: Optional[float] = None
    current_value: Optional[float] = None
    unit: Optional[str] = None
    due_date: Optional[str] = None
    status: Optional[str] = None


class GoalResponse(BaseModel):
    id: str
    objective_id: str
    employee_id: str
    title: str
    description: Optional[str]
    target_value: Optional[float]
    current_value: Optional[float]
    unit: Optional[str]
    due_date: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Objective schemas ---

class ObjectiveCreate(BaseModel):
    employee_id: str
    title: str = Field(..., min_length=2, max_length=500)
    description: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    progress: Optional[int] = Field(default=0, ge=0, le=100)
    status: Optional[str] = "active"


class ObjectiveUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=500)
    description: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    progress: Optional[int] = Field(default=None, ge=0, le=100)
    status: Optional[str] = None
    active: Optional[bool] = None


class ObjectiveResponse(BaseModel):
    id: str
    employee_id: str
    title: str
    description: Optional[str]
    start_date: Optional[str]
    end_date: Optional[str]
    progress: int
    status: str
    active: bool
    goals: List[GoalResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
