import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captureTiming, createRiceSnapshot, cutoffDate, newApplication, newRiceDraft, riceCollectionGaps, riceInputErrors, summarizeRice } from "./riceDay60.js";
import { emptyWorkspace, parseWorkspace, persistRestoration, readWorkspace, WORKSPACE_KEY } from "./workspaceBackup.js";

const now = () => new Date("2026-11-25T12:00:00");
const field = { id: "plot", name: "East plot", area: "2", areaUnit: "ha", latitude: "16.5", longitude: "80.5" };
const draft = () => ({ ...newRiceDraft(), fieldId: field.id, seasonId: "Kharif-2026", state: "Andhra Pradesh", district: "Guntur",
  season: "Kharif", establishment: "Transplanted", transplantDate: "2026-09-26", area: "2", logCompleteness: "incomplete" });
const app = (id, changes = {}) => ({ ...newApplication(id), product: "Recorded product", kind: "mineral", date: "2026-11-25",
  amountKg: "100", nPercent: "20", gradeSource: "label", evidence: "Label photograph L1", ...changes });
const snapshot = d => createRiceSnapshot(d, field, "snapshot-1", now());
const workspace = d => ({ ...emptyWorkspace(), fields: [field], riceDraft: d, riceDay60: [snapshot(d)] });

test("day 60 uses calendar days, including leap years and month boundaries", () => {
  assert.equal(cutoffDate("2026-09-26"), "2026-11-25");
  assert.equal(cutoffDate("2024-01-01"), "2024-03-01");
  assert.equal(cutoffDate("2026-02-30"), null);
});
test("known N includes basal and cutoff-day applications and excludes later ones", () => {
  const d = { ...draft(), logCompleteness: "complete", applications: [app("a", { date: "2026-09-20" }), app("b"), app("c", { date: "2026-11-26" })] };
  const s = summarizeRice(d);
  assert.equal(s.documentedMineralN60KgHa, 20);
  assert.equal(s.postCutoffApplications, 1);
  assert.ok(riceInputErrors(d, "2026-11-25").some(e => e.includes("future plan")));
  assert.equal(riceInputErrors(d, "2026-11-27").length, 0);
});
test("unknown amount, grade, type or date stays unknown instead of becoming zero", () => {
  for (const key of ["amountKg", "nPercent", "kind", "date", "gradeSource", "evidence"]) {
    const d = { ...draft(), applications: [app("a", { [key]: "" })] };
    assert.equal(summarizeRice(d).documentedMineralN60KgHa, null);
    assert.equal(summarizeRice(d).unresolvedMineralApplications, 1);
    d.logCompleteness = "complete";
    assert.ok(riceInputErrors(d).length);
  }
});
test("partial subtotal is distinguishable from a confirmed complete zero", () => {
  const d = { ...draft(), applications: [app("a")] };
  assert.equal(summarizeRice(d).knownSubtotalKgHa, 10);
  assert.equal(summarizeRice(d).documentedMineralN60KgHa, null);
  assert.equal(summarizeRice({ ...draft(), logCompleteness: "none" }).documentedMineralN60KgHa, 0);
  assert.equal(summarizeRice({ ...d, logCompleteness: "complete", applications: [app("a", { nPercent: "0" })] }).documentedMineralN60KgHa, 0);
  assert.ok(riceInputErrors({ ...d, logCompleteness: "none" }).some(e => e.includes("conflicts")));
});
test("acre conversion and organic exclusion do not infer organic N", () => {
  const d = { ...draft(), area: "2.471053814671653", areaUnit: "acre", logCompleteness: "complete",
    applications: [app("a"), app("b", { kind: "organic", amountKg: "1000", nPercent: "" })] };
  assert.equal(summarizeRice(d).documentedMineralN60KgHa, 20);
  assert.equal(summarizeRice(d).organicApplications, 1);
  d.organicUse = "none";
  assert.ok(riceInputErrors(d).some(e => e.includes("Organic entries conflict")));
});
test("early captures cannot claim a complete future log; late captures remain late", () => {
  const early = { ...draft(), logCompleteness: "none" };
  assert.ok(riceInputErrors(early, "2026-11-24").some(e => e.includes("Before day 60")));
  const ontime = snapshot(early);
  assert.equal(captureTiming(ontime), "on_day60");
  const late = createRiceSnapshot(early, field, "late", new Date("2026-11-26T12:00:00"));
  assert.equal(captureTiming(late), "after_day60");
  assert.equal(late.clockSource, "device_unverified");
});
test("snapshots deep-copy drafts; later corrections do not mutate captured inputs", () => {
  const d = { ...draft(), applications: [app("a")] }; const record = snapshot(d);
  d.applications[0].amountKg = "999";
  assert.equal(record.inputs.applications[0].amountKg, "100");
  assert.equal(record.fieldSnapshot.name, "East plot");
});
test("invalid dates, numeric bounds, evidence and duplicate applications are rejected", () => {
  for (const d of [{ ...draft(), area: "0" }, { ...draft(), area: "Infinity" }, { ...draft(), ph: "15" },
    { ...draft(), transplantDate: "2026-02-30" }, { ...draft(), applications: [app("a", { nPercent: "101" })] },
    { ...draft(), applications: [app("a", { amountKg: "-1" })] }, { ...draft(), applications: [app("a", { evidence: "" })] },
    { ...draft(), applications: [app("a"), app("a")] }]) assert.throws(() => snapshot(d));
});
test("pH after cutoff is explicitly a collection gap, not silently an as-of input", () => {
  const d = { ...draft(), ph: "6.5", phSource: "lab", phDate: "2026-11-26", phReference: "Report-1" };
  assert.ok(riceCollectionGaps(d).some(e => e.includes("after day 60")));
  assert.ok(riceInputErrors(d, "2026-11-25").some(e => e.includes("future")));
});
test("legacy workspaces gain empty rice collections; new records and drafts round-trip", () => {
  const legacy = emptyWorkspace(); delete legacy.riceDraft; delete legacy.riceDay60;
  assert.deepEqual(parseWorkspace(JSON.stringify(legacy)).riceDay60, []);
  const data = workspace(draft());
  assert.deepEqual(parseWorkspace(JSON.stringify(data)), data);
});
test("malformed backups and false capture metadata cannot replace a valid workspace", () => {
  const data = workspace(draft());
  for (const mutate of [v => { v.riceDay60 = null; }, v => { v.riceDraft.applications = [null]; },
    v => { v.riceDay60[0].capturedLocalDate = "2026-11-24"; }, v => { v.riceDay60[0].fieldSnapshot.latitude = {}; },
    v => { v.riceDay60[0].inputs.applications = [app("a", { amountKg: {} })]; },
    v => { v.riceDay60[0].inputs.amendsRecordId = "missing"; }]) {
    const invalid = structuredClone(data); mutate(invalid);
    const disk = new Map([[WORKSPACE_KEY, JSON.stringify(data)]]);
    const storage = { getItem: key => disk.get(key) ?? null, setItem: (k, v) => disk.set(k, v) };
    assert.throws(() => persistRestoration(storage, JSON.stringify(invalid)));
    assert.equal(disk.get(WORKSPACE_KEY), JSON.stringify(data));
  }
});
test("restoration retains linked snapshots and the rice draft after startup", () => {
  const data = workspace(draft());
  const next = { ...draft(), amendsRecordId: "snapshot-1", note: "Correction" };
  data.riceDay60.push(createRiceSnapshot(next, field, "snapshot-2", now()));
  data.riceDraft = next;
  const disk = new Map();
  const storage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v) };
  persistRestoration(storage, JSON.stringify(data));
  assert.deepEqual(readWorkspace(storage).data, data);
});
test("real browser export retains original and corrected N inputs", () => {
  const raw = readFileSync(new URL("../../../.gsd/browser-fixtures/rice-day60-workspace.json", import.meta.url), "utf8");
  const data = parseWorkspace(raw);
  assert.deepEqual(data.riceDay60.map(r => summarizeRice(r.inputs).documentedMineralN60KgHa), [10, 20]);
  assert.equal(data.riceDraft.applications[0].amountKg, "200");
  assert.equal(data.riceDay60[1].inputs.amendsRecordId, data.riceDay60[0].id);
});
test("checked coordinates require both coordinates; zero is a valid coordinate", () => {
  const d = { ...draft(), coordinateStatus: "field_checked" };
  assert.throws(() => createRiceSnapshot(d, { ...field, latitude: "" }, "missing", now()));
  assert.equal(createRiceSnapshot(d, { ...field, latitude: 0, longitude: 0 }, "zero", now()).fieldSnapshot.latitude, 0);
});
test("an invalid in-progress numeric edit survives reload without allowing an invalid snapshot", () => {
  for (const d of [{ ...draft(), ph: "15" }, { ...draft(), area: "-2" },
    { ...draft(), applications: [app("a", { nPercent: "101" })] }]) {
    const data = { ...emptyWorkspace(), riceDraft: d };
    assert.deepEqual(parseWorkspace(JSON.stringify(data)).riceDraft, d);
    assert.throws(() => snapshot(d));
  }
});
