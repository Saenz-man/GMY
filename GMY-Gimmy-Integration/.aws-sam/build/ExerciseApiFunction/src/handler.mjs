import {
  getHealth,
  getCatalogs,
  searchExercises,
  getExerciseById,
} from "./exercise-service.mjs";
import { ok, err, options, notFound, internalError } from "./response.mjs";

export const handler = async (event) => {
  const method = event.httpMethod ?? "GET";
  const resource = event.resource ?? event.path ?? "";

  console.log(JSON.stringify({
    service: "gmy-exercises-api",
    method,
    resource,
    queryParams: event.queryStringParameters,
  }));

  if (method === "OPTIONS") return options();

  try {
    // GET /health
    if (resource === "/health" && method === "GET") {
      return ok(getHealth());
    }

    // GET /catalogs
    if (resource === "/catalogs" && method === "GET") {
      const result = getCatalogs();
      console.log(JSON.stringify({ service: "gmy-exercises-api", route: "GET /catalogs" }));
      return ok({ data: result });
    }

    // GET /exercises/{id}
    if (resource === "/exercises/{id}" && method === "GET") {
      const id = event.pathParameters?.id;
      if (!id) return err(400, "INVALID_PARAM", "Missing exercise id");

      const qs = event.queryStringParameters ?? {};
      const result = getExerciseById(id, qs.lang);

      if (result.error) return err(result.status, result.error.code, result.error.message);

      console.log(JSON.stringify({ service: "gmy-exercises-api", route: "GET /exercises/{id}", id }));
      return ok(result);
    }

    // GET /exercises
    if (resource === "/exercises" && method === "GET") {
      const qs = event.queryStringParameters ?? {};

      const filters = {
        q: qs.q,
        category: qs.category,
        body_part: qs.body_part,
        equipment: qs.equipment,
        target: qs.target,
        muscle_group: qs.muscle_group,
        secondary_muscle: qs.secondary_muscle,
        lang: qs.lang,
        page: qs.page,
        limit: qs.limit,
      };

      const result = searchExercises(filters);

      if (result.error) return err(result.status, result.error.code, result.error.message);

      console.log(JSON.stringify({
        service: "gmy-exercises-api",
        route: "GET /exercises",
        filters,
        resultCount: result.meta?.total,
      }));

      return ok({ data: result.data, meta: result.meta });
    }

    return notFound();
  } catch (e) {
    console.error(JSON.stringify({ service: "gmy-exercises-api", error: e.message }));
    return internalError();
  }
};
