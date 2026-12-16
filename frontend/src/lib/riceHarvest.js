import { localDate, validDate, riceHectares } from "./riceDay60.js";

export const HARVEST_OPTIONS = {
  status: [["pending", "Harvest incomplete"], ["complete", "All harvest passes complete"], ["failure", "Confirmed crop failure · no recovered grain"], ["missing", "Follow-up missing / unavailable"]],
  areaUnit: [["ha", "Hectares"], ["acre", "Acres"]],
  areaMethod: [["measured", "Measured / surveyed"], ["record", "Verified field record"], ["estimate", "Farmer estimate"]],
  method: [["whole_plot", "Whole-plot weighed grain"], ["crop_cut", "Crop-cut sample"], ["estimate", "Farmer estimate"]],
  unit: [["kg", "Kilograms"], ["q", "Quintals"], ["t", "Tonnes"]],
  basis: [["paddy", "Unmilled paddy"], ["milled", "Milled rice"], ["other", "Other / unknown product basis"]],
  moistureBasis: [["wet", "Wet basis"], ["dry", "Dry basis"], ["unknown", "Unknown basis"]],
};
const fields = ["snapshotId", "farmId", "studyPlotId", "observerId", "status", "completionDate", "harvestedArea", "areaUnit", "areaMethod", "areaEvidence", "lossNote", "statusEvidence", "note", "amendsRecordId", "correctionReason"];
const lotFields = ["id", "reference", "date", "measurementDate", "coverage", "method", "gross", "tare", "unit", "basis", "moisture", "moistureBasis", "moistureMethod", "moistureEvidence", "scaleId", "scaleCheck", "weightEvidence", "condition", "observerId"];
const obj = v => v !== null && typeof v === "object" && !Array.isArray(v);
const text = v => typeof v === "string" && v.length <= 2000;
const number = v => v === "" ? null : Number(v);
export const newHarvestDraft = () => ({ schemaVersion: 1, ...Object.fromEntries(fields.map(k => [k, ""])), areaUnit: "ha", lots: [] });
export const newHarvestLot = id => ({ ...Object.fromEntries(lotFields.map(k => [k, ""])), id, unit: "kg" });
export function assertHarvestDraft(draft) {
  const fail = label => { throw new Error(`Invalid rice harvest: ${label}.`); };
  if (!obj(draft) || draft.schemaVersion !== 1 || !fields.every(k => text(draft[k])) || !Array.isArray(draft.lots) || draft.lots.length > 200) fail("draft format");
  for (const key of ["status", "areaUnit", "areaMethod"]) if (draft[key] && !HARVEST_OPTIONS[key].some(([v]) => v === draft[key])) fail(key);
  if (!["ha", "acre"].includes(draft.areaUnit)) fail("area unit");
  const numeric = v => v === "" || (text(v) && v.trim() && Number.isFinite(Number(v)));
  if (!numeric(draft.harvestedArea)) fail("harvested area");
  if (draft.completionDate && !validDate(draft.completionDate)) fail("completion date");
  const ids = new Set();
  for (const lot of draft.lots) {
    if (!obj(lot) || !lotFields.every(k => text(lot[k])) || !lot.id.trim() || ids.has(lot.id)) fail("lot format or duplicate lot ID");
    ids.add(lot.id);
    for (const k of ["date", "measurementDate"]) if (lot[k] && !validDate(lot[k])) fail("lot date");
    for (const k of ["gross", "tare", "moisture"]) if (!numeric(lot[k])) fail("lot number");
    for (const k of ["method", "unit", "basis", "moistureBasis"]) if (lot[k] && !HARVEST_OPTIONS[k].some(([v]) => v === lot[k])) fail(k);
  }
}
export function harvestErrors(draft, snapshot, today = localDate()) {
  try { assertHarvestDraft(draft); } catch (e) { return [e.message]; }
  const errors = [];
  if (!snapshot || snapshot.id !== draft.snapshotId) return ["Choose an existing day-60 snapshot to link this harvest."];
  if (!draft.status || !draft.observerId.trim()) errors.push("Choose the harvest status and enter the assessor reference.");
  const start = snapshot.inputs.transplantDate;
  if (snapshot.inputs.studyPlotId?.trim() && draft.studyPlotId.trim() !== snapshot.inputs.studyPlotId.trim()) errors.push("Study plot reference must match the linked input snapshot. Resolve identity corrections before using a different plot reference.");
  if (draft.completionDate && (draft.completionDate < start || draft.completionDate > today)) errors.push("Status / completion date must be between establishment and today.");
  const area = number(draft.harvestedArea);
  if (area !== null && (area < 0 || area > 1000000 || riceHectares(area, draft.areaUnit) > riceHectares(snapshot.inputs.area, snapshot.inputs.areaUnit) + 1e-8)) errors.push("Harvested footprint cannot be negative or exceed the snapshot's planted rice area. Explain and correct the source record if needed.");
  if (["complete", "failure"].includes(draft.status) && (!draft.completionDate || area === null || !draft.areaMethod || !draft.areaEvidence.trim())) errors.push("Completed harvests / failures need a date, harvested footprint, area method and evidence.");
  if (draft.status === "complete" && (draft.lots.length === 0 || !(area > 0))) errors.push("A completed harvest needs at least one lot and a positive harvested footprint.");
  if (draft.status === "failure" && (draft.lots.length || area !== 0 || !draft.statusEvidence.trim() || !draft.lossNote.trim())) errors.push("A no-grain crop failure needs no lots, zero harvested footprint, a loss reason and verification evidence. Use complete for recovered grain.");
  if (draft.status === "missing" && (!draft.lossNote.trim() || draft.lots.length)) errors.push("Missing follow-up needs a reason and no harvest lots; retain partial known lots as incomplete.");
  const references = new Set();
  for (const [i, lot] of draft.lots.entries()) {
    if (!lot.reference.trim() || references.has(lot.reference.trim().toLowerCase())) errors.push(`Lot ${i + 1}: enter a distinct lot / weighing reference to avoid double counting.`);
    references.add(lot.reference.trim().toLowerCase());
    for (const k of ["date", "measurementDate"]) if (lot[k] && (lot[k] < start || lot[k] > today)) errors.push(`Lot ${i + 1}: dates must be between establishment and today.`);
    if (lot.date && lot.measurementDate && lot.measurementDate < lot.date) errors.push(`Lot ${i + 1}: weighing cannot precede harvest.`);
    if (draft.completionDate && [lot.date, lot.measurementDate].some(d => d && d > draft.completionDate)) errors.push(`Lot ${i + 1}: status date must be on or after the harvest and measurement dates.`);
    const gross = number(lot.gross), tare = number(lot.tare), moisture = number(lot.moisture);
    if ((gross !== null && (gross <= 0 || gross > 1e9)) || (tare !== null && (tare < 0 || (gross !== null && tare >= gross)))) errors.push(`Lot ${i + 1}: gross weight must be positive and tare must be below gross weight.`);
    if (moisture !== null && (moisture < 0 || moisture >= 100)) errors.push(`Lot ${i + 1}: moisture must be at least zero and below 100%.`);
    if (moisture !== null && (!lot.moistureBasis || lot.moistureBasis === "unknown" || !lot.moistureMethod.trim() || !lot.moistureEvidence.trim())) errors.push(`Lot ${i + 1}: measured moisture needs its basis, method and evidence.`);
    if (draft.status === "complete" && (!lot.date || !lot.measurementDate || gross === null || tare === null || !lot.unit || !lot.basis || !lot.method || !lot.coverage.trim() || !lot.observerId.trim() || !lot.weightEvidence.trim())) errors.push(`Lot ${i + 1}: complete its dates, weights, unit, basis, method, plot/pass coverage, assessor and evidence.`);
    if (draft.status === "complete" && lot.method !== "estimate" && (!lot.scaleId.trim() || !lot.scaleCheck.trim())) errors.push(`Lot ${i + 1}: measured weights need the scale ID and check reference.`);
  }
  if (draft.amendsRecordId && !draft.correctionReason.trim()) errors.push("Explain the correction / follow-up; the earlier harvest record will be retained.");
  return errors;
}
export function harvestSummary(draft, snapshot) {
  let kg = 0;
  const gaps = [];
  if (!snapshot) return { observedPaddyKg: null, observedQHa: null, harvestedQHa: null, gaps: ["Day-60 snapshot missing."] };
  if (harvestErrors(draft, snapshot).length) gaps.push("Correct missing or invalid harvest measurements before calculating production.");
  if (draft.status !== "complete") gaps.push("Whole-plot harvest is not complete.");
  for (const [i, lot] of draft.lots.entries()) {
    const gross = number(lot.gross), tare = number(lot.tare);
    if (lot.method !== "whole_plot" || lot.basis !== "paddy") gaps.push(`Lot ${i + 1} is not whole-plot weighed unmilled paddy.`);
    if (gross === null || tare === null || !Number.isFinite(gross) || !Number.isFinite(tare) || gross <= tare || tare < 0 || !["kg", "q", "t"].includes(lot.unit)) gaps.push(`Lot ${i + 1} has unresolved weight.`);
    else kg += (gross - tare) * ({ kg: 1, q: 100, t: 1000 }[lot.unit]);
  }
  if (!draft.lots.length) gaps.push("No grain lots recorded.");
  const planted = riceHectares(snapshot.inputs.area, snapshot.inputs.areaUnit);
  const harvested = riceHectares(draft.harvestedArea, draft.areaUnit);
  if (!(planted > 0) || !(harvested > 0) || harvested > planted + 1e-8) gaps.push("Areas are missing or inconsistent.");
  const measured = gaps.length === 0;
  if (!draft.farmId.trim() || !draft.studyPlotId.trim()) gaps.push("Verified study farm / plot linkage is still required.");
  if (draft.areaMethod === "estimate" || !draft.areaMethod) gaps.push("Harvest footprint is not measured / record-verified.");
  if (draft.lots.some(l => l.moisture === "" || !l.moistureEvidence.trim())) gaps.push("Measured moisture is missing for one or more lots.");
  gaps.push("Moisture/cleaning standardization, independent evidence review and prospective input availability remain unverified.");
  return { observedPaddyKg: measured ? kg : null, observedQHa: measured ? kg / 100 / planted : null,
    harvestedQHa: measured ? kg / 100 / harvested : null, gaps };
}
export function harvestLinkErrors(draft, snapshots, records) {
  const snapshot = snapshots.find(r => r.id === draft.snapshotId);
  const errors = [];
  const sameSeason = r => {
    const other = snapshots.find(s => s.id === r.inputs.snapshotId);
    return other && snapshot && other.inputs.fieldId === snapshot.inputs.fieldId && other.inputs.seasonId === snapshot.inputs.seasonId;
  };
  if (records.some(sameSeason) && !draft.amendsRecordId) errors.push("This crop season already has a harvest record. Continue it to retain its history.");
  if (draft.amendsRecordId && !records.some(r => r.id === draft.amendsRecordId && r.inputs.snapshotId === draft.snapshotId)) errors.push("Correction must reference a saved harvest for this exact snapshot.");
  if (draft.amendsRecordId && records.some(r => r.inputs.amendsRecordId === draft.amendsRecordId)) errors.push("This record already has a follow-up. Continue the latest saved harvest to avoid conflicting corrections.");
  return errors;
}
export function createHarvestSnapshot(draft, snapshots, records, id, now = new Date()) {
  const errors = harvestErrors(draft, snapshots.find(r => r.id === draft.snapshotId), localDate(now));
  if (errors.length) throw new Error(errors.join(" "));
  errors.push(...harvestLinkErrors(draft, snapshots, records));
  if (errors.length) throw new Error(errors.join(" "));
  const record = { id, schemaVersion: 1, inputs: JSON.parse(JSON.stringify(draft)), capturedAt: now.toISOString(),
    capturedLocalDate: localDate(now), timezoneOffsetMinutes: now.getTimezoneOffset(), clockSource: "device_unverified" };
  assertHarvestSnapshot(record, snapshots);
  return record;
}
export function assertHarvestSnapshot(record, snapshots) {
  if (!obj(record) || record.schemaVersion !== 1 || !text(record.id) || !record.id.trim() || !text(record.capturedAt) || !Number.isFinite(Date.parse(record.capturedAt)) || !validDate(record.capturedLocalDate) ||
      !Number.isInteger(record.timezoneOffsetMinutes) || Math.abs(record.timezoneOffsetMinutes) > 840 || record.clockSource !== "device_unverified") throw new Error("Invalid rice harvest capture metadata.");
  if (new Date(Date.parse(record.capturedAt) - record.timezoneOffsetMinutes * 60000).toISOString().slice(0, 10) !== record.capturedLocalDate) throw new Error("Inconsistent harvest capture date.");
  const errors = harvestErrors(record.inputs, snapshots.find(s => s.id === record.inputs?.snapshotId), record.capturedLocalDate);
  if (errors.length) throw new Error(errors.join(" "));
}
