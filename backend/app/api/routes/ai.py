"""Rotas de IA (Groq)."""

from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.behavior_event import BehaviorEvent
from app.models.employee import Employee
from app.models.one_on_one import OneOnOne
from app.models.score import Score
from app.schemas.one_on_one import OneOnOneResponse
from app.services.ai_service import AIService
from app.services.auth_service import get_current_user
from app.services.jira_service import JiraService
from app.models.user import User

router = APIRouter()
ai_service = AIService()


class ClassifyRequest(BaseModel):
    text: str


@router.post("/classify")
async def classify_event(
    body: ClassifyRequest,
    _: User = Depends(get_current_user),
):
    try:
        return await ai_service.classify_event(body.text)
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/generate-one-on-one/{employee_id}", response_model=OneOnOneResponse)
async def generate_one_on_one(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp_result = await db.execute(select(Employee).where(Employee.id == employee_id))
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    since = datetime.now(timezone.utc) - timedelta(days=90)
    events_result = await db.execute(
        select(BehaviorEvent).where(
            and_(BehaviorEvent.employee_id == employee_id, BehaviorEvent.date >= since)
        ).order_by(BehaviorEvent.date.desc()).limit(30)
    )
    events = events_result.scalars().all()

    scores_result = await db.execute(
        select(Score).where(Score.employee_id == employee_id)
        .order_by(Score.calculated_at.desc()).limit(14)
    )
    scores = scores_result.scalars().all()

    events_data = [{"type": e.type, "dimension": e.dimension, "description": e.description, "impact": e.impact} for e in events]
    scores_data = [{"dimension": s.dimension, "final_score": s.final_score, "base_score": s.base_score, "contextual_score": s.contextual_adjustment} for s in scores]

    try:
        data = await ai_service.generate_one_on_one_summary(employee.name, events_data, scores_data)
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))

    one = OneOnOne(
        employee_id=employee_id,
        summary=data.get("resumo", ""),
        strengths="\n".join(data.get("pontos_fortes", [])),
        improvements="\n".join(data.get("pontos_melhoria", [])),
        action_plan="\n".join(data.get("itens_acao", [])),
        ai_generated=True,
    )
    db.add(one)
    await db.flush()
    return one


@router.post("/generate-feedback/{employee_id}")
async def generate_feedback(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp_result = await db.execute(select(Employee).where(Employee.id == employee_id))
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    since = datetime.now(timezone.utc) - timedelta(days=90)
    events_result = await db.execute(
        select(BehaviorEvent).where(
            and_(BehaviorEvent.employee_id == employee_id, BehaviorEvent.date >= since)
        ).limit(30)
    )
    scores_result = await db.execute(
        select(Score).where(Score.employee_id == employee_id)
        .order_by(Score.calculated_at.desc()).limit(14)
    )
    events_data = [{"type": e.type, "dimension": e.dimension, "description": e.description, "impact": e.impact} for e in events_result.scalars().all()]
    scores_data = [{"dimension": s.dimension, "final_score": s.final_score} for s in scores_result.scalars().all()]

    try:
        feedback = await ai_service.generate_formal_feedback(employee.name, events_data, scores_data, "últimos 90 dias")
        return {"feedback": feedback}
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/detect-patterns/{employee_id}")
async def detect_patterns(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    events_result = await db.execute(
        select(BehaviorEvent).where(BehaviorEvent.employee_id == employee_id)
        .order_by(BehaviorEvent.date.desc()).limit(50)
    )
    events_data = [
        {"date": e.date.isoformat(), "type": e.type, "dimension": e.dimension, "description": e.description, "impact": e.impact}
        for e in events_result.scalars().all()
    ]
    try:
        patterns = await ai_service.detect_patterns(events_data)
        return {"patterns": patterns}
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/generate-score-summary/{employee_id}")
async def generate_score_summary(
    employee_id: str,
    period: str = "últimos 90 dias",
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp_result = await db.execute(select(Employee).where(Employee.id == employee_id))
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    scores_result = await db.execute(
        select(Score).where(Score.employee_id == employee_id)
        .order_by(Score.calculated_at.desc()).limit(14)
    )
    scores = scores_result.scalars().all()
    if not scores:
        raise HTTPException(status_code=422, detail="Calcule os scores antes de gerar o resumo")

    today = date.today()
    since = datetime.now(timezone.utc) - timedelta(days=90)
    period_start = today - timedelta(days=90)

    events_result = await db.execute(
        select(BehaviorEvent).where(
            and_(BehaviorEvent.employee_id == employee_id, BehaviorEvent.date >= since)
        ).order_by(BehaviorEvent.date.desc()).limit(50)
    )
    events_data = [
        {"type": e.type, "dimension": e.dimension, "description": e.description, "impact": e.impact}
        for e in events_result.scalars().all()
    ]
    scores_data = [
        {"dimension": s.dimension, "final_score": s.final_score,
         "base_score": s.base_score, "contextual_adjustment": s.contextual_adjustment}
        for s in scores
    ]

    jira = JiraService()
    jira_data = await jira.get_member_metrics(employee.name, period_start, today)

    try:
        summary = await ai_service.generate_score_summary(employee.name, scores_data, events_data, period, jira_data)
        return {**summary, "jira_metrics": jira_data}
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/generate-pdi/{employee_id}")
async def generate_pdi(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp_result = await db.execute(select(Employee).where(Employee.id == employee_id))
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    scores_result = await db.execute(
        select(Score).where(Score.employee_id == employee_id)
        .order_by(Score.calculated_at.desc()).limit(14)
    )
    scores = scores_result.scalars().all()
    gaps = [{"dimension": s.dimension, "current_score": s.final_score, "gap": f"Score {s.final_score}/10"} for s in scores if s.final_score < 6.0]

    try:
        pdi_items = await ai_service.generate_pdi(employee.name, gaps, employee.evolution_goal)
        return {"pdi_suggestions": pdi_items}
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
