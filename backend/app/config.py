"""Configurações da aplicação carregadas via variáveis de ambiente."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Banco de dados
    DATABASE_URL: str = "postgresql+asyncpg://user:pass@localhost:5432/pgmais_db"

    # Groq AI
    GROQ_API_KEY: str = ""

    # Jira
    JIRA_API_URL: str = ""
    JIRA_API_TOKEN: str = ""

    # Feedz
    FEEDZ_API_URL: str = ""
    FEEDZ_API_KEY: str = ""

    # Ambiente da aplicação
    APP_ENV: str = "development"

    # JWT
    JWT_SECRET: str = "dev-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    model_config = {
        "env_file": "../.env",
        "env_file_encoding": "utf-8",
        "case_sensitive": True,
    }


settings = Settings()
