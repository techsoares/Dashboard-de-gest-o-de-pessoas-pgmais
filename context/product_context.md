# PGMais - Plataforma de Gestão de Performance

## Objetivo
Sistema de avaliação contínua de liderados com foco em evolução profissional baseada em evidência.
Permite que líderes acompanhem performance individual, registrem eventos comportamentais,
gerem scores por dimensão, identifiquem gaps e pontos fortes, e gerem insights com IA.

## Princípios
1. Avaliação baseada em dados + contexto (comentários obrigatórios)
2. Score nunca é puramente subjetivo
3. IA nunca decide nota final, apenas sugere e analisa
4. Tudo deve ser rastreável (auditável)
5. Foco em evolução profissional (não apenas avaliação)
6. Uso obrigatório da metodologia SMART para evolução

## Dimensões de Avaliação (Fixas)
- **Entrega (Execution)**: capacidade de entregar tarefas no prazo e com qualidade
- **Resultado (Performance)**: impacto das entregas nos resultados do negócio
- **Hard Skills**: competências técnicas específicas do cargo
- **Soft Skills**: competências comportamentais e interpessoais
- **Cultura**: alinhamento com valores e cultura organizacional
- **Evolução (PDI + Carreira)**: progresso no desenvolvimento profissional
- **Inovação / Projetos**: contribuição com ideias e projetos estratégicos

> Pesos variam por cargo (configurável). Avaliação é individual.

## Eventos (BehaviorEvent) - Core do Sistema
Cada evento é um registro comportamental com:
- Tipo: positive | negative | neutral
- Dimensão associada
- Descrição obrigatória (texto)
- Impacto: -2 a +2
- Confiança: 0 a 1
- Pode ser sugerido por IA
- Expiração manual (nunca automática)

**Regra fundamental**: comentário é obrigatório para justificar qualquer avaliação.

## Cálculo de Score
```
Score Final = Score Base + Ajuste de Eventos
```

- **Score Base**: dados objetivos (Jira + manual)
- **Score Contextual**: derivado dos eventos/comentários
- Limite de impacto por dimensão: ±2 por período
- Aplica peso de confiança
- Aplica fator temporal (recência)

## Integrações
- **Jira**: volume de entregas, lead time, bugs

## Cadastro Manual (sem integração externa)
- **Objetivos (OKRs)**: cadastro manual por profissional
- **Metas**: cadastro manual vinculado aos objetivos
- **PDI**: cadastro manual com metodologia SMART

## IA (Groq)
1. Classificar comentários automaticamente
2. Sugerir impacto de eventos
3. Detectar padrões comportamentais
4. Gerar resumo para 1:1
5. Gerar feedback formal
6. Gerar PDI baseado em SMART

## Metodologia SMART (Obrigatória)
Todo plano de evolução deve conter:
- **S**pecific: objetivo claro e específico
- **M**easurable: critério de medição definido
- **A**chievable: alcançável dentro do contexto
- **R**elevant: relevante para a evolução da pessoa
- **T**ime-bound: prazo definido

## Funcionalidades Principais
1. Cadastro de liderados
2. Registro de comentários estruturados
3. Integração com Jira e Feedz
4. Dashboard individual
5. Timeline de eventos
6. Radar de competências
7. Score por dimensão
8. Geração automática de insights
9. Geração de feedback 1:1
10. Geração de PDI SMART
11. Objetivo de evolução por pessoa
