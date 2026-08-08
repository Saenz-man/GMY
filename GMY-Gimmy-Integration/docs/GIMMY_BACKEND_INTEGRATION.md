# Gimmy ↔ Backend Integration

## Architecture

```
Usuario
  │
  ▼
POST /chat
  │
  ▼  (streaming NDJSON)
AgentFunction  (nube-agent-gimmy)
  │  Strands Agents SDK + Bedrock Claude Haiku
  │  DynamoDB: agent-sessions  ← conversation memory
  │
  ├─ tool: explain_gmy_feature   (in-memory, no API call)
  │
  ├─ tool: search_exercises
  │           │
  │           ▼
  │         GET /exercises?q=...&body_part=...&...
  │           │
  │           ▼
  │         ExerciseApiFunction  (nube-agent-gimmy-exercises)
  │           │
  │           ▼
  │         exercise-service.mjs
  │           │
  │           ▼
  │         exercise-api/data/exercises.json  (1 324 registros, cargado en cold start)
  │
  └─ tool: get_exercise
              │
              ▼
            GET /exercises/{id}?lang=es
              │
              ▼
            ExerciseApiFunction
              │
              ▼
            exercise-service.mjs → getExerciseById()
```

## Variable de entorno

`AgentFunction` recibe `GMY_API_BASE_URL` en tiempo de despliegue:

```
GMY_API_BASE_URL = https://<Api>.execute-api.<Region>.amazonaws.com/prod
```

Ambas Lambdas comparten el mismo API Gateway (`nube-agent-gimmy-api`).

## Tools de Gimmy

### `search_exercises`

Consume `GET /exercises`.

Parámetros que acepta:

| Param             | Tipo   | Descripción                           |
|-------------------|--------|---------------------------------------|
| `q`               | string | Búsqueda libre                        |
| `category`        | string | Categoría (equivale a body_part)      |
| `body_part`       | string | Parte del cuerpo                      |
| `equipment`       | string | Equipo necesario                      |
| `target`          | string | Músculo objetivo                      |
| `muscle_group`    | string | Grupo muscular primario               |
| `secondary_muscle`| string | Músculo secundario                    |
| `limit`           | number | Máximo resultados (1–20, default 5)   |

Cuándo la usa Gimmy: cuando el usuario solicita una lista de ejercicios por cualquier criterio.
No puede inventar ejercicios — debe usar esta tool.

### `get_exercise`

Consume `GET /exercises/{id}`.

Parámetros:

| Param | Tipo   | Descripción                           |
|-------|--------|---------------------------------------|
| `id`  | string | ID del ejercicio, ej. `0001`          |
| `lang`| string | Idioma de las instrucciones (default `es`) |

Cuándo la usa Gimmy: cuando el usuario pide detalles, técnica o instrucciones de un ejercicio ya identificado.

## Regla crítica

> Si el usuario solicita datos del catálogo (ejercicios, grupos musculares, equipo), Gimmy **siempre** usa las tools antes de responder. Nunca inventa ejercicios.

## Endpoints del API completo (stack nube-agent-gimmy)

| Método | Path             | Lambda destino         | Función                        |
|--------|------------------|------------------------|-------------------------------|
| GET    | /                | AgentFunction          | Chat de desarrollo (HTML)     |
| POST   | /chat            | AgentFunction          | Gimmy streaming NDJSON        |
| GET    | /health          | ExerciseApiFunction    | Health check del catálogo     |
| GET    | /exercises       | ExerciseApiFunction    | Lista paginada con filtros    |
| GET    | /exercises/{id}  | ExerciseApiFunction    | Detalle de un ejercicio       |
| GET    | /catalogs        | ExerciseApiFunction    | Valores únicos del dataset    |

## Archivos clave

| Archivo                              | Rol                                            |
|--------------------------------------|------------------------------------------------|
| `src/agent.mjs`                      | Gimmy: tools, system prompt, Bedrock, DynamoDB |
| `src/index.mjs`                      | Handler Lambda streaming                       |
| `exercise-api/src/handler.mjs`       | Router HTTP del API de ejercicios              |
| `exercise-api/src/exercise-service.mjs` | Lógica de búsqueda y detalle               |
| `exercise-api/src/response.mjs`      | Helpers de respuesta HTTP + CORS               |
| `exercise-api/data/exercises.json`   | Dataset 1 324 ejercicios (copia limpia)        |
| `template.yaml`                      | SAM: toda la infraestructura del stack         |
