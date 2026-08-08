# GMY — Gimmy Integration Package

Este paquete convierte el agente del workshop en **Gimmy**, el asistente inteligente de GMY, sin romper la base serverless que ya funciona.

## Qué se conserva

- AWS Lambda.
- Amazon Bedrock + Strands Agents SDK.
- Memoria de conversación en DynamoDB por `sessionId`.
- Response streaming.
- `POST /chat` como contrato estable entre Frontend y Gimmy.
- `GET /` como chat temporal únicamente para pruebas.

## Qué se cambió

- Se eliminó del agente la lógica de tienda, stock y envíos.
- Se agregó conocimiento funcional inicial de GMY.
- Se agregaron las tools:
  - `explain_gmy_feature`
  - `search_exercises`
  - `get_exercise`
- Se agregó `GMY_API_BASE_URL` como parámetro de infraestructura.
- El chat temporal ahora está identificado como Gimmy.

## Estructura

```text
GMY-Gimmy-Integration/
├── src/
│   ├── agent.mjs
│   ├── index.mjs
│   ├── chat-page.mjs
│   └── package.json
├── template.yaml
├── samconfig.toml
└── docs/
    └── INTEGRACION-FRONT-BACK-AWS.md
```

## Uso ahora, mientras Backend termina

Copia estos archivos sobre tu rama `HU-Gimmy` o sobre la rama de integración que estés probando y ejecuta:

```bash
sam build
sam deploy
```

Sin `GMY_API_BASE_URL`, Gimmy puede explicar GMY pero indicará que las búsquedas reales de ejercicios están pendientes de integración.

## Cuando Backend entregue su API

Despliega proporcionando la URL base:

```bash
sam deploy --parameter-overrides GmyApiBaseUrl="https://TU-API.execute-api.us-east-1.amazonaws.com/prod"
```

El contrato esperado inicialmente es:

```text
GET /exercises
GET /exercises/{id}
```

Los filtros usados por Gimmy son `q`, `body_part`, `equipment`, `target`, `muscle_group` y `limit`.

## Cuando Frontend termine la página GMY

**No es necesario reutilizar `chat-page.mjs`.** Ese archivo es solamente una interfaz temporal de prueba.

Frontend debe conectar su propio componente de chat a:

```text
POST /chat
```

Body:

```json
{
  "message": "Quiero ejercicios de pecho con mancuernas",
  "sessionId": "uuid-de-la-conversacion"
}
```

La respuesta llega por streaming en formato NDJSON con eventos como:

```json
{"type":"tool","name":"search_exercises"}
{"type":"token","text":"Perfecto..."}
{"type":"done"}
```

De esta forma, **Frontend puede cambiar completamente el diseño sin tocar Gimmy**.

## Nota del workshop

Los nombres `nube-agent`, `nube-agent-api`, `agent-sessions` y el role `nube-agent-execution-role` se mantienen intencionalmente porque la cuenta temporal del workshop ya tiene permisos preconfigurados alrededor de esos recursos. En una cuenta AWS propia se deben parametrizar/renombrar como recursos GMY definitivos.
