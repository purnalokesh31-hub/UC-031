// Collection only. This contract is deliberately separate from yield inference.
export const RICE_OPTIONS = {
  season: [["Kharif", "Kharif"], ["Rabi", "Rabi"], ["Other", "Other / uncertain season"]],
  establishment: [["Transplanted", "Transplanted"], ["Direct_seeded", "Direct seeded"], ["Other", "Other / unknown"]],
  variety: [["Hybrid", "Hybrid"], ["Improved", "Improved"], ["Traditional_Local", "Traditional / local"], ["Other", "Other"]],
  texture: [["1", "Light"], ["2", "Medium"], ["3", "Heavy"]],
  drainage: [["1", "Very lowland"], ["2", "Lowland"], ["3", "Mediumland"], ["4", "Upland"]],
  irrigation: [["1", "Available"], ["0", "Not available"]],
  areaSource: [["measured", "Measured / surveyed"], ["record", "Field record"], ["estimate", "Farmer estimate"]],
  phSource: [["lab", "Laboratory"], ["meter", "Field meter"], ["mapped", "Mapped estimate"]],
  logCompleteness: [["complete", "All mineral applications through day 60 recorded"], ["none", "Confirmed no mineral fertilizer through day 60"], ["incomplete", "Incomplete / unsure"]],
  organicUse: [["yes", "Applied"], ["none", "Confirmed none"], ["unknown", "Unknown"]],
  identityStatus: [["verified", "Checked against field records"], ["unverified", "Not independently checked"]],
  coordinateStatus: [["field_checked", "Checked at the rice plot"], ["unverified", "Not checked at the rice plot"]],
  kind: [["mineral", "Mineral fertilizer"], ["organic", "Organic material"], ["unknown", "Unknown product type"]],
  gradeSource: [["label", "Product label"], ["record", "Verified product record / assay"]],
  observationSource: [["field_visit", "Field visit"], ["farmer_interview", "Farmer interview"], ["record_review", "Record review"], ["mixed", "Mixed sources"]],
};
const strings = ["fieldId", "seasonId", "state", "district", "village", "identityStatus", "identityEvidence", "coordinateStatus",
  "transplantDate", "season", "establishment", "area", "areaUnit", "areaSource", "areaEvidence", "variety", "cultivar", "texture",
  "drainage", "irrigation", "ph", "phSource", "phDate", "phReference", "logCompleteness", "organicUse", "note", "amendsRecordId"];
const eventStrings = ["id", "product", "kind", "date", "amountKg", "nPercent", "gradeSource", "evidence", "note"];
const optionalStrings = ["studyPlotId", "observerId", "observationSource"];
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
const cleanText = (v, max = 2000) => typeof v === "string" && v.length <= max;
export const localDate = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
export function validDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
export function cutoffDate(transplantDate) {
  if (!validDate(transplantDate)) return null;
  const day = new Date(`${transplantDate}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 60);
  return day.toISOString().slice(0, 10);
}
export const optionalNumber = value => value === "" ? null : Number(value);
export const riceHectares = (area, unit) => Number(area) / (unit === "acre" ? 2.471053814671653 : 1);
export function newRiceDraft() {
  return { schemaVersion: 1, ...Object.fromEntries([...strings, ...optionalStrings].map(key => [key, ""])), areaUnit: "ha", applications: [] };
}
export function newApplication(id) {
  return Object.fromEntries(eventStrings.map(key => [key, key === "id" ? id : ""]));
}
export function assertRiceDraft(draft) {
  const fail = message => { throw new Error(`Invalid rice record: ${message}`); };
  if (!object(draft) || draft.schemaVersion !== 1 || !strings.every(key => cleanText(draft[key])) ||
      !Array.isArray(draft.applications) || draft.applications.length > 200) fail("input format");
  if (!optionalStrings.every(key => draft[key] === undefined || cleanText(draft[key]))) fail("observer / study plot reference");
  for (const key of Object.keys(RICE_OPTIONS).filter(key => !["kind", "gradeSource"].includes(key))) {
    if (draft[key] != null && draft[key] !== "" && !RICE_OPTIONS[key].some(([value]) => value === draft[key])) fail(key);
  }
  if (!["ha", "acre"].includes(draft.areaUnit)) fail("area unit");
  for (const [key, lo, hi] of [["area", 0, 1000000], ["ph", 0, 14]]) {
    const n = optionalNumber(draft[key]);
    // Drafts may contain an out-of-range edit. Reject it when saving a snapshot,
    // without making the entire persisted workspace unreadable on reload.
    if (n !== null && (!draft[key].trim() || !Number.isFinite(n))) fail(key);
  }
  for (const key of ["transplantDate", "phDate"]) if (draft[key] !== "" && !validDate(draft[key])) fail(key);
  const ids = new Set();
  for (const app of draft.applications) {
    if (!object(app) || !eventStrings.every(key => cleanText(app[key])) || !app.id.trim() || ids.has(app.id)) fail("application details / duplicate ID");
    ids.add(app.id);
    for (const key of ["kind", "gradeSource"]) if (app[key] !== "" && !RICE_OPTIONS[key].some(([v]) => v === app[key])) fail(key);
    if (app.date !== "" && !validDate(app.date)) fail("application date");
    for (const [key, hi] of [["amountKg", 1000000000], ["nPercent", 100]]) {
      const n = optionalNumber(app[key]);
      if (n !== null && (!app[key].trim() || !Number.isFinite(n))) fail(key);
    }
  }
}
export function riceInputErrors(draft, today = localDate()) {
  try { assertRiceDraft(draft); } catch (e) { return [e.message]; }
  const errors = [];
  for (const [key, lo, hi] of [["area", 0, 1000000], ["ph", 0, 14]]) {
    const n = optionalNumber(draft[key]);
    if (n !== null && (n < lo || n > hi)) errors.push(`${key === "area" ? "Rice plot area" : "pH"} must be between ${lo} and ${hi}.`);
  }
  if (!draft.fieldId || !draft.seasonId.trim()) errors.push("Choose a saved field and enter a unique crop-season reference.");
  if (!draft.state.trim() || !draft.district.trim()) errors.push("Enter the state and district of the rice plot.");
  if (!draft.season || !draft.establishment) errors.push("Choose the season and establishment method.");
  if (!draft.transplantDate || draft.transplantDate > today) errors.push("Enter the actual transplant / establishment date, on or before today.");
  if (!(optionalNumber(draft.area) > 0)) errors.push("Enter a positive area for this rice plot.");
  if (draft.phDate > today) errors.push("The pH observation date cannot be in the future.");
  if (draft.ph !== "" && (!draft.phSource || !draft.phDate || !draft.phReference.trim())) errors.push("For pH, record its source, observation or map reference date, and evidence reference.");
  if (draft.areaSource && draft.areaSource !== "estimate" && !draft.areaEvidence.trim()) errors.push("Add the plot-area measurement or record reference.");
  if (draft.identityStatus === "verified" && !draft.identityEvidence.trim()) errors.push("Add the field-identity evidence reference.");
  for (const [i, app] of draft.applications.entries()) {
    for (const [key, hi] of [["amountKg", 1000000000], ["nPercent", 100]]) {
      const n = optionalNumber(app[key]);
      if (n !== null && (n < 0 || n > hi)) errors.push(`Application ${i + 1}: ${key === "amountKg" ? "product amount" : "nitrogen grade"} must be between 0 and ${hi}.`);
    }
    if (!app.product.trim() || !app.kind) errors.push(`Application ${i + 1}: enter the product and its type, or choose unknown type.`);
    if (app.date > today) errors.push(`Application ${i + 1}: enter an actual application date, not a future plan.`);
    if (app.nPercent !== "" && (!app.gradeSource || !app.evidence.trim())) errors.push(`Application ${i + 1}: nitrogen grade needs a label / record source and evidence reference.`);
  }
  const summary = summarizeRice(draft);
  if (["complete", "none"].includes(draft.logCompleteness) && summary.cutoffDate > today) errors.push("Before day 60, keep the mineral log incomplete; future applications are not yet known.");
  if (draft.logCompleteness === "complete" && summary.unresolvedMineralApplications > 0) errors.push("The mineral log cannot be complete while product type, date, amount or nitrogen grade is unknown.");
  if (draft.logCompleteness === "none" && draft.applications.some(a => a.kind !== "organic" && (!a.date || a.date <= summary.cutoffDate))) errors.push("Confirmed no mineral fertilizer conflicts with an applied mineral or unknown product through the cutoff.");
  if (draft.organicUse === "none" && draft.applications.some(a => a.kind === "organic")) errors.push("Organic entries conflict with confirmed no organic material. Check the organic use status.");
  return errors;
}
export function summarizeRice(draft) {
  const cutoff = cutoffDate(draft.transplantDate);
  let subtotal = 0, unresolved = 0, postCutoff = 0, organic = 0;
  for (const app of draft.applications) {
    if (app.kind === "organic") { organic++; continue; }
    if (cutoff && app.date && app.date > cutoff) { postCutoff++; continue; }
    const amount = optionalNumber(app.amountKg), grade = optionalNumber(app.nPercent);
    if (!cutoff || !validDate(app.date) || app.kind !== "mineral" || amount === null || grade === null ||
        !Number.isFinite(amount) || amount < 0 || !Number.isFinite(grade) || grade < 0 || grade > 100 ||
        !app.gradeSource || !app.evidence.trim()) { unresolved++; continue; }
    subtotal += amount * grade / 100;
  }
  const area = riceHectares(draft.area, draft.areaUnit);
  const knownSubtotalKgHa = Number.isFinite(area) && area > 0 ? subtotal / area : null;
  const complete = !!cutoff && ["complete", "none"].includes(draft.logCompleteness) && unresolved === 0;
  return { cutoffDate: cutoff, knownMineralSubtotalKg: subtotal, knownSubtotalKgHa,
    documentedMineralN60KgHa: complete ? knownSubtotalKgHa : null,
    mineralLogComplete: complete, unresolvedMineralApplications: unresolved,
    postCutoffApplications: postCutoff, organicApplications: organic,
    baselineScopeMatches: draft.state.trim().toLowerCase() === "andhra pradesh" && draft.season === "Kharif" && draft.establishment === "Transplanted" };
}
export function captureTiming(record) {
  const cutoff = cutoffDate(record.inputs.transplantDate);
  return record.capturedLocalDate < cutoff ? "before_day60" : record.capturedLocalDate === cutoff ? "on_day60" : "after_day60";
}
export function riceCollectionGaps(draft) {
  const gaps = [];
  const summary = summarizeRice(draft);
  if (!summary.mineralLogComplete) gaps.push("The mineral application log is incomplete or unconfirmed.");
  for (const [key, label] of [["variety", "variety category"], ["texture", "soil texture"], ["drainage", "drainage class"], ["irrigation", "irrigation availability"]]) {
    if (!draft[key] || draft[key] === "Other") gaps.push(`Missing or unsupported ${label}.`);
  }
  if (draft.ph === "" || !draft.phSource || !draft.phReference) gaps.push("pH or its evidence is missing.");
  if (draft.phDate && summary.cutoffDate && draft.phDate > summary.cutoffDate) gaps.push("pH reference is after day 60; it is not an as-of-cutoff input.");
  if (!draft.areaSource || draft.areaSource === "estimate") gaps.push("Rice plot area has not been measured or checked against records.");
  if (draft.identityStatus !== "verified") gaps.push("Field identity needs independent verification.");
  if (!draft.studyPlotId?.trim()) gaps.push("A stable study plot reference is missing.");
  if (!draft.observerId?.trim() || !draft.observationSource) gaps.push("Observer or input observation source is missing.");
  if (draft.coordinateStatus !== "field_checked") gaps.push("Coordinates need verification at the rice plot.");
  if (!draft.organicUse || draft.organicUse === "unknown") gaps.push("Organic application status is unknown.");
  if (!summary.baselineScopeMatches) gaps.push("Outside the restricted Andhra Pradesh Kharif transplanted-rice baseline scope.");
  return gaps;
}
export function createRiceSnapshot(draft, field, id, now = new Date()) {
  const errors = riceInputErrors(draft, localDate(now));
  if (!field || field.id !== draft.fieldId) errors.push("The selected field is no longer available.");
  if (errors.length) throw new Error(errors.join(" "));
  const snapshot = { id, schemaVersion: 1, inputs: JSON.parse(JSON.stringify(draft)),
    fieldSnapshot: { id: field.id, name: field.name, location: field.location || "", latitude: field.latitude ?? "", longitude: field.longitude ?? "" },
    capturedAt: now.toISOString(), capturedLocalDate: localDate(now), timezoneOffsetMinutes: now.getTimezoneOffset(),
    clockSource: "device_unverified" };
  assertRiceSnapshot(snapshot);
  return snapshot;
}
export function assertRiceSnapshot(record) {
  if (!object(record) || record.schemaVersion !== 1 || !cleanText(record.id) || !record.id.trim() ||
      !object(record.fieldSnapshot) || !["id", "name", "location"].every(key => cleanText(record.fieldSnapshot[key])) ||
      !record.fieldSnapshot.name.trim() || record.fieldSnapshot.id !== record.inputs?.fieldId ||
      record.clockSource !== "device_unverified" || !validDate(record.capturedLocalDate) ||
      typeof record.capturedAt !== "string" || !Number.isFinite(Date.parse(record.capturedAt)) ||
      !Number.isInteger(record.timezoneOffsetMinutes) || Math.abs(record.timezoneOffsetMinutes) > 840) throw new Error("Invalid rice snapshot / capture metadata.");
  const local = new Date(Date.parse(record.capturedAt) - record.timezoneOffsetMinutes * 60000).toISOString().slice(0, 10);
  if (local !== record.capturedLocalDate) throw new Error("Invalid rice snapshot capture date.");
  for (const [key, limit] of [["latitude", 90], ["longitude", 180]]) {
    const n = record.fieldSnapshot[key];
    if (!(n === "" || n == null || ((typeof n === "number" || (typeof n === "string" && n.trim())) && Number.isFinite(Number(n)) && Math.abs(Number(n)) <= limit))) throw new Error("Invalid rice plot coordinates.");
    if (record.inputs.coordinateStatus === "field_checked" && (n === "" || n == null)) throw new Error("Add both rice plot coordinates in My fields before marking them checked.");
  }
  const errors = riceInputErrors(record.inputs, record.capturedLocalDate);
  if (errors.length) throw new Error(errors.join(" "));
}
