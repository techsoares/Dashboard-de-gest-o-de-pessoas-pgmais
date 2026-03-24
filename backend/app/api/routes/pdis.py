"""Rotas de PDI."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.pdi import PDI
from app.models.employee import Employee
from app.schemas.pdi import PDICreate, PDIUpdate, PDIResponse
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter()


@router.get("/", response_model=list[PDIResponse])
async def list_pdis(
    employee_id: Optional[str] = None,
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(PDI)
    if employee_id:
        q = q.where(PDI.employee_id == employee_id)
    if status:
        q = q.where(PDI.status == status)
    result = await db.execute(q.order_by(PDI.created_at.desc()))
    return result.scalars().all()


@router.post("/", response_model=PDIResponse, status_code=201)
async def create_pdi(
    data: PDICreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp = await db.execute(select(Employee).where(Employee.id == data.employee_id))
    if not emp.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")
    pdi = PDI(**data.model_dump())
    db.add(pdi)
    await db.flush()
    return pdi


@router.patch("/{pdi_id}", response_model=PDIResponse)
async def update_pdi(
    pdi_id: str,
    data: PDIUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(PDI).where(PDI.id == pdi_id))
    pdi = result.scalar_one_or_none()
    if not pdi:
        raise HTTPException(status_code=404, detail="PDI não encontrado")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(pdi, field, value)
    await db.flush()
    return pdi


@router.delete("/{pdi_id}", status_code=204)
async def delete_pdi(
    pdi_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(PDI).where(PDI.id == pdi_id))
    pdi = result.scalar_one_or_none()
    if not pdi:
        raise HTTPException(status_code=404, detail="PDI não encontrado")
    await db.delete(pdi)
