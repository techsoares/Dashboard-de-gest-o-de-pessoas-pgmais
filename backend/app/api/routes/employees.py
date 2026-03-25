"""Rotas de colaboradores."""

import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.employee import Employee
from app.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeResponse
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter()

DEFAULT_WEIGHTS = {
    "resiliencia_evolutiva": 1.0, "empatia_multifocal": 1.0, "pensamento_critico": 1.0,
    "tomada_de_decisoes": 1.0, "cocriacao_criatividade": 1.0, "habilidades_tecnicas": 1.0,
    "engajamento": 1.0,
}


def _to_response(emp: Employee) -> EmployeeResponse:
    weights = emp.dimension_weights
    if isinstance(weights, str):
        weights = json.loads(weights)
    return EmployeeResponse(
        id=emp.id, name=emp.name, role=emp.role, department=emp.department,
        evolution_goal=emp.evolution_goal, dimension_weights=weights,
        jira_account_id=emp.jira_account_id, jira_display_name=emp.jira_display_name,
        active=emp.active, created_at=emp.created_at, updated_at=emp.updated_at,
    )


@router.get("/", response_model=list[EmployeeResponse])
async def list_employees(
    active: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Employee)
    if active is not None:
        q = q.where(Employee.active == active)
    result = await db.execute(q.order_by(Employee.name))
    return [_to_response(e) for e in result.scalars().all()]


@router.post("/", response_model=EmployeeResponse, status_code=201)
async def create_employee(
    data: EmployeeCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    weights = {**DEFAULT_WEIGHTS, **(data.dimension_weights or {})}
    employee = Employee(
        name=data.name, role=data.role, department=data.department,
        evolution_goal=data.evolution_goal,
        dimension_weights=json.dumps(weights),
    )
    db.add(employee)
    await db.flush()
    return _to_response(employee)


@router.get("/{employee_id}", response_model=EmployeeResponse)
async def get_employee(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Employee).where(Employee.id == employee_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")
    return _to_response(emp)


@router.patch("/{employee_id}", response_model=EmployeeResponse)
async def update_employee(
    employee_id: str,
    data: EmployeeUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Employee).where(Employee.id == employee_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")
    update_data = data.model_dump(exclude_none=True)
    if "dimension_weights" in update_data:
        update_data["dimension_weights"] = json.dumps(update_data["dimension_weights"])
    for field, value in update_data.items():
        setattr(emp, field, value)
    await db.flush()
    return _to_response(emp)


@router.delete("/{employee_id}", status_code=204)
async def delete_employee(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Employee).where(Employee.id == employee_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")
    await db.delete(emp)
