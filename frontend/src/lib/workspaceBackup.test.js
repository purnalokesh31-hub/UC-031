import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WORKSPACE_KEY, RECOVERY_KEY, emptyWorkspace, parseWorkspace, readWorkspace, persistRestoration } from "./workspaceBackup.js";

const field = { id: "field-1", name: "Restored test field", area: "2.5", areaUnit: "ha" };
const backup = () => ({ ...emptyWorkspace(), fields: [{ ...field }] });
function storage(raw = null, failKey = null) {
  const values = new Map(raw === null ? [] : [[WORKSPACE_KEY, raw]]);
  return { getItem: key => values.get(key) ?? null, setItem(key, value) {
    if (key === failKey) throw new Error("Storage quota exceeded");
    values.set(key, value);
  } };
}
test("accepts the browser-exported backup, including a UTF-8 BOM", () => {
  const raw = readFileSync(new URL("../../../.gsd/browser-fixtures/exported-backup.json", import.meta.url), "utf8");
  assert.equal(parseWorkspace(`\uFEFF${raw}`).fields[0].area, "3");
});
test("rejects malformed records, duplicate IDs, broken predictions and wrong versions", () => {
  for (const value of [null, [], { ...backup(), version: 2 }, { ...backup(), fields: [null] },
    { ...backup(), fields: [field, field] }, { ...backup(), fields: [{ ...field, name: {} }] },
    { ...backup(), fields: [{ ...field, area: "NaN" }] }, { ...backup(), fields: [{ ...field, latitude: 91 }] }, { ...backup(), history: [{ id: "a" }] },
    { ...backup(), draft: { crop: "Rice", values: {} } }, { ...backup(), harvests: [{ id: "h", analysis_id: "missing" }] }]) {
    assert.throws(() => parseWorkspace(JSON.stringify(value)));
  }
});
test("invalid imports leave existing storage and the recovery snapshot untouched", () => {
  const original = JSON.stringify(backup()); const disk = storage(original);
  assert.throws(() => persistRestoration(disk, '{"version":1,"fields":[null],"history":[],"harvests":[]}'));
  assert.equal(disk.getItem(WORKSPACE_KEY), original);
  assert.equal(disk.getItem(RECOVERY_KEY), null);
});
test("restores a corrupt workspace and preserves the unreadable original verbatim", () => {
  const original = '{broken json'; const disk = storage(original);
  assert.ok(readWorkspace(disk).error);
  assert.equal(readWorkspace(disk).raw, original);
  const result = persistRestoration(disk, JSON.stringify(backup()));
  assert.equal(result.data.fields[0].name, field.name);
  const reloaded = readWorkspace(disk);
  assert.equal(reloaded.error, null);
  assert.equal(reloaded.data.fields[0].id, field.id);
  assert.equal(reloaded.raw, original);
  // Subsequent normal edits can be persisted and survive another startup.
  reloaded.data.fields[0].area = "4";
  disk.setItem(WORKSPACE_KEY, JSON.stringify(reloaded.data));
  assert.equal(readWorkspace(disk).data.fields[0].area, "4");
});
test("both preservation and replacement failures retain the original active data", () => {
  for (const failedKey of [RECOVERY_KEY, WORKSPACE_KEY]) {
    const original = JSON.stringify(backup()); const disk = storage(original, failedKey);
    assert.throws(() => persistRestoration(disk, JSON.stringify(emptyWorkspace())), /quota/);
    assert.equal(disk.getItem(WORKSPACE_KEY), original);
  }
});
test("restoring an empty backup clears the draft instead of retaining old inputs", () => {
  const original = backup(); original.draft = { crop: "Rice", values: null };
  const disk = storage(JSON.stringify(original));
  persistRestoration(disk, JSON.stringify(emptyWorkspace()));
  assert.equal(readWorkspace(disk).data.draft, null);
  assert.deepEqual(readWorkspace(disk).data.fields, []);
});
test("discards malformed optional metric caches without breaking record recovery", () => {
  assert.equal(parseWorkspace(JSON.stringify({ ...backup(), metrics: { Rice: { classical: {} } } })).metrics, null);
});
test("retains compatible deployed metrics for offline use", () => {
  const metrics = JSON.parse(readFileSync(new URL("../../../backend/saved_models/releases/20260923T165440412719Z/metrics.json", import.meta.url), "utf8"));
  assert.deepEqual(parseWorkspace(JSON.stringify({ ...backup(), metrics })).metrics, metrics);
});
test("accepts a full analysis and harvest round trip", () => {
  const inputs = { crop_type: "Rice", N: 100, P: 50, K: 50, pH: 6.3, moisture: 70, temperature: 28, humidity: 80, rainfall: 275 };
  const result = { yield_qph: 50, model: "test", confidence_low: 45, confidence_high: 55 };
  const data = backup();
  data.history.push({ id: "a", crop_type: "Rice", created_at: "2026-11-25T00:00:00Z", release_id: "test", inputs,
    selected_family: "classical", recommended: result, classical: result, quantum: result });
  data.harvests.push({ id: "h", analysis_id: "a", quantity: "500", unit: "kg", area: "1", areaUnit: "ha", date: "2026-11-25", actual_q_ha: 5 });
  assert.deepEqual(parseWorkspace(JSON.stringify(data)), data);
  data.history[0].inputs.unexpected = {};
  assert.throws(() => parseWorkspace(JSON.stringify(data)), /analysis/);
});
