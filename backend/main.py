"""Ponto de entrada da aplicação FastAPI."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base
import app.models  # noqa: F401 — registra todos os modelos no metadata
from app.api.routes import employees, events, scores, pdis, one_on_ones, ai, auth, objectives, jira


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(
    title="PGMais - Gestão de Performance",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3737"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(employees.router, prefix="/api/v1/employees", tags=["employees"])
app.include_router(events.router, prefix="/api/v1/events", tags=["events"])
app.include_router(scores.router, prefix="/api/v1/scores", tags=["scores"])
app.include_router(pdis.router, prefix="/api/v1/pdis", tags=["pdis"])
app.include_router(one_on_ones.router, prefix="/api/v1/one-on-ones", tags=["one-on-ones"])
app.include_router(ai.router, prefix="/api/v1/ai", tags=["ai"])
app.include_router(objectives.router, prefix="/api/v1/objectives", tags=["objectives"])
app.include_router(jira.router, prefix="/api/v1/jira", tags=["jira"])


@app.get("/health")
async def health():
    return {"status": "ok"}
