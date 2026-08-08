# GMY Exercise API — Frontend Contract

## Base URL

```
https://<api-id>.execute-api.<region>.amazonaws.com/prod
```

The team that deploys the stack will provide the exact base URL (also available in the CloudFormation output `ExercisesEndpoint`).

---

## Endpoints

### GET /health

Health check.

**Response 200**

```json
{
  "status": "ok",
  "service": "gmy-exercises-api",
  "exerciseCount": 1324
}
```

---

### GET /exercises

Paginated list of exercises with optional filters.

**Query parameters** (all optional)

| Param             | Type   | Default | Notes                                             |
|-------------------|--------|---------|---------------------------------------------------|
| `q`               | string | —       | Free-text search on name, target, muscle_group, secondary_muscles |
| `category`        | string | —       | Exact match, case-insensitive                     |
| `body_part`       | string | —       | Exact match, case-insensitive                     |
| `equipment`       | string | —       | Exact match, case-insensitive                     |
| `target`          | string | —       | Exact match, case-insensitive                     |
| `muscle_group`    | string | —       | Exact match, case-insensitive                     |
| `secondary_muscle`| string | —       | Exact match on any item in secondary_muscles array |
| `lang`            | string | `es`    | One of: en, es, it, tr, ru, zh, hi, pl, ko, fr   |
| `page`            | number | `1`     | Must be ≥ 1                                       |
| `limit`           | number | `20`    | Between 1 and 50                                  |

**Response 200**

```json
{
  "data": [
    {
      "id": "0001",
      "name": "3/4 sit-up",
      "category": "waist",
      "body_part": "waist",
      "equipment": "body weight",
      "target": "abs",
      "muscle_group": "abdominals",
      "secondary_muscles": ["hip flexors"],
      "image": "images/0001-2gPfomN.jpg",
      "gif_url": "videos/0001-2gPfomN.gif",
      "attribution": "..."
    }
  ],
  "meta": {
    "total": 145,
    "page": 1,
    "limit": 20,
    "totalPages": 8
  }
}
```

> `image` and `gif_url` are metadata paths only — public CDN URLs will be provided in a future release.

**Response 400** — invalid parameters

```json
{
  "error": {
    "code": "INVALID_PARAM",
    "message": "limit must be between 1 and 50"
  }
}
```

---

### GET /exercises/{id}

Full detail for a single exercise.

**Path parameter**

| Param | Notes                         |
|-------|-------------------------------|
| `id`  | Zero-padded 4-digit string, e.g. `0001` |

**Query parameter**

| Param  | Default | Notes                                           |
|--------|---------|-------------------------------------------------|
| `lang` | `es`    | One of: en, es, it, tr, ru, zh, hi, pl, ko, fr |

**Response 200**

```json
{
  "data": {
    "id": "0001",
    "name": "3/4 sit-up",
    "category": "waist",
    "body_part": "waist",
    "equipment": "body weight",
    "target": "abs",
    "muscle_group": "abdominals",
    "secondary_muscles": ["hip flexors"],
    "instructions": "Túmbate sobre tu espalda con las rodillas flexionadas...",
    "instruction_steps": [
      "Túmbate sobre tu espalda con las rodillas flexionadas...",
      "Coloca las manos detrás de la cabeza..."
    ],
    "image": "images/0001-2gPfomN.jpg",
    "gif_url": "videos/0001-2gPfomN.gif",
    "attribution": "..."
  }
}
```

**Response 404**

```json
{
  "error": {
    "code": "EXERCISE_NOT_FOUND",
    "message": "Exercise not found"
  }
}
```

**Response 400** — unsupported language

```json
{
  "error": {
    "code": "INVALID_LANGUAGE",
    "message": "Unsupported language"
  }
}
```

---

### GET /catalogs

Dynamic catalogue values derived from the full dataset.

**Response 200**

```json
{
  "data": {
    "body_parts": ["back", "cardio", "chest", "lower arms", "lower legs", "neck", "shoulders", "upper arms", "upper legs", "waist"],
    "categories": ["back", "cardio", "chest", "lower arms", "lower legs", "neck", "shoulders", "upper arms", "upper legs", "waist"],
    "equipment": ["assisted", "band", "barbell", "body weight", "bosu ball", "cable", "dumbbell", "..."],
    "targets": ["abductors", "abs", "adductors", "biceps", "calves", "..."],
    "muscle_groups": ["abdominals", "biceps", "calves", "chest", "deltoids", "..."],
    "secondary_muscles": ["abductors", "abs", "adductors", "biceps", "calves", "..."]
  }
}
```

---

## CORS

All endpoints respond with:

```
Access-Control-Allow-Origin: *
Access-Control-Allow-Headers: Content-Type
Access-Control-Allow-Methods: GET,OPTIONS,POST
```

OPTIONS preflight is handled on every resource.

---

## Error shape

All errors use a consistent envelope:

```json
{
  "error": {
    "code": "STRING_CODE",
    "message": "Human-readable description"
  }
}
```

| HTTP | code                   | When                          |
|------|------------------------|-------------------------------|
| 400  | `INVALID_PARAM`        | Invalid page/limit            |
| 400  | `INVALID_LANGUAGE`     | Unsupported lang value        |
| 404  | `EXERCISE_NOT_FOUND`   | No exercise with that id      |
| 404  | `NOT_FOUND`            | Unknown route                 |
| 500  | `INTERNAL_ERROR`       | Unexpected server error       |

---

## Examples — curl

```bash
# Health check
curl "$API_URL/health"

# List exercises (chest, dumbbell, page 1)
curl "$API_URL/exercises?body_part=chest&equipment=dumbbell&page=1&limit=20"

# Free-text search for biceps exercises
curl "$API_URL/exercises?q=biceps&limit=10"

# Exercise detail in English
curl "$API_URL/exercises/0001?lang=en"

# All catalogue values
curl "$API_URL/catalogs"
```

---

## Examples — JavaScript fetch

```js
const API_URL = "https://<api-id>.execute-api.<region>.amazonaws.com/prod";

// List — chest + dumbbell
const res = await fetch(`${API_URL}/exercises?body_part=chest&equipment=dumbbell&page=1&limit=20`);
const { data, meta } = await res.json();

// Detail
const detail = await fetch(`${API_URL}/exercises/0001?lang=es`).then(r => r.json());

// Catalogues (for populating filter dropdowns)
const catalogs = await fetch(`${API_URL}/catalogs`).then(r => r.json());
```
