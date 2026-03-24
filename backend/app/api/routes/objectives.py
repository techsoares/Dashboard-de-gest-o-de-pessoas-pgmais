"""Rotas de Objetivos e Metas."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.objective import Objective, Goal
from app.models.employee import Employee
from app.schemas.objective import (
    ObjectiveCreate, ObjectiveUpdate, ObjectiveResponse,
    GoalCreate, GoalUpdate, GoalResponse,
)
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter()


# ── Objectives ──────────────────────────────────────────────────────────────

@router.get("/", response_model=list[ObjectiveResponse])
async def list_objectives(
    employee_id: Optional[str] = None,
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Objective).where(Objective.active == True)  # noqa: E712
    if employee_id:
        q = q.where(Objective.employee_id == employee_id)
    if status:
        q = q.where(Objective.status == status)
    q = q.order_by(Objective.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("/", response_model=ObjectiveResponse, status_code=201)
async def create_objective(
    data: ObjectiveCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp = await db.execute(select(Employee).where(Employee.id == data.employee_id))
    if not emp.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    obj = Objective(**data.model_dump())
    db.add(obj)
    await db.flush()
    await db.refresh(obj)
    return obj


@router.patch("/{objective_id}", response_model=ObjectiveResponse)
async def update_objective(
    objective_id: str,
    data: ObjectiveUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Objective).where(Objective.id == objective_id))
    obj = result.scalar_one_or_none()
    if not obj:
        raise HTTPException(status_code=404, detail="Objetivo não encontrado")

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(obj, field, value)

    await db.flush()
    await db.refresh(obj)
    return obj


@router.delete("/{objective_id}", status_code=204)
async def delete_objective(
    objective_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Objective).where(Objective.id == objective_id))
    obj = result.scalar_one_or_none()
    if not obj:
        raise HTTPException(status_code=404, detail="Objetivo não encontrado")
    await db.delete(obj)


# ── Goals ────────────────────────────────────────────────────────────────────

@router.get("/{objective_id}/goals", response_model=list[GoalResponse])
async def list_goals(
    objective_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Goal).where(Goal.objective_id == objective_id).order_by(Goal.created_at.asc())
    )
    return result.scalars().all()


@router.post("/{objective_id}/goals", response_model=GoalResponse, status_code=201)
async def create_goal(
    objective_id: str,
    data: GoalCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Objective).where(Objective.id == objective_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Objetivo não encontrado")

    goal = Goal(**{**data.model_dump(), "objective_id": objective_id})
    db.add(goal)
    await db.flush()
    await db.refresh(goal)
    return goal


@router.patch("/{objective_id}/goals/{goal_id}", response_model=GoalResponse)
async def update_goal(
    objective_id: str,
    goal_id: str,
    data: GoalUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Goal).where(Goal.id == goal_id, Goal.objective_id == objective_id)
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(status_code=404, detail="Meta não encontrada")

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(goal, field, value)

    await db.flush()
    await db.refresh(goal)
    return goal


@router.delete("/{objective_id}/goals/{goal_id}", status_code=204)
async def delete_goal(
    objective_id: str,
    goal_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Goal).where(Goal.id == goal_id, Goal.objective_id == objective_id)
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(status_code=404, detail="Meta não encontrada")
    await db.delete(goal)
