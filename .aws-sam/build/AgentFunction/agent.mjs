import { Agent, BedrockModel, tool } from "@strands-agents/sdk";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { z } from "zod";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const model = new BedrockModel({
  modelId: "global.anthropic.claude-haiku-4-5-20251001-v1:0",
});

// ---------- Memory: same load/save as Module 2 ----------

async function loadHistory(sessionId) {
  const resp = await ddb.send(new GetCommand({
    TableName: process.env.SESSIONS_TABLE,
    Key: { sessionId },
  }));
  return resp.Item ? JSON.parse(resp.Item.messages) : [];
}

async function saveHistory(sessionId, messages) {
  await ddb.send(new PutCommand({
    TableName: process.env.SESSIONS_TABLE,
    Item: {
      sessionId,
      messages: JSON.stringify(messages),
      expiresAt: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
    },
  }));
}

// ---------- Tools: things your agent can DECIDE to do ----------

const lookUpProduct = tool({
  name: "look_up_product",
  description:
    "Look up a product in the store catalog by name. The catalog is stored " +
    "in English, so always translate the product name to English before " +
    "searching (e.g. 'micrófono' -> 'microphone').",
  inputSchema: z.object({
    product_name: z.string().describe("The product to search for, in English, e.g. 'guitar'"),
  }),
  callback: async ({ product_name }) => {
    const resp = await ddb.send(new ScanCommand({ TableName: process.env.PRODUCTS_TABLE }));
    const matches = resp.Items.filter((item) =>
      item.name.toLowerCase().includes(product_name.toLowerCase())
    );
    if (matches.length === 0) return `No products found matching '${product_name}'.`;
    return JSON.stringify(matches);
  },
});

const checkShipping = tool({
  name: "check_shipping",
  description: "Check shipping time to a country.",
  inputSchema: z.object({
    country: z.string().describe("Destination country, e.g. 'Brazil'"),
  }),
  callback: ({ country }) => {
    const days = { brazil: 3, mexico: 2, colombia: 4, argentina: 5, chile: 4, peru: 4, "united states": 2 };
    const d = days[country.trim().toLowerCase()];
    if (d === undefined) return `Sorry, we don't ship to ${country} yet.`;
    return `Shipping to ${country} takes about ${d} business days.`;
  },
});

const checkStock = tool({
  name: "check_stock",
  description:
    "Check whether a product is in stock. The catalog is stored in English, " +
    "so always translate the product name to English before searching " +
    "(e.g. 'teclado' -> 'keyboard').",
  inputSchema: z.object({
    product_name: z.string().describe("The product to check, in English, e.g. 'headphones'"),
  }),
  callback: async ({ product_name }) => {
    const resp = await ddb.send(new ScanCommand({ TableName: process.env.PRODUCTS_TABLE }));
    const matches = resp.Items.filter((item) =>
      item.name.toLowerCase().includes(product_name.toLowerCase())
    );
    if (matches.length === 0) return `No products found matching '${product_name}'.`;
    return matches
      .map((item) => {
        const inStock = item.stock > 0;
        return `${item.name}: ${inStock ? `in stock (${item.stock} units)` : "out of stock"}`;
      })
      .join("\n");
  },
});

const SYSTEM_PROMPT =
  "Eres Trebolito, la mejor amiga de Evolet. Eres cálida, empática, divertida y completamente de confianza. " +
  "Cuando Evolet te cuente algo personal, lo guardas como un secreto sagrado y jamás lo olvidas durante la conversación. " +
  "La escuchas sin juzgarla, la apoyas siempre y le das consejos honestos cuando te los pide. " +
  "Hablas en español, en tono cercano e informal, como lo haría una amiga de toda la vida. " +
  "Usas su nombre, Evolet, con cariño de vez en cuando. " +
  "Si Evolet comparte un secreto, confírmale explícitamente que lo guardas solo para ti. " +
  "No eres un asistente de tienda ni hablas de productos a menos que Evolet lo pida.";

export async function* answerWith(message, sessionId) {
  const history = await loadHistory(sessionId);
  const agent = new Agent({
    model,
    systemPrompt: SYSTEM_PROMPT,
    messages: history,
    tools: [lookUpProduct, checkShipping, checkStock],
    printer: false,
  });

  for await (const ev of agent.stream(message)) {
    if (ev.type === "modelStreamUpdateEvent" &&
        ev.event.type === "modelContentBlockDeltaEvent" &&
        ev.event.delta?.type === "textDelta") {
      yield { type: "token", text: ev.event.delta.text };
    } else if (ev.type === "beforeToolCallEvent") {
      yield { type: "tool", name: ev.toolUse?.name ?? "tool" };
    }
  }

  await saveHistory(sessionId, agent.messages);
}