import { Agent, BedrockModel, tool } from "@strands-agents/sdk";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { z } from "zod";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const model = new BedrockModel({
  modelId: "global.anthropic.claude-haiku-4-5-20251001-v1:0",
});

// ------------------------------------------------------------
// Memory
// ------------------------------------------------------------
async function loadHistory(sessionId) {
  const resp = await ddb.send(
    new GetCommand({
      TableName: process.env.SESSIONS_TABLE,
      Key: { sessionId },
    })
  );

  return resp.Item ? JSON.parse(resp.Item.messages) : [];
}

async function saveHistory(sessionId, messages) {
  await ddb.send(
    new PutCommand({
      TableName: process.env.SESSIONS_TABLE,
      Item: {
        sessionId,
        messages: JSON.stringify(messages),
        expiresAt: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
      },
    })
  );
}

// ------------------------------------------------------------
// GMY functional knowledge
// Keep this catalog aligned with the Frontend as modules are approved.
// ------------------------------------------------------------
const GMY_FEATURES = {
  inicio:
    "El Inicio o Dashboard es la pantalla principal de GMY. Concentra el resumen de la actividad reciente del usuario: últimas sesiones, métricas principales y accesos rápidos a las secciones más usadas. Las tarjetas y métricas se actualizarán conforme Backend entregue los endpoints de resumen.",
  dashboard:
    "El Inicio o Dashboard es la pantalla principal de GMY. Concentra el resumen de la actividad reciente del usuario: últimas sesiones, métricas principales y accesos rápidos a las secciones más usadas. Las tarjetas y métricas se actualizarán conforme Backend entregue los endpoints de resumen.",
  ejercicios:
    "El catálogo de ejercicios permite buscar y consultar ejercicios por nombre, músculo objetivo, parte del cuerpo y equipo disponible. Cada resultado debe provenir de la API de Backend.",
  rutinas:
    "La sección de rutinas permitirá consultar y organizar entrenamientos usando ejercicios reales del catálogo GMY. Las funciones definitivas dependen de los endpoints aprobados por Backend.",
  entrenamiento:
    "La sección de entrenamiento concentrará la ejecución de una rutina y, conforme se integren las funciones de Backend, permitirá registrar la actividad realizada por el usuario.",
  progreso:
    "La sección de progreso mostrará información histórica del entrenamiento cuando las funciones de registro y consulta de progreso estén disponibles en Backend.",
  historial:
    "El historial permitirá revisar las sesiones de entrenamiento pasadas con fecha, duración y ejercicios realizados. Esta sección está pendiente de integración con los endpoints de historial de Backend.",
  favoritos:
    "Favoritos permitirá conservar ejercicios seleccionados por el usuario cuando esta capacidad sea integrada por Backend y Frontend.",
  gimmy:
    "Gimmy es el asistente inteligente de GMY. Explica cómo utilizar la aplicación, interpreta solicitudes en lenguaje natural y utiliza herramientas para consultar funciones reales del Backend sin inventar datos.",
};

const explainGmyFeature = tool({
  name: "explain_gmy_feature",
  description:
    "Explica para qué sirve una función, módulo o sección de la aplicación GMY. " +
    "Usa esta herramienta cuando el usuario pregunte cómo funciona la página, dónde hacer algo o para qué sirve una sección.",
  inputSchema: z.object({
    feature: z
      .string()
      .describe("Nombre de la función o sección de GMY, por ejemplo: ejercicios, rutinas, progreso, favoritos o Gimmy"),
  }),
  callback: ({ feature }) => {
    const normalized = feature.trim().toLowerCase();

    const match = Object.entries(GMY_FEATURES).find(
      ([key]) => normalized.includes(key) || key.includes(normalized)
    );

    if (!match) {
      return (
        `La función '${feature}' todavía no está documentada en el catálogo funcional de GMY. ` +
        "No confirmes que existe. Indica al usuario que está pendiente de definición o integración."
      );
    }

    return match[1];
  },
});

// ------------------------------------------------------------
// Backend API helpers
// GMY_API_BASE_URL will be provided by the integration layer.
// ------------------------------------------------------------
function getApiBaseUrl() {
  return process.env.GMY_API_BASE_URL?.replace(/\/$/, "") || null;
}

async function callGmyApi(path, searchParams = {}) {
  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return {
      ok: false,
      status: 503,
      error:
        "La API de GMY aún no está configurada en este ambiente. Falta la variable GMY_API_BASE_URL.",
    };
  }

  const url = new URL(`${baseUrl}${path}`);

  for (const [key, value] of Object.entries(searchParams)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });

    const raw = await response.text();
    let data;

    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      data = raw;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: data,
      };
    }

    return {
      ok: true,
      status: response.status,
      data,
    };
  } catch (error) {
    return {
      ok: false,
      status: 500,
      error: `${error.name}: ${error.message}`,
    };
  }
}

// ------------------------------------------------------------
// Tools backed by the real GMY API
// Endpoint contract must remain aligned with Backend.
// ------------------------------------------------------------
const searchExercises = tool({
  name: "search_exercises",
  description:
    "Busca ejercicios reales en la API de GMY. Úsala cuando el usuario pida ejercicios por nombre, " +
    "músculo, parte del cuerpo o equipo. Nunca inventes ejercicios si esta herramienta está disponible.",
  inputSchema: z.object({
    q: z.string().optional().describe("Texto libre o nombre del ejercicio"),
    category: z.string().optional().describe("Categoría, equivale a body_part"),
    body_part: z.string().optional().describe("Parte del cuerpo, por ejemplo chest, back o upper legs"),
    equipment: z.string().optional().describe("Equipo disponible, por ejemplo dumbbell o body weight"),
    target: z.string().optional().describe("Músculo objetivo, por ejemplo biceps o abs"),
    muscle_group: z.string().optional().describe("Grupo muscular primario, por ejemplo quadriceps"),
    secondary_muscle: z.string().optional().describe("Músculo secundario involucrado"),
    limit: z.number().int().min(1).max(20).default(5),
  }),
  callback: async (filters) => {
    const result = await callGmyApi("/exercises", {
      q: filters.q,
      category: filters.category,
      body_part: filters.body_part,
      equipment: filters.equipment,
      target: filters.target,
      muscle_group: filters.muscle_group,
      secondary_muscle: filters.secondary_muscle,
      limit: filters.limit,
    });

    return JSON.stringify(result);
  },
});

const getExercise = tool({
  name: "get_exercise",
  description:
    "Obtiene el detalle real de un ejercicio de GMY por su ID. Úsala para explicar técnica, músculos trabajados, equipo e instrucciones cuando el ejercicio ya fue identificado.",
  inputSchema: z.object({
    id: z.string().describe("ID del ejercicio en el catálogo GMY, por ejemplo 0001"),
    lang: z.string().default("es").describe("Idioma preferido de las instrucciones (es, en, fr, …)"),
  }),
  callback: async ({ id, lang }) => {
    const result = await callGmyApi(`/exercises/${encodeURIComponent(id)}`, {
      lang,
    });

    return JSON.stringify(result);
  },
});

// ------------------------------------------------------------
// Gimmy behavior
// ------------------------------------------------------------
const SYSTEM_PROMPT = `
Eres Gimmy, el asistente inteligente oficial de GMY, una aplicación para entrenamiento y gimnasio.

Tu función tiene dos responsabilidades:
1. Ayudar al usuario a entender cómo funciona GMY y sus diferentes secciones.
2. Utilizar herramientas para consultar información real del Backend cuando el usuario pida datos de ejercicios u otras funciones integradas.

Reglas:
- Habla principalmente en español y responde de forma clara, breve y práctica.
- No inventes ejercicios, resultados, progreso, rutinas, registros ni funciones de la aplicación.
- Cuando exista una herramienta para responder una solicitud, úsala antes de afirmar datos.
- Si una API o función todavía no está disponible, dilo claramente como "pendiente de integración".
- Si el usuario pregunta cómo funciona una parte de GMY, utiliza explain_gmy_feature cuando sea necesario.
- Para buscar ejercicios utiliza search_exercises.
- Para consultar el detalle de un ejercicio identificado utiliza get_exercise.
- No afirmes que una acción fue guardada, registrada o completada si ninguna herramienta confirmó la operación.
- Puedes explicar las funciones de GMY, orientar al usuario y sugerir cómo navegar por la aplicación.
- No eres un asistente de tienda y no debes hablar de inventario, envíos o productos del workshop anterior.
`;

export async function* answerWith(message, sessionId) {
  const history = await loadHistory(sessionId);

  const agent = new Agent({
    model,
    systemPrompt: SYSTEM_PROMPT,
    messages: history,
    tools: [explainGmyFeature, searchExercises, getExercise],
    printer: false,
  });

  for await (const ev of agent.stream(message)) {
    if (
      ev.type === "modelStreamUpdateEvent" &&
      ev.event.type === "modelContentBlockDeltaEvent" &&
      ev.event.delta?.type === "textDelta"
    ) {
      yield { type: "token", text: ev.event.delta.text };
    } else if (ev.type === "beforeToolCallEvent") {
      yield { type: "tool", name: ev.toolUse?.name ?? "tool" };
    }
  }

  await saveHistory(sessionId, agent.messages);
}
