import { cutoffDate, localDate, newRiceDraft, riceHectares, riceInputErrors, validDate } from "./riceDay60.js";
import { harvestErrors } from "./riceHarvest.js";

export const daysBetween = (start, end) => validDate(start) && validDate(end)
  ? Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) : null;
const known = value => value !== "" && value != null && Number.isFinite(Number(value));
const datePart = value => value && Number.isFinite(Date.parse(value)) ? localDate(new Date(value)) : "";
function changedRiceDraft(draft, record) {
  const normalize = value => Object.fromEntries(Object.keys(newRiceDraft()).filter(k => k !== "amendsRecordId").sort().map(k => [k, value[k] ?? ""]));
  return draft && JSON.stringify(normalize(draft)) !== JSON.stringify(normalize(record.inputs));
}
const latest = rows => rows.reduce((best, row) => !best || row.capturedAt >= best.capturedAt ? row : best, null);
export function latestLeaves(rows) {
  const replaced = new Set(rows.map(r => r.inputs.amendsRecordId).filter(Boolean));
  return rows.filter(r => !replaced.has(r.id));
}
export function riceSeasons(store) {
  const groups = new Map();
  for (const row of store.riceDay60 || []) {
    const key = JSON.stringify([row.inputs.fieldId, row.inputs.seasonId]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.entries()].map(([key, records]) => {
    const record = latest(latestLeaves(records));
    const ids = new Set(records.map(r => r.id));
    const harvests = (store.riceHarvests || []).filter(h => ids.has(h.inputs.snapshotId));
    return { key, fieldId: record.inputs.fieldId, seasonId: record.inputs.seasonId, record, records,
      harvest: latest(latestLeaves(harvests)), cutoff: cutoffDate(record.inputs.transplantDate) };
  });
}
export function farmFields(store) {
  const fields = [...store.fields];
  for (const record of store.riceDay60 || []) if (!fields.some(f => f.id === record.inputs.fieldId)) {
    fields.push({ id: record.inputs.fieldId, name: record.fieldSnapshot.name, imported: true });
  }
  return fields;
}
export function riceRecordChecks(draft, field, today = localDate()) {
  if (!draft.fieldId) return [];
  const checks = [];
  const add = (id, label, message, level = "review") => checks.push({ id, label, message, level });
  if (!draft.transplantDate) add("date", "Actual transplant / establishment date", "Add the actual transplant date so we can work out your day-60 date.", "fix");
  if (known(draft.area) && field && known(field.area) && riceHectares(draft.area, draft.areaUnit) > riceHectares(field.area, field.areaUnit) + 1e-8) {
    add("area", "Area of this rice plot", "The rice plot is larger than the saved field. Check the area and whether you selected acres or hectares.");
  }
  const cut = cutoffDate(draft.transplantDate);
  if (cut && draft.phDate > cut) add("ph-date", "pH observation / map reference date", "This pH measurement is after day 60. Keep it as later context; it was not available at the checkpoint.");
  const signatures = new Set();
  (draft.applications || []).forEach((app, index) => {
    const suffix = ` · application ${index + 1}`;
    const prefix = `Application ${index + 1}`;
    if (!app.date) add(`date-${app.id}`, `Application date${suffix}`, `${prefix}: the application date is missing, so its place in the crop record is unknown.`);
    if (app.kind !== "organic" && app.amountKg === "") add(`amount-${app.id}`, `Product amount (kg)${suffix}`, `${prefix}: how many kilograms of product were applied? Leave it blank if unknown; do not use zero for a missing amount.`);
    if (app.kind === "mineral" && app.nPercent === "") add(`grade-${app.id}`, `Nitrogen grade (% by mass)${suffix}`, `${prefix}: copy the nitrogen percentage from the product label or record. We will not guess it.`);
    if (known(app.nPercent) && Number(app.nPercent) > 0 && Number(app.nPercent) < 1) add(`percent-${app.id}`, `Nitrogen grade (% by mass)${suffix}`, `${prefix}: you entered ${app.nPercent}%. Check whether the label gives a percentage or a decimal fraction. Keep your entry if the label confirms it.`);
    if (known(app.amountKg) && Number(app.amountKg) >= 1000) add(`unit-${app.id}`, `Product amount (kg)${suffix}`, `${prefix}: confirm ${app.amountKg} is kilograms of product for this rice plot. Bag counts and kg per hectare are different quantities.`);
    if (cut && app.date > cut) add(`late-${app.id}`, `Application date${suffix}`, `${prefix} is after ${cut}. It will be retained but excluded from day-60 nitrogen.`, "note");
    const sig = JSON.stringify([app.product.trim().toLowerCase(), app.kind, app.date, app.amountKg, app.nPercent]);
    if (app.product.trim() && app.date && app.amountKg !== "" && signatures.has(sig)) add(`duplicate-${app.id}`, `Product name${suffix}`, `${prefix} matches an earlier product, date, quantity and grade. Check that the same application was not entered twice.`);
    signatures.add(sig);
  });
  for (const [i, message] of riceInputErrors(draft, today).entries()) add(`validation-${i}`, "", message, "fix");
  return checks;
}
export function harvestRecordChecks(draft, snapshot, today = localDate()) {
  if (!draft.snapshotId) return [];
  const checks = harvestErrors(draft, snapshot, today).map((message, i) => ({ id: `validation-${i}`, label: "", message, level: "fix" }));
  const add = (id, label, message) => checks.push({ id, label, message, level: "review" });
  (draft.lots || []).forEach((lot, i) => {
    const suffix = ` · lot ${i + 1}`;
    if (lot.tare === "") add(`tare-${lot.id}`, `Tare / container weight${suffix}`, `Lot ${i + 1}: record container weight, or enter zero only if the scale already showed net grain weight.`);
    if (lot.moisture === "") add(`moisture-${lot.id}`, `Measured grain moisture (%)${suffix}`, `Lot ${i + 1}: moisture is unmeasured. Keep it unknown; the app cannot produce a standardized validation yield.`);
    if (lot.method === "estimate" || lot.method === "crop_cut") add(`method-${lot.id}`, `Measurement method${suffix}`, `Lot ${i + 1} is ${lot.method === "estimate" ? "an estimate" : "a crop-cut sample"}. It will not be treated as a whole-plot weighed harvest.`);
  });
  return checks;
}
export function todayOverview(store, today = localDate()) {
  const fields = farmFields(store).filter(f => !f.archived);
  const seasons = riceSeasons(store);
  const tasks = [];
  const cards = fields.map(field => {
    const season = seasons.filter(s => s.fieldId === field.id).sort((a, b) => b.record.inputs.transplantDate.localeCompare(a.record.inputs.transplantDate) || b.record.capturedAt.localeCompare(a.record.capturedAt))[0];
    const add = (kind, title, reason, priority, action) => tasks.push({ id: `${field.id}-${kind}`, fieldId: field.id, fieldName: field.name, title, reason, priority, action });
    const draft = store.riceDraft?.fieldId === field.id ? store.riceDraft : null;
    const newerDraft = draft?.seasonId.trim() && season && draft.seasonId !== season.seasonId && (!draft.transplantDate || draft.transplantDate >= season.record.inputs.transplantDate);
    if (!season || newerDraft) {
      add("start", draft ? "Continue your rice record" : "Add this season’s rice details", "An actual transplant date is needed before a day-60 reminder can be calculated.", 3, { kind: "rice", fieldId: field.id });
      return { field, season: null, days: draft ? daysBetween(draft.transplantDate, today) : null, draft: !!draft };
    }
    const d = season.record.inputs;
    const editedDraft = draft?.seasonId === season.seasonId && changedRiceDraft(draft, season.record);
    const riceAction = editedDraft ? { kind: "rice", fieldId: field.id } : { kind: "rice", recordId: season.record.id, fieldId: field.id };
    if (editedDraft) add("draft", "Continue your unsaved rice changes", "This device has edits that have not been added as a new saved snapshot.", 1, riceAction);
    const days = daysBetween(d.transplantDate, today);
    const until = daysBetween(today, season.cutoff);
    const closed = season.harvest && ["complete", "failure", "missing"].includes(season.harvest.inputs.status);
    const capturedAtCutoff = season.record.capturedLocalDate >= season.cutoff;
    if (!closed && !capturedAtCutoff && until !== null && until <= 7) {
      add("checkpoint", until === 0 ? "Save your day-60 record today" : until > 0 ? `Day 60 is in ${until} ${until === 1 ? "day" : "days"}` : "Day-60 record needs a follow-up",
        until < 0 ? `The checkpoint was ${season.cutoff}. Record what you know; a new entry will show its actual capture date.` : `The recorded transplant date puts day 60 on ${season.cutoff}. Check actual applications before saving.`, until === 0 ? 0 : until < 0 ? 1 : 2,
        riceAction);
    }
    const riceChecks = riceRecordChecks(d, field, today).filter(c => c.level !== "note");
    if (!closed && !editedDraft && riceChecks.length) add("check", "Review your rice record", `${riceChecks.length} ${riceChecks.length === 1 ? "check" : "checks"} to review. ${riceChecks[0].message}`, 2, riceAction);
    const harvestDraft = store.riceHarvestDraft;
    const hasHarvestDraft = harvestDraft && season.records.some(r => r.id === harvestDraft.snapshotId) && (!season.harvest || JSON.stringify({ ...harvestDraft, amendsRecordId: "", correctionReason: "" }) !== JSON.stringify({ ...season.harvest.inputs, amendsRecordId: "", correctionReason: "" }));
    if (hasHarvestDraft) add("harvest", "Continue your harvest draft", "There are weighing or follow-up entries on this device that have not been saved as a harvest record.", 1, { kind: "harvest", snapshotId: harvestDraft.snapshotId, fieldId: field.id });
    else if (season.harvest?.inputs.status === "pending") add("harvest", "Continue the harvest record", "Some harvest passes or measurements are still incomplete. Keep missing quantities unknown.", 1, { kind: "harvest", recordId: season.harvest.id, fieldId: field.id });
    else if (!season.harvest && until !== null && until <= 0) add("harvest", "When you harvest, record the grain weights", "A harvest date has not been assumed. Add weighing lots when harvesting actually happens.", 3, { kind: "harvest", snapshotId: season.record.id, fieldId: field.id });
    return { field, season, days, draft: false };
  });
  tasks.sort((a, b) => a.priority - b.priority || a.fieldName.localeCompare(b.fieldName) || a.id.localeCompare(b.id));
  return { today, fields: cards, tasks };
}
export function fieldTimeline(store, fieldId) {
  const events = [];
  const add = (id, date, title, detail, kind, recorded = null) => events.push({ id, date: validDate(date) ? date : null, title, detail, kind, recorded });
  const field = farmFields(store).find(f => f.id === fieldId);
  if (field?.updated_at) add(`field-${fieldId}`, datePart(field.updated_at), "Field details saved", "Latest field details update; the creation date is not assumed.", "field", field.updated_at);
  for (const season of riceSeasons(store).filter(s => s.fieldId === fieldId)) {
    const d = season.record.inputs;
    add(`transplant-${season.key}`, d.transplantDate, "Rice transplanted / established", season.seasonId, "crop");
    d.applications.forEach((app, i) => add(`application-${season.key}-${app.id}`, app.date, app.kind === "organic" ? "Organic application recorded" : "Fertilizer application recorded",
      `${app.product || `Application ${i + 1}`} · ${app.amountKg === "" ? "Quantity unknown" : `${app.amountKg} kg product`} · ${season.seasonId}. Latest saved input version.`, "application", season.record.capturedAt));
    for (const record of season.records) add(`snapshot-${record.id}`, record.capturedLocalDate, record.inputs.amendsRecordId ? "Rice record updated" : "Rice snapshot saved", `${season.seasonId} · ${record.capturedLocalDate > cutoffDate(record.inputs.transplantDate) ? "Captured after day 60" : record.capturedLocalDate === cutoffDate(record.inputs.transplantDate) ? "Captured on day 60" : "Early capture"}. Device time.`, "record", record.capturedAt);
    const ids = new Set(season.records.map(r => r.id));
    const harvests = (store.riceHarvests || []).filter(h => ids.has(h.inputs.snapshotId));
    for (const harvest of harvests) add(`harvest-record-${harvest.id}`, harvest.capturedLocalDate, harvest.inputs.amendsRecordId ? "Harvest record updated" : "Harvest record saved", `${season.seasonId} · ${({ complete: "All passes recorded", pending: "Incomplete", missing: "Follow-up missing", failure: "No-grain failure recorded" })[harvest.inputs.status]}. Device time.`, "record", harvest.capturedAt);
    if (season.harvest) {
      const h = season.harvest.inputs;
      h.lots.forEach(lot => {
        add(`lot-${season.key}-${lot.id}`, lot.date, "Grain harvested", `${lot.reference} · ${season.seasonId}. Latest saved harvest version.`, "harvest", season.harvest.capturedAt);
        add(`weigh-${season.key}-${lot.id}`, lot.measurementDate, "Grain weighed / assessed", `${lot.reference} · ${lot.gross === "" ? "Gross weight unknown" : `${lot.gross} ${lot.unit} gross`} · ${lot.tare === "" ? "Tare unknown" : `${lot.tare} ${lot.unit} tare`}. Method: ${({ whole_plot: "whole-plot weighing", estimate: "farmer estimate", crop_cut: "crop-cut sample" })[lot.method] || "unknown"}.`, "measurement", season.harvest.capturedAt);
      });
    }
  }
  for (const row of store.history || []) if (row.context?.fieldId === fieldId) {
    add(`analysis-${row.id}`, datePart(row.created_at), "Yield analysis saved", `${row.crop_type} · Exploratory model output, not a measured harvest.`, "analysis", row.created_at);
    for (const harvest of (store.harvests || []).filter(h => h.analysis_id === row.id)) add(`legacy-${harvest.id}`, harvest.date, "Earlier harvest feedback", "User-reported feedback linked to an analysis; separate from measured rice follow-up.", "feedback", harvest.updated_at);
  }
  return events.sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.id.localeCompare(b.id));
}
