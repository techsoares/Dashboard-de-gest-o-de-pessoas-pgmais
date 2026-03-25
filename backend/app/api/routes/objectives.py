"""Rotas de Objetivos e Metas."""

import io
from datetime import datetime, date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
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


# ── Helpers de importação ────────────────────────────────────────────────────

def _parse_date(val) -> Optional[str]:
    if val is None:
        return None
    if isinstance(val, (datetime, date)):
        return val.strftime("%Y-%m-%d")
    s = str(val).strip()
    if not s or s == "None":
        return None
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def _parse_float(val) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip().replace(",", ".").replace("%", "")
    try:
        return float(s)
    except ValueError:
        return None


_UNIT_MAP = {
    "percentual": "%",
    "numérico": "pts",
    "numerico": "pts",
    "monetário": "R$",
    "monetario": "R$",
    "binário": "sim/não",
    "binario": "sim/não",
}


def _map_unit(tipo: Optional[str]) -> Optional[str]:
    if not tipo:
        return None
    return _UNIT_MAP.get(tipo.lower().strip(), tipo)


# ── Import XLSX ──────────────────────────────────────────────────────────────

@router.post("/import")
async def import_objectives_xlsx(
    employee_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Importa objetivos e resultados-chave de um arquivo XLSX."""
    try:
        import openpyxl
    except ImportError:
        raise HTTPException(status_code=500, detail="openpyxl não instalado no servidor")

    emp_result = await db.execute(select(Employee).where(Employee.id == employee_id))
    if not emp_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    contents = await file.read()
    try:
        wb = openpyxl.load_workbook(io.BytesIO(contents), data_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Arquivo inválido. Envie um .xlsx válido.")

    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        return {"imported_objectives": 0, "imported_goals": 0, "errors": []}

    header = [str(c).strip() if c is not None else "" for c in rows[0]]
    col = {name: idx for idx, name in enumerate(header)}

    def get(row, name):
        idx = col.get(name)
        if idx is None:
            return None
        val = row[idx] if idx < len(row) else None
        return val if val not in (None, "", "None") else None

    # Agrupa por "Código do objetivo"
    objectives_map: dict[str, dict] = {}
    for row in rows[1:]:
        obj_code = get(row, "Código do objetivo")
        if not obj_code:
            continue
        obj_code = str(obj_code).strip()

        if obj_code not in objectives_map:
            objectives_map[obj_code] = {
                "title": str(get(row, "Objetivo") or obj_code).strip(),
                "start_date": _parse_date(get(row, "Data Inicio")),
                "end_date": _parse_date(get(row, "Data Fim")),
                "goals": [],
            }

        result_chave = get(row, "Resultado Chave")
        if result_chave:
            objectives_map[obj_code]["goals"].append({
                "title": str(result_chave).strip(),
                "description": str(get(row, "Descrição do Resultado Chave") or "").strip() or None,
                "target_value": _parse_float(get(row, "Meta")),
                "current_value": _parse_float(get(row, "Valor do Último Check-in no Resultado Chave")),
                "unit": _map_unit(str(get(row, "Tipo de meta") or "")),
                "due_date": _parse_date(get(row, "Data Fim")),
                "status": "active",
            })

    imported_objectives = 0
    imported_goals = 0
    errors = []

    for obj_data in objectives_map.values():
        try:
            obj = Objective(
                employee_id=employee_id,
                title=obj_data["title"],
                start_date=obj_data["start_date"],
                end_date=obj_data["end_date"],
                progress=0,
                status="active",
            )
            db.add(obj)
            await db.flush()

            for g in obj_data["goals"]:
                db.add(Goal(objective_id=obj.id, employee_id=employee_id, **g))
                imported_goals += 1

            imported_objectives += 1
        except Exception as e:
            errors.append(f"Objetivo '{obj_data['title']}': {str(e)}")

    await db.flush()
    return {
        "imported_objectives": imported_objectives,
        "imported_goals": imported_goals,
        "errors": errors,
    }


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

