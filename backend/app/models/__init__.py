"""Importa todos os modelos para garantir registro no SQLAlchemy."""

from app.models.user import User
from app.models.employee import Employee
from app.models.behavior_event import BehaviorEvent
from app.models.score import Score
from app.models.pdi import PDI
from app.models.one_on_one import OneOnOne
from app.models.objective import Objective, Goal

__all__ = ["User", "Employee", "BehaviorEvent", "Score", "PDI", "OneOnOne", "Objective", "Goal"]
