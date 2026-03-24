"""Rotas de reuniões 1:1."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.one_on_one import OneOnOne
from app.schemas.one_on_one import OneOnOneCreate, OneOnOneResponse
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter()


@router.get("/", response_model=list[OneOnOneResponse])
async def list_one_on_ones(
    employee_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(OneOnOne)
    if employee_id:
        q = q.where(OneOnOne.employee_id == employee_id)
    result = await db.execute(q.order_by(OneOnOne.date.desc()))
    return result.scalars().all()


@router.post("/", response_model=OneOnOneResponse, status_code=201)
async def create_one_on_one(
    data: OneOnOneCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    one = OneOnOne(**data.model_dump())
    db.add(one)
    await db.flush()
    return one
