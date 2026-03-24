"""Schemas de score."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ScoreResponse(BaseModel):
    id: str
    employee_id: str
    dimension: str
    period: str
    base_score: float
    contextual_adjustment: float
    final_score: float
    calculated_at: datetime

    model_config = ConfigDict(from_attributes=True)
