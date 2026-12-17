import test from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "./workspaceBackup.js";
import { newRiceDraft, newApplication } from "./riceDay60.js";
import { newHarvestDraft, newHarvestLot } from "./riceHarvest.js";
import { daysBetween, fieldTimeline, farmFields, latestLeaves, riceRecordChecks, harvestRecordChecks, todayOverview } from "./farmInsights.js";

const field = { id: "f1", name: "East rice field", area: "2", areaUnit: "ha", updated_at: "2026-11-20T09:00:00Z" };
const app = (id = "a1", changes = {}) => ({ ...newApplication(id), product: "Test product", kind: "mineral", date: "2026-11-01", amountKg: "100", nPercent: "20", gradeSource: "label", evidence: "L1", ...changes });
const input = changes => ({ ...newRiceDraft(), fieldId: "f1", seasonId: "Kharif 2026", state: "Andhra Pradesh", district: "Guntur", season: "Kharif", establishment: "Transplanted", transplantDate: "2026-09-26", area: "2", applications: [app()], logCompleteness: "incomplete", ...changes });
const record = (id = "r1", changes = {}, capturedLocalDate = "2026-11-20") => ({ id, inputs: input(changes), fieldSnapshot: { name: field.name }, capturedLocalDate, capturedAt: `${capturedLocalDate}T09:00:00Z` });
const store = (records = [record()], extra = {}) => ({ ...emptyWorkspace(), fields: [field], riceDay60: records, ...extra });
const harvest = (id = "h1", status = "pending", changes = {}) => ({ id, inputs: { ...newHarvestDraft(), snapshotId: "r1", status, ...changes }, capturedLocalDate: "2026-12-10", capturedAt: "2026-12-10T10:00:00Z" });

test("calendar differences handle leap years without timezone/daylight-saving arithmetic", () => {
  assert.equal(daysBetween("2024-02-28", "2024-03-01"), 2);
  assert.equal(daysBetween("2026-11-25", "2026-11-24"), -1);
  assert.equal(daysBetween("", "2026-12-17"), null);
});
test("empty workspace offers no fabricated tasks, crops or events", () => {
  assert.deepEqual(todayOverview(emptyWorkspace(), "2026-11-25").tasks, []);
  assert.deepEqual(fieldTimeline(emptyWorkspace(), "none"), []);
});
test("unsaved crop dates cannot masquerade as a saved checkpoint", () => {
  const s = store([], { riceDraft: input({ transplantDate: "2026-09-26" }) });
  const result = todayOverview(s, "2026-11-25");
  assert.equal(result.fields[0].draft, true);
  assert.ok(result.tasks.some(t => t.title === "Continue your rice record"));
  assert.ok(!result.tasks.some(t => t.id.endsWith("checkpoint")));
});
test("day-60 task changes from upcoming to today to honest late follow-up", () => {
  assert.ok(!todayOverview(store(), "2026-11-17").tasks.some(t => t.id.endsWith("checkpoint")));
  assert.ok(todayOverview(store(), "2026-11-24").tasks.find(t => t.id.endsWith("checkpoint")).title.includes("1 day"));
  const today = todayOverview(store(), "2026-11-25").tasks.find(t => t.id.endsWith("checkpoint"));
  assert.equal(today.priority, 0);
  assert.ok(today.title.includes("today"));
  const late = todayOverview(store(), "2026-11-26").tasks.find(t => t.id.endsWith("checkpoint"));
  assert.ok(late.reason.includes("actual capture date"));
});
test("capturing at/after cutoff clears the capture task without relabelling late records", () => {
  for (const day of ["2026-11-25", "2026-11-26"]) {
    const s = store([record("r1", {}, day)]);
    assert.ok(!todayOverview(s, "2026-11-27").tasks.some(t => t.id.endsWith("checkpoint")));
  }
  assert.ok(fieldTimeline(store([record("r1", {}, "2026-11-26")]), "f1").some(e => e.detail.includes("Captured after day 60")));
});
test("latest saved crop season drives tasks; old seasons remain in timeline", () => {
  const s = store([record("old", { seasonId: "2025", transplantDate: "2025-07-01" }), record("new", {}, "2026-11-20")]);
  assert.equal(todayOverview(s, "2026-11-25").fields[0].season.record.id, "new");
  assert.ok(fieldTimeline(s, "f1").some(e => e.detail === "2025"));
});
test("archived fields keep history but do not create daily tasks", () => {
  const s = store([record()], { fields: [{ ...field, archived: true }] });
  assert.equal(todayOverview(s, "2026-11-25").fields.length, 0);
  assert.ok(fieldTimeline(s, "f1").length > 0);
});
test("pending harvest links to its exact record; closed follow-ups suppress capture nags", () => {
  const pending = todayOverview(store([record()], { riceHarvests: [harvest()] }), "2026-12-17");
  assert.deepEqual(pending.tasks.find(t => t.id.endsWith("harvest")).action, { kind: "harvest", recordId: "h1", fieldId: "f1" });
  for (const status of ["complete", "failure", "missing"]) {
    assert.equal(todayOverview(store([record()], { riceHarvests: [harvest("h1", status)] }), "2026-12-17").tasks.length, 0);
  }
});
test("corrections do not duplicate applications or weighing lots, but retain capture history", () => {
  const r1 = record();
  const r2 = record("r2", { amendsRecordId: "r1", applications: [app("a1", { amountKg: "200" })] }, "2026-11-25");
  const lot = { ...newHarvestLot("l1"), reference: "Pass 1", date: "2026-12-09", measurementDate: "2026-12-10", gross: "1100", tare: "100", basis: "paddy", method: "whole_plot" };
  const h1 = harvest("h1", "pending", { lots: [lot] });
  const h2 = harvest("h2", "complete", { amendsRecordId: "h1", lots: [{ ...lot, gross: "2100" }] });
  h2.capturedAt = "2026-12-11T10:00:00Z"; h2.capturedLocalDate = "2026-12-11";
  const timeline = fieldTimeline(store([r1, r2], { riceHarvests: [h1, h2] }), "f1");
  const apps = timeline.filter(e => e.kind === "application");
  assert.equal(apps.length, 1); assert.ok(apps[0].detail.includes("200 kg"));
  const weights = timeline.filter(e => e.kind === "measurement");
  assert.equal(weights.length, 1); assert.ok(weights[0].detail.includes("2100"));
  assert.equal(timeline.filter(e => e.kind === "record").length, 4);
  assert.deepEqual(latestLeaves([r1, r2]).map(r => r.id), ["r2"]);
});
test("undated applications stay undated; future transplant checkpoints are not invented as performed events", () => {
  const timeline = fieldTimeline(store([record("r1", { applications: [app("a1", { date: "" })] })]), "f1");
  assert.equal(timeline.find(e => e.kind === "application").date, null);
});
test("timeline never leaks another field's analysis or harvest", () => {
  const s = store([record()], { history: [{ id: "a1", created_at: "2026-11-25T00:00:00Z", crop_type: "Rice", context: { fieldId: "different" } }], harvests: [{ id: "x", analysis_id: "a1", date: "2026-12-10" }] });
  assert.ok(!fieldTimeline(s, "f1").some(e => e.kind === "analysis" || e.kind === "feedback"));
});
test("self-contained imported records retain a discoverable field", () => {
  const s = store([record()], { fields: [] });
  assert.equal(farmFields(s)[0].name, field.name);
  assert.equal(todayOverview(s, "2026-11-25").fields.length, 1);
});
test("smart rice checks explain missing values, fractions, duplicates and mixed area units without changing data", () => {
  const d = input({ area: "6", areaUnit: "acre", applications: [app("a1", { nPercent: "0.46" }), app("a2", { nPercent: "0.46" }), app("a3", { amountKg: "", date: "" })] });
  const before = JSON.stringify(d);
  const checks = riceRecordChecks(d, field, "2026-11-25");
  assert.ok(checks.some(c => c.id === "area"));
  assert.ok(checks.some(c => c.id === "duplicate-a2"));
  assert.ok(checks.some(c => c.message.includes("decimal fraction")));
  assert.ok(checks.some(c => c.id === "amount-a3" && c.label.includes("application 3")));
  assert.equal(JSON.stringify(d), before);
  assert.ok(!riceRecordChecks(input({ area: "2.471053814671653", areaUnit: "acre" }), field).some(c => c.id === "area"));
});
test("harvest checks preserve unknown tare/moisture and point to exact lots", () => {
  const d = { ...newHarvestDraft(), snapshotId: "r1", status: "pending", observerId: "A1", lots: [{ ...newHarvestLot("l1"), reference: "L1", method: "estimate" }] };
  const checks = harvestRecordChecks(d, record(), "2026-12-17");
  assert.ok(checks.some(c => c.id === "tare-l1" && c.label.endsWith("lot 1")));
  assert.ok(checks.some(c => c.id === "moisture-l1"));
  assert.ok(checks.some(c => c.message.includes("not be treated as")));
  assert.equal(d.lots[0].tare, "");
});
