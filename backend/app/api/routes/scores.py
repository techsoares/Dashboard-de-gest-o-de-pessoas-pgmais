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
router = APIRouter()

ALL_DIMENSIONS = [
    "resiliencia_evolutiva", "empatia_multifocal", "pensamento_critico",
    "tomada_de_decisoes", "cocriacao_criatividade", "habilidades_tecnicas", "engajamento",
]

# Escala 1–4: 1=Necessita suporte | 2=Em desenvolvimento | 3=Performance sólida | 4=Performance destaque
SCORE_MIN = 1.0
SCORE_MAX = 4.0
SCORE_BASE = 2.5  # ponto neutro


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

    scores = []
    for dim in ALL_DIMENSIONS:
        # Filtrar eventos por dimensão
        events_for_dim = [e for e in events if e.dimension == dim]

        if not events_for_dim:
            # Sem eventos: usar SCORE_BASE como valor neutro
            base = SCORE_BASE
            final = SCORE_BASE
        else:
            # Calcular total de peso (confidence × recency_factor)
            total_weight = sum(e.confidence * _recency_factor(e.date, today) for e in events_for_dim)

            if total_weight == 0:
                # Sem peso relevante: usar SCORE_BASE
                base = SCORE_BASE
                final = SCORE_BASE
            else:
                # Média simples dos scores
                base = sum(e.score for e in events_for_dim) / len(events_for_dim)

                # Média ponderada: (score × confidence × recency_factor) / total_weight
                weighted_sum = sum(
                    e.score * e.confidence * _recency_factor(e.date, today)
                    for e in events_for_dim
                )
                final = weighted_sum / total_weight

        # Clampar entre 1.0 e 4.0
        base = max(SCORE_MIN, min(SCORE_MAX, base))
        final = max(SCORE_MIN, min(SCORE_MAX, final))

        score = Score(
            employee_id=employee_id,
            dimension=dim,
            period=period_label,
            base_score=round(base, 2),
            contextual_adjustment=0.0,
            final_score=round(final, 2),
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
