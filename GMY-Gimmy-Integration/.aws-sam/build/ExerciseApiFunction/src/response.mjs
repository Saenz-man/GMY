const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET,OPTIONS,POST",
};

export function ok(body, extra = {}) {
  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS, ...extra },
    body: JSON.stringify(body),
  };
}

export function err(status, code, message) {
  return {
    statusCode: status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    body: JSON.stringify({ error: { code, message } }),
  };
}

export function options() {
  return { statusCode: 200, headers: CORS_HEADERS, body: "" };
}

export function notFound() {
  return err(404, "NOT_FOUND", "Route not found");
}

export function internalError() {
  return err(500, "INTERNAL_ERROR", "Unexpected server error");
}
