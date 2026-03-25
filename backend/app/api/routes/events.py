"""Rotas de eventos comportamentais."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.behavior_event import BehaviorEvent
from app.models.employee import Employee
from app.schemas.behavior_event import BehaviorEventCreate, BehaviorEventUpdate, BehaviorEventResponse
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter()


@router.get("/", response_model=list[BehaviorEventResponse])
async def list_events(
    employee_id: Optional[str] = None,
    dimension: Optional[str] = None,
    expired: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(BehaviorEvent)
    filters = []
    if employee_id:
        filters.append(BehaviorEvent.employee_id == employee_id)
    if dimension:
        filters.append(BehaviorEvent.dimension == dimension)
    if expired is not None:
        filters.append(BehaviorEvent.expired == expired)
    if filters:
        q = q.where(and_(*filters))
    result = await db.execute(q.order_by(BehaviorEvent.date.desc()))
    return result.scalars().all()


@router.post("/", response_model=BehaviorEventResponse, status_code=201)
async def create_event(
    data: BehaviorEventCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp = await db.execute(select(Employee).where(Employee.id == data.employee_id))
    if not emp.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")
    event = BehaviorEvent(
        employee_id=data.employee_id,
        date=data.date,
        type=data.type or "neutral",
        dimension=data.dimension or "execution",
        description=data.description,
        score=data.score,
        sub_criteria=data.sub_criteria,
        confidence=data.confidence,
        ai_suggested=data.ai_suggested,
    )
    db.add(event)
    await db.flush()
    return event


@router.patch("/{event_id}", response_model=BehaviorEventResponse)
async def update_event(
    event_id: str,
    data: BehaviorEventUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(BehaviorEvent).where(BehaviorEvent.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(event, field, value)
    await db.flush()
    return event


@router.post("/{event_id}/expire", response_model=BehaviorEventResponse)
async def expire_event(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(BehaviorEvent).where(BehaviorEvent.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    event.expired = True
    await db.flush()
    return event


@router.delete("/{event_id}", status_code=204)
async def delete_event(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(BehaviorEvent).where(BehaviorEvent.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    await db.delete(event)
