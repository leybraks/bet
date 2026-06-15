0
# BET — Plataforma de Predicción de Apuestas Deportivas

Plataforma que **ayuda a apostar mejor** (no apuesta dinero real): compara cuotas entre casas,
detecta *value bets* (+EV) y picks por nivel de confianza, y lleva el tracking de tu rendimiento.

> ⚠️ **Expectativa honesta:** ningún modelo predice resultados deportivos con certeza. El objetivo
> es **rentabilidad a largo plazo (+EV)**, no "ganar siempre". Ninguna apuesta es segura.

## Arquitectura

```
React (Vite, TS)  ──HTTP/JSON──>  Laravel API (auth, usuarios, bets)  ──>  PostgreSQL
                                          │
                                          └──HTTP──>  Servicio Python (FastAPI): predicciones + ingesta
                                                              ├──> The Odds API (cuotas)
                                                              └──> API-Sports (resultados/estadísticas)
```

| Servicio    | Stack                       | Puerto | Carpeta       |
|-------------|-----------------------------|--------|---------------|
| frontend    | React 19 + Vite + TS        | 5173   | `/frontend`   |
| backend     | Laravel 13 + PHP 8.4        | 8000   | `/backend`    |
| ml-service  | FastAPI + Python 3.12       | 8001   | `/ml-service` |
| postgres    | PostgreSQL 16               | 5432   | —             |

## Requisitos

- Docker Desktop (con Docker Compose)

## Arranque (desarrollo)

```bash
# 1. Copia las variables de entorno y rellena las API keys cuando las tengas
cp .env.example .env

# 2. Levanta todo el stack
docker compose up -d --build

# 3. Verifica
#   Frontend:    http://localhost:5173
#   Backend API: http://localhost:8000
#   ML health:   http://localhost:8001/health
```

Las migraciones de Laravel se ejecutan automáticamente al arrancar el contenedor `backend`.

### Datos de demo (sin API keys)

Para poblar partidos, cuotas, predicciones y picks de muestra:

```bash
# 1. Carga partidos + cuotas + ratings Elo de muestra
docker compose exec ml-service python -m app.ingest.seed

# 2. Genera predicciones y señales de valor (+EV, confianza, Kelly)
docker compose exec ml-service python -m app.models.pipeline
```

Con API keys reales (en `.env`), en vez del seed usa la ingesta real:

```bash
# Cuotas reales desde The Odds API (endpoint protegido con ML_SHARED_TOKEN)
curl -X POST http://localhost:8001/ingest/odds -H "X-Internal-Token: <ML_SHARED_TOKEN>"
docker compose exec ml-service python -m app.models.pipeline
```

### Tests del modelo

```bash
docker compose exec ml-service python -m pytest -q
```

## APIs de datos

- **The Odds API** (cuotas multi-casa): https://the-odds-api.com — free 500 créditos/mes.
- **API-Sports** (resultados/estadísticas): https://api-sports.io — free 100 req/día.
- **Open-Meteo** (clima): https://open-meteo.com — gratis, sin key.

Pon las keys en `.env` (`THE_ODDS_API_KEY`, `API_SPORTS_KEY`).

## Estructura

- `backend/`   — API REST, autenticación (Sanctum), modelos Eloquent, migraciones.
- `ml-service/`— ingesta de datos, modelos de predicción (Poisson/Dixon-Coles, Elo), value/Kelly.
- `frontend/`  — SPA React: dashboard, comparador de cuotas, picks por confianza, mis apuestas.
