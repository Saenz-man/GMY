import { createRequire } from "module";
import { fileURLToPath } from "url";
import { join, dirname } from "path";
import { readFileSync } from "fs";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load once at cold start — 17 MB JSON, ~1 324 records.
const DATA_PATH = join(__dirname, "../data/exercises.json");
const exercises = JSON.parse(readFileSync(DATA_PATH, "utf8"));

const VALID_LANGS = new Set(["en", "es", "it", "tr", "ru", "zh", "hi", "pl", "ko", "fr"]);
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const DEFAULT_LANG = "es";

// ── catalogue (computed once) ────────────────────────────────
function buildCatalogs() {
  const body_parts = new Set();
  const categories = new Set();
  const equipment = new Set();
  const targets = new Set();
  const muscle_groups = new Set();
  const secondary_muscles = new Set();

  for (const ex of exercises) {
    if (ex.body_part) body_parts.add(ex.body_part);
    if (ex.category) categories.add(ex.category);
    if (ex.equipment) equipment.add(ex.equipment);
    if (ex.target) targets.add(ex.target);
    if (ex.muscle_group) muscle_groups.add(ex.muscle_group);
    for (const m of ex.secondary_muscles ?? []) secondary_muscles.add(m);
  }

  return {
    body_parts: [...body_parts].sort(),
    categories: [...categories].sort(),
    equipment: [...equipment].sort(),
    targets: [...targets].sort(),
    muscle_groups: [...muscle_groups].sort(),
    secondary_muscles: [...secondary_muscles].sort(),
  };
}

const CATALOGS = buildCatalogs();
const EXERCISE_COUNT = exercises.length;

// ── helpers ──────────────────────────────────────────────────
function norm(v) {
  return v?.toString().toLowerCase().trim() ?? "";
}

function summaryView(ex) {
  return {
    id: ex.id,
    name: ex.name,
    category: ex.category,
    body_part: ex.body_part,
    equipment: ex.equipment,
    target: ex.target,
    muscle_group: ex.muscle_group,
    secondary_muscles: ex.secondary_muscles ?? [],
    image: ex.image,
    gif_url: ex.gif_url,
    attribution: ex.attribution,
  };
}

function detailView(ex, lang) {
  return {
    id: ex.id,
    name: ex.name,
    category: ex.category,
    body_part: ex.body_part,
    equipment: ex.equipment,
    target: ex.target,
    muscle_group: ex.muscle_group,
    secondary_muscles: ex.secondary_muscles ?? [],
    instructions: ex.instructions?.[lang] ?? null,
    instruction_steps: ex.instruction_steps?.[lang] ?? [],
    image: ex.image,
    gif_url: ex.gif_url,
    attribution: ex.attribution,
  };
}

// ── public API ────────────────────────────────────────────────
export function getHealth() {
  return { status: "ok", service: "gmy-exercises-api", exerciseCount: EXERCISE_COUNT };
}

export function getCatalogs() {
  return CATALOGS;
}

export function searchExercises(params = {}) {
  const { q, category, body_part, equipment, target, muscle_group, secondary_muscle, lang } = params;

  let page = parseInt(params.page ?? "1", 10);
  let limit = parseInt(params.limit ?? String(DEFAULT_LIMIT), 10);

  if (!Number.isInteger(page) || page < 1) {
    return { error: { code: "INVALID_PARAM", message: "page must be a positive integer" }, status: 400 };
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return { error: { code: "INVALID_PARAM", message: `limit must be between 1 and ${MAX_LIMIT}` }, status: 400 };
  }

  const resolvedLang = lang || DEFAULT_LANG;
  if (!VALID_LANGS.has(resolvedLang)) {
    return { error: { code: "INVALID_LANGUAGE", message: "Unsupported language" }, status: 400 };
  }

  const qNorm = norm(q);
  const catNorm = norm(category);
  const bpNorm = norm(body_part);
  const eqNorm = norm(equipment);
  const tgtNorm = norm(target);
  const mgNorm = norm(muscle_group);
  const smNorm = norm(secondary_muscle);

  let filtered = exercises;

  if (qNorm) {
    filtered = filtered.filter((ex) => {
      const haystack =
        norm(ex.name) +
        " " +
        norm(ex.target) +
        " " +
        norm(ex.muscle_group) +
        " " +
        (ex.secondary_muscles ?? []).map(norm).join(" ");
      return haystack.includes(qNorm);
    });
  }
  if (catNorm) filtered = filtered.filter((ex) => norm(ex.category) === catNorm);
  if (bpNorm) filtered = filtered.filter((ex) => norm(ex.body_part) === bpNorm);
  if (eqNorm) filtered = filtered.filter((ex) => norm(ex.equipment) === eqNorm);
  if (tgtNorm) filtered = filtered.filter((ex) => norm(ex.target) === tgtNorm);
  if (mgNorm) filtered = filtered.filter((ex) => norm(ex.muscle_group) === mgNorm);
  if (smNorm) {
    filtered = filtered.filter((ex) =>
      (ex.secondary_muscles ?? []).some((m) => norm(m) === smNorm)
    );
  }

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const start = (page - 1) * limit;
  const slice = filtered.slice(start, start + limit).map(summaryView);

  return {
    data: slice,
    meta: { total, page, limit, totalPages },
    status: 200,
  };
}

export function getExerciseById(id, lang) {
  const resolvedLang = lang || DEFAULT_LANG;

  if (!VALID_LANGS.has(resolvedLang)) {
    return { error: { code: "INVALID_LANGUAGE", message: "Unsupported language" }, status: 400 };
  }

  const ex = exercises.find((e) => e.id === id);
  if (!ex) {
    return { error: { code: "EXERCISE_NOT_FOUND", message: "Exercise not found" }, status: 404 };
  }

  return { data: detailView(ex, resolvedLang), status: 200 };
}
