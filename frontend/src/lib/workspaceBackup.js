import { validActivity } from "./farmActivity.js";
import { assertRiceDraft, assertRiceSnapshot } from "./riceDay60.js";
import { assertHarvestDraft, assertHarvestSnapshot, harvestLinkErrors } from "./riceHarvest.js";
// Shared by startup, cross-tab updates and backup import. Never trust JSON shape.
export const WORKSPACE_KEY = "cropguard.workspace.v1";
export const RECOVERY_KEY = `${WORKSPACE_KEY}.before-restore`;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const emptyWorkspace = () => ({ version: 1, activities: [], fields: [], history: [], harvests: [], draft: null, metrics: null, riceDay60: [], riceDraft: null, riceHarvests: [], riceHarvestDraft: null });
const crops = ["Rice", "Wheat", "Maize", "Cotton", "Sugarcane", "Groundnut"];
const features = ["N", "P", "K", "pH", "moisture", "temperature", "humidity", "rainfall"];
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const text = value => typeof value === "string";
const finite = value => typeof value === "number" && Number.isFinite(value);
const numeric = value => (finite(value) || (text(value) && value.trim() !== "" && Number.isFinite(Number(value))));
function requireValue(condition, label) {
  if (!condition) throw new Error(`Invalid backup: ${label}. No records were replaced.`);
}
function strings(value, keys) {
  return keys.every(key => value[key] == null || text(value[key]));
}
function coordinate(value, limit) {
  return value == null || value === "" || (numeric(value) && Math.abs(Number(value)) <= limit);
}
function weather(value) {
  if (value == null) return;
  requireValue(object(value) && ["mean_temperature_c", "rainfall_total_mm", "mean_humidity_pct", "days"].every(key => finite(value[key])) &&
    strings(value, ["source", "start", "end", "retrieved_at", "documentation_url"]), "weather record");
}
function sources(value) {
  if (value == null) return;
  requireValue(object(value) && Object.values(value).every(item => object(item) && strings(item, ["type", "date"])), "measurement sources");
}
function context(value) {
  if (value == null) return;
  requireValue(object(value) && strings(value, ["fieldId", "fieldName", "location", "start", "end", "areaUnit"]), "field context");
  weather(value.weather); sources(value.sources);
}
function scenario(value) {
  if (value == null) return;
  requireValue(object(value) && crops.includes(value.crop), "draft crop");
  requireValue(value.values == null || (object(value.values) && features.every(key => value.values[key] === "" || numeric(value.values[key]))), "draft measurements");
  sources(value.sources); context(value.context);
}
function prediction(value) {
  requireValue(object(value) && finite(value.yield_qph) && strings(value, ["model"]) &&
    ["confidence_low", "confidence_high"].every(key => value[key] == null || finite(value[key])), "prediction result");
}
function uniqueRecords(rows, label) {
  requireValue(Array.isArray(rows) && rows.every(row => object(row) && text(row.id) && row.id.trim().length > 0), `${label} records and IDs`);
  requireValue(new Set(rows.map(row => row.id)).size === rows.length, `duplicate ${label} IDs`);
}
// Cached evaluation is optional. Discard an incompatible snapshot instead of
// allowing stale/malformed metadata to break offline rendering.
function safeMetrics(value) {
  if (!object(value)) return null;
  const valid = crops.every(crop => {
    const row = value[crop];
    return object(row) && row.crop_type === crop && strings(row, ["scope"]) && ["classical", "quantum"].includes(row.selected_family) &&
      object(row.bounds) && features.every(key => Array.isArray(row.bounds[key]) && row.bounds[key].length === 2 && row.bounds[key].every(finite) && row.bounds[key][0] <= row.bounds[key][1]) &&
      ["classical", "quantum"].every(family => object(row[family]) && text(row[family].name) &&
        ["test_r2", "test_mae", "test_rmse", "test_samples", "test_interval_coverage", "cv_rmse"].every(key => finite(row[family][key])));
  });
  return valid ? value : null;
}
export function parseWorkspace(raw) {
  requireValue(text(raw) && new TextEncoder().encode(raw).length <= MAX_BACKUP_BYTES, "file size (maximum 10 MB)");
  const data = JSON.parse(raw.replace(/^\uFEFF/, ""));
  requireValue(object(data) && data.version === 1, "workspace version");
  for (const key of ["fields", "history", "harvests"]) uniqueRecords(data[key], key);
  for (const field of data.fields) {
    requireValue(text(field.name) && field.name.trim() !== "" && numeric(field.area) && Number(field.area) > 0 && Number(field.area) <= 1000000 &&
      ["ha", "acre"].includes(field.areaUnit) && strings(field, ["location", "start", "end", "updated_at"]) &&
      coordinate(field.latitude, 90) && coordinate(field.longitude, 180) &&
      (field.archived == null || typeof field.archived === "boolean"), "field details");
    weather(field.weather); scenario(field.scenario);
  }
  for (const row of data.history) {
    requireValue(crops.includes(row.crop_type) && text(row.created_at) && Number.isFinite(Date.parse(row.created_at)) && text(row.release_id) &&
      ["classical", "quantum"].includes(row.selected_family) && object(row.inputs) && features.every(key => finite(row.inputs[key])) &&
      Object.entries(row.inputs).every(([key, value]) => key === "crop_type" ? crops.includes(value) : features.includes(key) && finite(value)), "analysis details");
    prediction(row.recommended);
    for (const family of ["classical", "quantum"]) if (row[family] != null) prediction(row[family]);
    context(row.context);
  }
  const analysisIds = new Set(data.history.map(row => row.id));
  for (const row of data.harvests) {
    requireValue(analysisIds.has(row.analysis_id) && numeric(row.quantity) && Number(row.quantity) >= 0 && numeric(row.area) && Number(row.area) > 0 &&
      ["kg", "q", "t"].includes(row.unit) && ["ha", "acre"].includes(row.areaUnit) && finite(row.actual_q_ha) && row.actual_q_ha >= 0 &&
      text(row.date) && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && strings(row, ["note", "updated_at"]), "harvest details or analysis reference");
  }
  scenario(data.draft);
  // Optional additive collections keep existing v1 backups readable.
  const riceDay60 = data.riceDay60 === undefined ? [] : data.riceDay60;
  uniqueRecords(riceDay60, "day-60 rice");
  const seenRice = new Map();
  for (const record of riceDay60) {
    assertRiceSnapshot(record);
    if (record.inputs.amendsRecordId) {
      const previous = seenRice.get(record.inputs.amendsRecordId);
      requireValue(previous && previous.inputs.fieldId === record.inputs.fieldId && previous.inputs.seasonId === record.inputs.seasonId, "rice correction reference");
    }
    seenRice.set(record.id, record);
  }
  if (data.riceDraft != null) assertRiceDraft(data.riceDraft);
  const riceHarvests = data.riceHarvests === undefined ? [] : data.riceHarvests;
  uniqueRecords(riceHarvests, "measured rice harvest");
  const seenHarvests = new Map();
  for (const record of riceHarvests) {
    assertHarvestSnapshot(record, riceDay60);
    requireValue(harvestLinkErrors(record.inputs, riceDay60, [...seenHarvests.values()]).length === 0, "duplicate harvest season or conflicting correction");
    if (record.inputs.amendsRecordId) {
      const prior = seenHarvests.get(record.inputs.amendsRecordId);
      requireValue(prior && prior.inputs.snapshotId === record.inputs.snapshotId, "harvest correction reference");
    }
    seenHarvests.set(record.id, record);
  }
  if (data.riceHarvestDraft != null) assertHarvestDraft(data.riceHarvestDraft);
  const activities = data.activities === undefined ? [] : data.activities;
  uniqueRecords(activities, "farm activity");
  requireValue(activities.every(row => validActivity(row) && data.fields.some(field => field.id === row.fieldId)), "farm activity details or field");
  // Only known top-level data crosses into application state.
  return { ...emptyWorkspace(), activities, fields: data.fields, history: data.history, harvests: data.harvests,
    draft: data.draft ?? null, metrics: safeMetrics(data.metrics), riceDay60, riceDraft: data.riceDraft ?? null,
    riceHarvests, riceHarvestDraft: data.riceHarvestDraft ?? null };
}
export function readWorkspace(storage) {
  let raw = null;
  try {
    raw = storage.getItem(WORKSPACE_KEY);
    return { data: raw === null ? emptyWorkspace() : parseWorkspace(raw), error: null, raw: storage.getItem(RECOVERY_KEY) };
  } catch {
    return { data: emptyWorkspace(), raw,
      error: "Saved workspace could not be read. It has been preserved. Export the unreadable data or restore a valid backup." };
  }
}
export function persistRestoration(storage, raw) {
  const data = parseWorkspace(raw);
  const previous = storage.getItem(WORKSPACE_KEY);
  // Both writes must succeed before UI state changes. If preserving the old
  // workspace fails (including quota errors), the active data is untouched.
  if (previous !== null) storage.setItem(RECOVERY_KEY, previous);
  storage.setItem(WORKSPACE_KEY, JSON.stringify(data));
  return { data, previous };
}
