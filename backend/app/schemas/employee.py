"""Schemas de colaborador."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class EmployeeCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    role: Optional[str] = None
    department: Optional[str] = None
    evolution_goal: Optional[str] = None
    dimension_weights: Optional[dict[str, float]] = None
    jira_account_id: Optional[str] = None
    jira_display_name: Optional[str] = None


class EmployeeUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=255)
    role: Optional[str] = None
    department: Optional[str] = None
    evolution_goal: Optional[str] = None
    dimension_weights: Optional[dict[str, float]] = None
    active: Optional[bool] = None
    jira_account_id: Optional[str] = None
    jira_display_name: Optional[str] = None


class EmployeeResponse(BaseModel):
    id: str
    name: str
    role: Optional[str]
    department: Optional[str]
    evolution_goal: Optional[str]
    dimension_weights: dict[str, float]
    jira_account_id: Optional[str]
    jira_display_name: Optional[str]
    active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @classmethod
    def model_validate(cls, obj, **kwargs):
        import json
        if hasattr(obj, "dimension_weights") and isinstance(obj.dimension_weights, str):
            data = {c.key: getattr(obj, c.key) for c in obj.__table__.columns}
            data["dimension_weights"] = json.loads(obj.dimension_weights)
            return cls(**data)
        return super().model_validate(obj, **kwargs)
