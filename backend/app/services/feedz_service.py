"""Serviço de integração com Feedz.

Atualmente retorna dados simulados (mock) para desenvolvimento.
Os métodos estão preparados para integração real com a API do Feedz.
"""

import logging
import random
from datetime import date, timedelta

from app.core.config import settings

logger = logging.getLogger(__name__)


class FeedzService:
    """Serviço para obter dados de avaliação e cultura do Feedz."""

    def __init__(self):
        self.api_url = settings.FEEDZ_API_URL
        self.api_key = settings.FEEDZ_API_KEY

    async def get_member_evaluations(self, member_name: str) -> dict | None:
        """
        Retorna dados de avaliação de um membro do Feedz.

        Retorno:
            dict com culture_score, soft_skills_score, feedbacks, etc.
        """
        # TODO: Integrar com API real do Feedz
        # Exemplo de integração real:
        # async with httpx.AsyncClient() as client:
        #     headers = {
        #         "Authorization": f"Bearer {self.api_key}",
        #         "Content-Type": "application/json",
        #     }
        #     response = await client.get(
        #         f"{self.api_url}/employees",
        #         headers=headers,
        #         params={"name": member_name},
        #     )
        #     employee = response.json()
        #     # Buscar avaliações do colaborador
        #     evaluations = await client.get(
        #         f"{self.api_url}/employees/{employee['id']}/evaluations",
        #         headers=headers,
        #     )

        logger.info(f"[MOCK] Buscando avaliações Feedz para: {member_name}")
        return self._generate_mock_evaluations(member_name)

    async def get_feedback_history(self, member_name: str) -> list[dict]:
        """
        Retorna histórico de feedbacks recebidos pelo membro.

        Retorno:
            Lista de feedbacks com data, tipo, conteúdo e autor.
        """
        # TODO: Integrar com API real do Feedz
        # async with httpx.AsyncClient() as client:
        #     response = await client.get(
        #         f"{self.api_url}/employees/{employee_id}/feedbacks",
        #         headers=headers,
        #     )

        logger.info(f"[MOCK] Buscando feedbacks Feedz para: {member_name}")
        return self._generate_mock_feedback_history(member_name)

    async def get_recognition_data(self, member_name: str) -> dict | None:
        """
        Retorna dados de reconhecimento (kudos, estrelas, etc).

        Retorno:
            dict com total de reconhecimentos, categorias, etc.
        """
        # TODO: Integrar com API real do Feedz
        # async with httpx.AsyncClient() as client:
        #     response = await client.get(
        #         f"{self.api_url}/employees/{employee_id}/recognitions",
        #         headers=headers,
        #     )

        logger.info(f"[MOCK] Buscando reconhecimentos Feedz para: {member_name}")
        return self._generate_mock_recognition_data(member_name)

    async def get_engagement_score(self, member_name: str) -> float | None:
        """
        Retorna score de engajamento do membro.

        Retorno:
            Float de 0 a 10 representando o engajamento.
        """
        # TODO: Integrar com API real do Feedz (pesquisas de clima/engajamento)
        logger.info(f"[MOCK] Buscando engajamento Feedz para: {member_name}")
        seed = sum(ord(c) for c in member_name)
        random.seed(seed + 200)
        score = round(random.uniform(5.0, 9.5), 1)
        random.seed()
        return score

    def _generate_mock_evaluations(self, member_name: str) -> dict:
        """Gera dados simulados de avaliação."""
        seed = sum(ord(c) for c in member_name)
        random.seed(seed + 300)

        competencies = [
            "Comunicação", "Trabalho em Equipe", "Proatividade",
            "Resolução de Problemas", "Liderança", "Adaptabilidade",
            "Orientação a Resultados", "Inovação",
        ]

        evaluation_data = {
            "culture_score": round(random.uniform(5.0, 9.5), 1),
            "soft_skills_score": round(random.uniform(5.0, 9.5), 1),
            "overall_evaluation_score": round(random.uniform(5.0, 9.5), 1),
            "last_evaluation_date": (date.today() - timedelta(days=random.randint(30, 180))).isoformat(),
            "evaluation_cycle": "2025-Q4",
            "self_evaluation_score": round(random.uniform(6.0, 9.0), 1),
            "manager_evaluation_score": round(random.uniform(5.5, 9.5), 1),
            "peer_evaluation_score": round(random.uniform(5.0, 9.0), 1),
            "competency_scores": {
                comp: round(random.uniform(4.0, 10.0), 1)
                for comp in competencies
            },
            "strengths_identified": random.sample(competencies, k=3),
            "development_areas": random.sample(competencies, k=2),
            "goals_completion_rate": round(random.uniform(0.5, 1.0), 2),
            "total_feedbacks_received": random.randint(5, 30),
            "total_feedbacks_given": random.randint(3, 20),
            "recognition_count": random.randint(2, 15),
        }

        random.seed()
        return evaluation_data

    def _generate_mock_feedback_history(self, member_name: str) -> list[dict]:
        """Gera histórico simulado de feedbacks."""
        seed = sum(ord(c) for c in member_name)
        random.seed(seed + 400)

        feedback_types = ["Reconhecimento", "Construtivo", "Elogio", "Sugestão"]
        feedback_topics = [
            "Excelente apresentação no sprint review",
            "Boa comunicação com o time de produto",
            "Precisa melhorar organização das tarefas",
            "Ótima iniciativa na resolução do bug crítico",
            "Mentoria excelente para os novos membros",
            "Poderia participar mais das cerimônias do time",
            "Documentação clara e bem estruturada",
            "Precisa ser mais assertivo nas reuniões",
            "Entregou o projeto antes do prazo",
            "Colaboração excepcional no hackathon",
        ]

        feedbacks = []
        num_feedbacks = random.randint(5, 15)

        for _ in range(num_feedbacks):
            feedback_date = date.today() - timedelta(days=random.randint(1, 180))
            feedbacks.append({
                "date": feedback_date.isoformat(),
                "type": random.choice(feedback_types),
                "content": random.choice(feedback_topics),
                "author": f"Gestor(a) {random.choice(['Ana', 'Carlos', 'Maria', 'João', 'Fernanda'])}",
                "is_anonymous": random.choice([True, False]),
                "rating": random.randint(3, 5) if random.random() > 0.3 else None,
            })

        random.seed()
        return sorted(feedbacks, key=lambda x: x["date"], reverse=True)

    def _generate_mock_recognition_data(self, member_name: str) -> dict:
        """Gera dados simulados de reconhecimento."""
        seed = sum(ord(c) for c in member_name)
        random.seed(seed + 500)

        categories = ["Inovação", "Colaboração", "Entrega", "Cultura", "Liderança"]

        recognition_data = {
            "total_received": random.randint(5, 30),
            "total_given": random.randint(3, 20),
            "this_month_received": random.randint(0, 5),
            "this_month_given": random.randint(0, 4),
            "by_category": {
                cat: random.randint(0, 8)
                for cat in categories
            },
            "top_recognizers": [
                f"Colega {random.choice(['A', 'B', 'C', 'D', 'E'])}"
                for _ in range(3)
            ],
            "streak_days": random.randint(0, 30),
            "rank_in_team": random.randint(1, 10),
        }

        random.seed()
        return recognition_data
