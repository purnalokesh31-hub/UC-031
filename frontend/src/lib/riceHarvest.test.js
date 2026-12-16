import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHarvestSnapshot, harvestErrors, harvestSummary, newHarvestDraft, newHarvestLot } from "./riceHarvest.js";
import { emptyWorkspace, parseWorkspace, persistRestoration, readWorkspace, WORKSPACE_KEY } from "./workspaceBackup.js";

const fixture = () => parseWorkspace(readFileSync(new URL("../../../.gsd/browser-fixtures/rice-day60-workspace.json", import.meta.url), "utf8"));
const snapshot = () => fixture().riceDay60[0];
const now = () => new Date("2026-12-16T12:00:00");
const lot = (id = "lot1", changes = {}) => ({ ...newHarvestLot(id), reference: id, date: "2026-12-10", measurementDate: "2026-12-11", coverage: "Full plot pass 1",
  method: "whole_plot", gross: "1100", tare: "100", unit: "kg", basis: "paddy", moisture: "18", moistureBasis: "wet", moistureMethod: "Meter M1",
  moistureEvidence: "Sample M1", scaleId: "S1", scaleCheck: "Checked 10 December", weightEvidence: "Weigh slip W1", observerId: "A1", ...changes });
const draft = changes => ({ ...newHarvestDraft(), snapshotId: snapshot().id, farmId: "F1", studyPlotId: "P1", observerId: "A1", status: "complete", completionDate: "2026-12-11",
  harvestedArea: "1.5", areaMethod: "measured", areaEvidence: "Survey A1", lots: [lot()], ...changes });
const save = (d, records = [], id = "h1") => createHarvestSnapshot(d, fixture().riceDay60, records, id, now());

test("net mass aggregates lots and units once and keeps denominators separate", () => {
  const d = draft({ lots: [lot(), lot("lot2", { gross: "12", tare: "2", unit: "q" }), lot("lot3", { gross: "1.1", tare: "0.1", unit: "t" })] });
  assert.equal(harvestErrors(d, snapshot(), "2026-12-16").length, 0);
  const s = harvestSummary(d, snapshot());
  assert.equal(s.observedPaddyKg, 3000);
  assert.equal(s.observedQHa, 15); // planted 2 ha, not 3 lots * area
  assert.equal(s.harvestedQHa, 20); // actual harvested footprint 1.5 ha
});
test("acres convert to hectares without rounding intermediate quantities", () => {
  const d = draft({ harvestedArea: "2.471053814671653", areaUnit: "acre" });
  assert.equal(harvestSummary(d, snapshot()).harvestedQHa, 10);
});
test("pending, missing, failure, estimates, crop cuts and milled grain do not generate a measured paddy label", () => {
  for (const d of [draft({ status: "pending" }), draft({ status: "missing", lots: [], lossNote: "No visit" }),
    draft({ status: "failure", lots: [], harvestedArea: "0", lossNote: "Flood", statusEvidence: "Inspection F1" }),
    draft({ lots: [lot("l", { method: "estimate" })] }), draft({ lots: [lot("l", { method: "crop_cut" })] }),
    draft({ lots: [lot("l", { basis: "milled" })] }), draft({ lots: [lot("l", { tare: "" })] })]) {
    assert.equal(harvestSummary(d, snapshot()).observedQHa, null);
  }
  assert.doesNotThrow(() => save(draft({ status: "failure", lots: [], harvestedArea: "0", lossNote: "Flood", statusEvidence: "Inspection F1" })));
  assert.doesNotThrow(() => save(draft({ status: "missing", lots: [], lossNote: "Lost contact", harvestedArea: "" })));
});
test("moisture stays observed; missing moisture is an explicit standardization gap", () => {
  const d = draft({ lots: [lot("l", { moisture: "" })] });
  assert.equal(harvestSummary(d, snapshot()).observedQHa, 5);
  assert.ok(harvestSummary(d, snapshot()).gaps.some(g => g.includes("moisture is missing")));
  assert.ok(harvestSummary(d, snapshot()).gaps.some(g => g.includes("standardization")));
  assert.doesNotThrow(() => save(d));
});
test("impossible dates, weights, area, duplicate lot references and unverified measured weights are rejected", () => {
  const cases = [draft({ harvestedArea: "3" }), draft({ harvestedArea: "-1" }), draft({ lots: [] }),
    draft({ lots: [lot("l", { gross: "20", tare: "21" })] }), draft({ lots: [lot("l", { gross: "0" })] }),
    draft({ lots: [lot("l", { scaleCheck: "" })] }), draft({ lots: [lot("l", { moisture: "100" })] }),
    draft({ lots: [lot("l", { moistureEvidence: "" })] }), draft({ lots: [lot("l", { date: "2026-12-17" })] }),
    draft({ lots: [lot("l", { measurementDate: "2026-12-09" })] }), draft({ completionDate: "2026-12-09" }),
    draft({ lots: [lot(), lot("l2", { reference: "LOT1" })] }),
    draft({ status: "failure", lots: [], harvestedArea: "0", lossNote: "", statusEvidence: "" }),
    draft({ status: "missing", lots: [lot()], lossNote: "missing" })];
  for (const d of cases) assert.throws(() => save(d));
});
test("exact snapshot linkage and crop-season uniqueness are enforced; corrections retain originals", () => {
  const first = save(draft());
  const d = draft({ amendsRecordId: first.id, correctionReason: "Added second pass", lots: [lot(), lot("lot2")] });
  const second = save(d, [first], "h2");
  d.lots[0].gross = "9999";
  assert.equal(second.inputs.lots[0].gross, "1100");
  assert.equal(first.inputs.lots.length, 1);
  assert.throws(() => save(draft(), [first], "duplicate"));
  assert.throws(() => save(draft({ snapshotId: fixture().riceDay60[1].id }), [first], "other-snapshot-same-season"));
  assert.throws(() => save(draft({ snapshotId: "missing" })));
  assert.throws(() => save(draft({ amendsRecordId: "missing", correctionReason: "Correction" })));
  assert.throws(() => save(draft({ amendsRecordId: first.id }), [first]));
  assert.throws(() => save(draft({ amendsRecordId: first.id, correctionReason: "Competing correction" }), [first, second], "h3"));
});
test("study plot identity cannot silently differ from the linked snapshot", () => {
  const snapshots = fixture().riceDay60;
  snapshots[0].inputs.studyPlotId = "registered-plot";
  assert.throws(() => createHarvestSnapshot(draft(), snapshots, [], "h1", now()));
  assert.doesNotThrow(() => createHarvestSnapshot(draft({ studyPlotId: "registered-plot" }), snapshots, [], "h1", now()));
});
test("backup restoration preserves harvest chain and draft; legacy backups default safely", () => {
  const data = fixture();
  assert.deepEqual(data.riceHarvests, []);
  const first = save(draft());
  data.riceHarvests = [first, save(draft({ amendsRecordId: first.id, correctionReason: "Follow-up" }), [first], "h2")];
  data.riceHarvestDraft = draft({ amendsRecordId: "h2", correctionReason: "", lots: [lot("l", { gross: "-1" })] });
  const disk = new Map(); const storage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v) };
  persistRestoration(storage, JSON.stringify(data));
  assert.deepEqual(readWorkspace(storage).data, data);
  assert.throws(() => save(data.riceHarvestDraft, data.riceHarvests));
});
test("malformed or orphaned harvest backups cannot replace existing data", () => {
  const data = { ...fixture(), riceHarvests: [save(draft())] };
  for (const mutate of [d => { d.riceHarvests = null; }, d => { d.riceHarvests[0].inputs.snapshotId = "orphan"; },
    d => { d.riceHarvests[0].inputs.lots[0].tare = {}; }, d => { d.riceHarvests[0].inputs.amendsRecordId = "missing"; },
    d => { d.riceHarvests[0].capturedLocalDate = "2026-12-15"; }, d => { d.riceHarvests.push(d.riceHarvests[0]); }]) {
    const corrupted = structuredClone(data); mutate(corrupted);
    const disk = new Map([[WORKSPACE_KEY, JSON.stringify(data)]]);
    const storage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v) };
    assert.throws(() => persistRestoration(storage, JSON.stringify(corrupted)));
    assert.equal(disk.get(WORKSPACE_KEY), JSON.stringify(data));
  }
});
