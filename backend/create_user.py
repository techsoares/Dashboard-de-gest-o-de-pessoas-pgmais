"""Script para criar usuário inicial no banco SQLite."""

import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from sqlalchemy import select
from app.database import engine, Base, async_session_factory
from app.models.user import User
from app.services.auth_service import hash_password
import app.models  # noqa — registra todos os modelos


async def main():
    # Cria todas as tabelas
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("Tabelas criadas/verificadas.")

    async with async_session_factory() as session:
        email = "andressa.soares@pgmais.com.br"
        result = await session.execute(select(User).where(User.email == email))
        existing = result.scalar_one_or_none()

        if existing:
            print(f"Usuário '{email}' já existe.")
        else:
            user = User(
                email=email,
                name="Andressa Soares",
                hashed_password=hash_password("Retranca@2021"),
            )
            session.add(user)
            await session.commit()
            print(f"Usuário '{email}' criado com sucesso!")


if __name__ == "__main__":
    asyncio.run(main())
