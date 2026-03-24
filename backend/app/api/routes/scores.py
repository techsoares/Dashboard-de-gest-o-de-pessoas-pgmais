"""Rotas de scores."""

from datetime import date, datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.behavior_event import BehaviorEvent
from app.models.employee import Employee
from app.models.score import Score
from app.schemas.score import ScoreResponse
from app.services.auth_service import get_current_user
from app.models.user import User
from app.services.jira_service import JiraService

router = APIRouter()

ALL_DIMENSIONS = ["execution", "performance", "hard_skills", "soft_skills", "culture", "evolution", "innovation"]


def _recency_factor(event_date: datetime, ref: date) -> float:
    ref_dt = datetime.combine(ref, datetime.min.time()).replace(tzinfo=timezone.utc)
    ev_dt = event_date if event_date.tzinfo else event_date.replace(tzinfo=timezone.utc)
    days = (ref_dt - ev_dt).days
    return max(0.0, 1.0 - days / 180.0)


@router.post("/calculate/{employee_id}", response_model=list[ScoreResponse])
async def calculate_scores(
    employee_id: str,
    period: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    emp_result = await db.execute(select(Employee).where(Employee.id == employee_id))
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Colaborador não encontrado")

    today = date.today()
    period_label = period or f"{today.year}-Q{(today.month - 1) // 3 + 1}"
    period_start = today - timedelta(days=90)

    jira = JiraService()
    # Usa jira_account_id vinculado diretamente (mais confiável que match por nome)
    jira_data = await jira.get_member_metrics(
        employee.name,
        period_start,
        today,
        account_id=employee.jira_account_id,
    )

    base_scores = {d: 5.0 for d in ALL_DIMENSIONS}
    if jira_data:
        delivery_rate = jira_data.get("delivery_rate")
        on_time_rate  = jira_data.get("on_time_rate")

        if delivery_rate is not None:
            if on_time_rate is not None:
                # Execution = 60% taxa de entrega + 40% pontualidade (entregas no prazo)
                base_scores["execution"] = min(10.0, delivery_rate * 6.0 + on_time_rate * 4.0)
            else:
                # Sem due dates cadastradas: usa apenas taxa de entrega
                base_scores["execution"] = min(10.0, delivery_rate * 10.0)

        total      = jira_data.get("total_assigned", 0)
        bugs_total = jira_data.get("bugs_total", 0)
        if total > 0:
            bug_ratio = bugs_total / total
            base_scores["performance"] = min(10.0, max(3.0, 7.0 - bug_ratio * 5.0))

    start_dt = datetime.combine(period_start, datetime.min.time()).replace(tzinfo=timezone.utc)
    events_result = await db.execute(
        select(BehaviorEvent).where(
            and_(
                BehaviorEvent.employee_id == employee_id,
                BehaviorEvent.expired == False,  # noqa: E712
                BehaviorEvent.date >= start_dt,
            )
        )
    )
    events = events_result.scalars().all()

    adjustments = {d: 0.0 for d in ALL_DIMENSIONS}
    for ev in events:
        rf = _recency_factor(ev.date, today)
        adjustments[ev.dimension] = adjustments.get(ev.dimension, 0.0) + ev.impact * ev.confidence * rf
    for d in adjustments:
        adjustments[d] = max(-2.0, min(2.0, adjustments[d]))

    scores = []
    for dim in ALL_DIMENSIONS:
        base = round(base_scores[dim], 2)
        adj = round(adjustments[dim], 2)
        final = round(max(0.0, min(10.0, base + adj)), 2)
        score = Score(
            employee_id=employee_id,
            dimension=dim,
            period=period_label,
            base_score=base,
            contextual_adjustment=adj,
            final_score=final,
        )
        db.add(score)
        scores.append(score)

    await db.flush()
    return scores


@router.get("/{employee_id}", response_model=list[ScoreResponse])
async def get_scores(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Score).where(Score.employee_id == employee_id)
        .order_by(Score.calculated_at.desc()).limit(50)
    )
    return result.scalars().all()


@router.get("/{employee_id}/latest", response_model=list[ScoreResponse])
async def get_latest_scores(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    scores = []
    for dim in ALL_DIMENSIONS:
        result = await db.execute(
            select(Score).where(and_(Score.employee_id == employee_id, Score.dimension == dim))
            .order_by(Score.calculated_at.desc()).limit(1)
        )
        score = result.scalar_one_or_none()
        if score:
            scores.append(score)
    return scores
