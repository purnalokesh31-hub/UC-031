import { useEffect, useState } from "react";
import { downloadJSON, newId, useWorkspace } from "../lib/WorkspaceStore";
import RiceHarvest from "../components/RiceHarvest";
import RecordChecks from "../components/RecordChecks";
import CollectionRequest from "../components/CollectionRequest";
import { riceRecordChecks } from "../lib/farmInsights";
import { RICE_OPTIONS, captureTiming, createRiceSnapshot, localDate, newApplication, newRiceDraft, riceCollectionGaps, summarizeRice } from "../lib/riceDay60";

const format = n => n == null ? "Unknown" : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const timingLabel = value => ({ before_day60: "Early record · day 60 not reached", on_day60: "Captured on day 60 · device clock", after_day60: "Late entry · not a prospective day-60 capture" })[value];
function Text({ label, value, onChange, type = "text", ...props }) {
  return <label>{label}<input type={type} value={value} onChange={e => onChange(e.target.value)} maxLength={type === "text" ? 500 : undefined} {...props} /></label>;
}
function Choice({ label, value, onChange, options, allowUnknown = true }) {
  return <label>{label}<select value={value} onChange={e => onChange(e.target.value)}>{allowUnknown && <option value="">Unknown / not recorded</option>}{options.map(([v, name]) => <option value={v} key={v}>{name}</option>)}</select></label>;
}
function NutrientSummary({ draft }) {
  const summary = summarizeRice(draft);
  return <section className="rice-summary" aria-label="Documented nitrogen summary">
    <h3>Documented mineral nitrogen through day 60</h3>
    <p><strong>{format(summary.documentedMineralN60KgHa)}{summary.documentedMineralN60KgHa == null ? "" : " kg N/ha"}</strong></p>
    <p>Known subtotal: {format(summary.knownSubtotalKgHa)} kg N/ha. A subtotal is not a complete input when applications are missing.</p>
    <p>{summary.unresolvedMineralApplications} unresolved applications · {summary.postCutoffApplications} after cutoff excluded · {summary.organicApplications} organic entries excluded from mineral N.</p>
    <p>Cutoff: {summary.cutoffDate || "Enter the actual transplant date"} (inclusive). Soil-test nitrogen and planned fertilizer are not this quantity.</p>
  </section>;
}
function SnapshotInputs({ record }) {
  const d = record.inputs;
  const labels = { fieldId: "Field reference", seasonId: "Crop season reference", state: "State", district: "District", village: "Village",
    identityStatus: "Field identity checked", identityEvidence: "Field identity evidence", coordinateStatus: "Plot coordinates checked",
    transplantDate: "Actual transplant / establishment date", season: "Season", establishment: "Establishment", area: "Rice area",
    areaUnit: "Area unit", areaSource: "Area source", areaEvidence: "Area evidence", variety: "Variety category", cultivar: "Cultivar",
    texture: "Perceived soil texture", drainage: "Perceived drainage / land class", irrigation: "Irrigation available", ph: "pH",
    phSource: "pH source", phDate: "pH reference date", phReference: "pH evidence", logCompleteness: "Mineral log status",
    organicUse: "Organic material applied", studyPlotId: "Stable study plot reference", observerId: "Observer reference", observationSource: "Observation source", note: "Record notes", amendsRecordId: "Earlier snapshot reference" };
  return <><dl className="rice-detail-list">{Object.entries(labels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{RICE_OPTIONS[key]?.find(([v]) => v === d[key])?.[1] || d[key] || "Unknown"}</dd></div>)}</dl>
    <p>Saved field coordinates: {record.fieldSnapshot.latitude === "" ? "Unknown" : record.fieldSnapshot.latitude ?? "Unknown"}, {record.fieldSnapshot.longitude === "" ? "Unknown" : record.fieldSnapshot.longitude ?? "Unknown"}</p>
    {d.applications.map((app, i) => <div key={app.id}><h3>Application {i + 1}: {app.product}</h3><p>{RICE_OPTIONS.kind.find(([v]) => v === app.kind)?.[1] || "Unknown type"} · {app.date || "Date unknown"} · {app.amountKg === "" ? "Amount unknown" : `${app.amountKg} kg product`} · {app.nPercent === "" ? "N grade unknown" : `${app.nPercent}% N`}</p><p>Grade source: {RICE_OPTIONS.gradeSource.find(([v]) => v === app.gradeSource)?.[1] || "Unknown"}. Evidence: {app.evidence || "Unknown"}. {app.note}</p></div>)}</>;
}

export default function RiceDay60() {
  const { store, update, storageError, collectionRequest } = useWorkspace();
  const [draft, setDraft] = useState(() => ({ ...newRiceDraft(), ...store.riceDraft }));
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [viewId, setViewId] = useState(null);
  const today = localDate();
  const persist = next => { setDraft(next); update(() => ({ riceDraft: next })); setError(""); setNotice(""); };
  const set = (key, value) => persist({ ...draft, [key]: value });
  const changeApplication = (id, key, value) => persist({ ...draft, applications: draft.applications.map(a => a.id === id ? { ...a, [key]: value } : a) });
  const selectedField = store.fields.find(f => f.id === draft.fieldId);
  const request = collectionRequest?.kind === "rice" ? collectionRequest : null;
  const requestedRecord = request && store.riceDay60.find(r => r.id === request.recordId);
  const requestedField = request && store.fields.find(f => f.id === request.fieldId);
  useEffect(() => {
    if (!request) return;
    const frame = requestAnimationFrame(() => document.getElementById("rice-input-form")?.scrollIntoView({ block: "start", behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [request?.id]);
  const chooseField = id => {
    const field = store.fields.find(f => f.id === id);
    persist({ ...newRiceDraft(), fieldId: id, area: String(field?.area || ""), areaUnit: field?.areaUnit || "ha", village: field?.location || "" });
  };
  const startNew = () => { setDraft(newRiceDraft()); update(() => ({ riceDraft: null })); setError(""); setNotice("New crop-season draft started. Saved snapshots are retained."); };
  function save(event) {
    event.preventDefault(); setError(""); setNotice("");
    try {
      const prior = store.riceDay60.find(r => r.inputs.fieldId === draft.fieldId && r.inputs.seasonId === draft.seasonId && !store.riceDay60.some(other => other.inputs.amendsRecordId === r.id));
      if (prior && !draft.amendsRecordId) throw new Error("This field and season already has a snapshot. Continue it from Saved snapshots, or use a different crop-season reference.");
      const amended = draft.amendsRecordId && store.riceDay60.find(r => r.id === draft.amendsRecordId);
      if (draft.amendsRecordId && (!amended || amended.inputs.fieldId !== draft.fieldId || amended.inputs.seasonId !== draft.seasonId)) throw new Error("A continuation must keep the same field and crop-season reference. Start a new crop season instead.");
      const snapshot = createRiceSnapshot(draft, selectedField, newId());
      const next = { ...draft, amendsRecordId: snapshot.id };
      update(current => ({ riceDay60: [...current.riceDay60, snapshot], riceDraft: next }));
      setDraft(next); setViewId(snapshot.id);
      setNotice("Snapshot added to this device's workspace. Earlier snapshots are retained. Check the workspace save status and export a backup.");
    } catch (e) { setError(e.message); }
  }
  const viewed = store.riceDay60.find(r => r.id === viewId);
  return <main className="page-content rice-page">
    <header className="feature-page-heading"><div><p className="dashboard-eyebrow">RICE FIELD RECORDS</p><h1>Capture the crop at day 60.</h1><p>Dated field inputs for future validation. This screen collects records; it does not produce a yield prediction.</p></div></header>
    <button type="button" className="btn-ghost" onClick={() => document.getElementById("harvest-heading")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Go to measured harvest entry ↓</button>
    <p className="feature-notice">Drafts and snapshots stay on this device and are included in workspace backups. Save a snapshot on day 60; later entry is labelled late. Capture times use the device clock and need independent verification for a field study.</p>
    <form id="rice-input-form" className="feature-card feature-form" onSubmit={save} noValidate aria-label="Day-60 rice record">
      <CollectionRequest request={request} name={requestedField?.name || requestedRecord?.fieldSnapshot.name || "this field"} hasDraft={!!draft.fieldId} onOpen={() => {
        if (requestedRecord) persist({ ...newRiceDraft(), ...JSON.parse(JSON.stringify(requestedRecord.inputs)), amendsRecordId: requestedRecord.id });
        else if (store.riceDraft?.fieldId === request.fieldId) persist({ ...newRiceDraft(), ...store.riceDraft });
        else chooseField(request.fieldId);
      }} />
      <RecordChecks checks={riceRecordChecks(draft, selectedField, today)} title="A quick check of your rice record" />
      <section aria-labelledby="rice-field-heading"><h2 id="rice-field-heading">1. Field and crop season</h2>
        {!store.fields.length && <p><a href="#fields">Add a field in My fields first.</a></p>}
        <div className="feature-two"><label>Saved rice field<select value={draft.fieldId} onChange={e => chooseField(e.target.value)}><option value="">Choose a field</option>{store.fields.map(f => <option value={f.id} key={f.id}>{f.name}{f.archived ? " (archived)" : ""}</option>)}</select></label>
        <Text label="Crop-season reference" value={draft.seasonId} onChange={v => set("seasonId", v)} placeholder="e.g. East plot · Kharif 2027" /></div>
        <p className="feature-help">Use one reference for one rice plot in one crop season. Selecting another field starts a new draft. Existing snapshots stay saved.</p>
        {selectedField && <p>Field coordinates: {selectedField.latitude !== "" && selectedField.latitude != null && selectedField.longitude !== "" && selectedField.longitude != null ? `${selectedField.latitude}, ${selectedField.longitude}` : "Not recorded in My fields"}. Device location alone does not verify the rice plot.</p>}
        <div className="feature-two"><Text label="State" value={draft.state} onChange={v => set("state", v)} placeholder="e.g. Andhra Pradesh" /><Text label="District" value={draft.district} onChange={v => set("district", v)} /></div>
        <Text label="Village / plot location" value={draft.village} onChange={v => set("village", v)} />
        <div className="feature-two"><Text label="Stable study plot reference" value={draft.studyPlotId} onChange={v => set("studyPlotId", v)} placeholder="Use the same reference across devices and seasons" /><Text label="Observer reference" value={draft.observerId} onChange={v => set("observerId", v)} placeholder="Study assessor ID; no personal contact details needed" /></div>
        <Choice label="Input observation source" value={draft.observationSource} onChange={v => set("observationSource", v)} options={RICE_OPTIONS.observationSource} />
        <div className="feature-two"><Choice label="Field identity checked?" value={draft.identityStatus} onChange={v => set("identityStatus", v)} options={RICE_OPTIONS.identityStatus} /><Text label="Field identity evidence reference" value={draft.identityEvidence} onChange={v => set("identityEvidence", v)} placeholder="Plot / survey record reference" /></div>
        <Choice label="Coordinates checked at the rice plot?" value={draft.coordinateStatus} onChange={v => set("coordinateStatus", v)} options={RICE_OPTIONS.coordinateStatus} />
        <div className="feature-two"><Choice label="Crop season" value={draft.season} onChange={v => set("season", v)} options={RICE_OPTIONS.season} /><Choice label="Establishment method" value={draft.establishment} onChange={v => set("establishment", v)} options={RICE_OPTIONS.establishment} /></div>
        <Text label="Actual transplant / establishment date" type="date" max={today} value={draft.transplantDate} onChange={v => set("transplantDate", v)} />
        <div className="feature-two"><Text label="Area of this rice plot" type="number" min="0" step="any" value={draft.area} onChange={v => set("area", v)} /><Choice label="Rice plot area unit" value={draft.areaUnit} onChange={v => set("areaUnit", v)} allowUnknown={false} options={[["ha", "Hectares"], ["acre", "Acres"]]} /></div>
        <p className="feature-help">The saved field area is copied as a starting point. Confirm the actual planted rice area, especially if only part of the field carries this crop.</p>
        <div className="feature-two"><Choice label="Rice area source" value={draft.areaSource} onChange={v => set("areaSource", v)} options={RICE_OPTIONS.areaSource} /><Text label="Area evidence reference" value={draft.areaEvidence} onChange={v => set("areaEvidence", v)} /></div>
      </section>
      <section aria-labelledby="rice-context-heading"><h2 id="rice-context-heading">2. Conditions known by day 60</h2>
        <p>Leave unknown values unrecorded. Texture and land class are farmer-reported categories, not laboratory measurements.</p>
        <div className="feature-two"><Choice label="Variety category" value={draft.variety} onChange={v => set("variety", v)} options={RICE_OPTIONS.variety} /><Text label="Cultivar name, if known" value={draft.cultivar} onChange={v => set("cultivar", v)} /></div>
        <div className="feature-two"><Choice label="Perceived soil texture" value={draft.texture} onChange={v => set("texture", v)} options={RICE_OPTIONS.texture} /><Choice label="Perceived drainage / land class" value={draft.drainage} onChange={v => set("drainage", v)} options={RICE_OPTIONS.drainage} /></div>
        <Choice label="Irrigation available to this plot?" value={draft.irrigation} onChange={v => set("irrigation", v)} options={RICE_OPTIONS.irrigation} />
        <div className="feature-two"><Text label="Soil pH, if known" type="number" min="0" max="14" step="any" value={draft.ph} onChange={v => set("ph", v)} /><Choice label="pH source" value={draft.phSource} onChange={v => set("phSource", v)} options={RICE_OPTIONS.phSource} /></div>
        <div className="feature-two"><Text label="pH observation / map reference date" type="date" max={today} value={draft.phDate} onChange={v => set("phDate", v)} /><Text label="pH evidence reference" value={draft.phReference} onChange={v => set("phReference", v)} placeholder="Report ID or mapped source / version" /></div>
        <p className="feature-help">Keep laboratory, meter and mapped pH sources distinct. A measurement obtained after day 60 cannot be used as if known at day 60.</p>
      </section>
      <section aria-labelledby="rice-fertilizer-heading"><h2 id="rice-fertilizer-heading">3. Actual fertilizer applications</h2>
        <p>Enter every application, including basal fertilizer before transplanting. Amount means kilograms of product applied to this recorded rice plot, not kg N/ha, a soil test or a recommendation. For liquid products without a verified mass conversion, leave kg unknown.</p>
        {draft.applications.map((app, index) => <fieldset className="rice-application" key={app.id}><legend>Application {index + 1}</legend><div className="feature-form">
          <div className="feature-two"><Text label={`Product name · application ${index + 1}`} value={app.product} onChange={v => changeApplication(app.id, "product", v)} placeholder="Product / brand" /><Choice label={`Product type · application ${index + 1}`} value={app.kind} onChange={v => changeApplication(app.id, "kind", v)} options={RICE_OPTIONS.kind} /></div>
          <div className="feature-two"><Text label={`Application date · application ${index + 1}`} type="date" max={today} value={app.date} onChange={v => changeApplication(app.id, "date", v)} /><Text label={`Product amount (kg) · application ${index + 1}`} type="number" min="0" step="any" value={app.amountKg} onChange={v => changeApplication(app.id, "amountKg", v)} placeholder="Blank = unknown" /></div>
          <div className="feature-two"><Text label={`Nitrogen grade (% by mass) · application ${index + 1}`} type="number" min="0" max="100" step="any" value={app.nPercent} onChange={v => changeApplication(app.id, "nPercent", v)} placeholder="Blank = unknown; 0 = confirmed no N" /><Choice label={`Grade source · application ${index + 1}`} value={app.gradeSource} onChange={v => changeApplication(app.id, "gradeSource", v)} options={RICE_OPTIONS.gradeSource} /></div>
          <Text label={`Product / grade evidence reference · application ${index + 1}`} value={app.evidence} onChange={v => changeApplication(app.id, "evidence", v)} placeholder="Label photo or product record reference; no file is uploaded" />
          <Text label={`Application notes · application ${index + 1}`} value={app.note} onChange={v => changeApplication(app.id, "note", v)} />
          <button type="button" className="btn-ghost" onClick={() => persist({ ...draft, applications: draft.applications.filter(a => a.id !== app.id), logCompleteness: "incomplete" })}>Remove application {index + 1} from draft</button>
        </div></fieldset>)}
        <button type="button" className="btn-ghost" disabled={draft.applications.length >= 200} onClick={() => persist({ ...draft, applications: [...draft.applications, newApplication(newId())], logCompleteness: "incomplete" })}>+ Add fertilizer application</button>
        <div className="feature-two"><Choice label="Mineral application log status" value={draft.logCompleteness} onChange={v => set("logCompleteness", v)} options={RICE_OPTIONS.logCompleteness} /><Choice label="Organic material applied?" value={draft.organicUse} onChange={v => set("organicUse", v)} options={RICE_OPTIONS.organicUse} /></div>
        <p className="feature-help">Unknown is different from zero. A complete log requires every mineral product's date, amount and evidenced N grade. Organic N is never inferred. Applications after day 60 are retained but excluded from the cutoff total.</p>
        <NutrientSummary draft={draft} />
      </section>
      <label>Record notes<textarea maxLength={2000} value={draft.note} onChange={e => set("note", e.target.value)} /></label>
      <details><summary>Collection gaps to review ({riceCollectionGaps(draft).length})</summary><ul>{riceCollectionGaps(draft).map(gap => <li key={gap}>{gap}</li>)}</ul><p>Incomplete records can be saved honestly. No record is certified for model use by this screen.</p></details>
      {draft.amendsRecordId && <p>This continues snapshot {draft.amendsRecordId}. Saving adds a new capture time and retains the earlier record.</p>}
      {error && <p className="feature-notice" role="alert">{error}</p>}
      {notice && <p className="feature-notice" role="status">{notice}</p>}
      {storageError && <p role="alert">{storageError}</p>}
      <div className="feature-actions"><button className="btn-primary" type="submit">Save rice snapshot</button><button className="btn-ghost" type="button" onClick={startNew}>Start another crop season</button></div>
    </form>
    <section className="feature-card rice-saved" aria-labelledby="rice-saved-heading"><h2 id="rice-saved-heading">Saved snapshots ({store.riceDay60.length})</h2>
      {!store.riceDay60.length && <p>No rice snapshots yet. Your draft is saved as you type.</p>}
      {[...store.riceDay60].reverse().map(record => <article className="notebook-item" key={record.id}><h3>{record.fieldSnapshot.name} · {record.inputs.seasonId}</h3><p>{timingLabel(captureTiming(record))}<br />Cutoff {summarizeRice(record.inputs).cutoffDate} · Captured {new Date(record.capturedAt).toLocaleString()}</p>
        <p>Documented mineral N: {format(summarizeRice(record.inputs).documentedMineralN60KgHa)} kg/ha · Snapshot ID: {record.id}</p>
        <div className="feature-actions"><button className="btn-ghost" onClick={() => setViewId(record.id)}>View snapshot</button><button className="btn-ghost" onClick={() => { persist({ ...JSON.parse(JSON.stringify(record.inputs)), amendsRecordId: record.id }); setNotice("Snapshot copied into the draft. Saving adds a new snapshot; the original is retained."); window.scrollTo({ top: 0, behavior: "instant" }); }}>Continue / correct as new snapshot</button><button className="btn-ghost" onClick={() => downloadJSON(record, `rice-day60-${record.id}.json`)}>Export snapshot</button></div>
      </article>)}
      {viewed && <section aria-label="Saved rice snapshot" className="rice-snapshot"><h3>Snapshot detail</h3><p>{viewed.id} · {timingLabel(captureTiming(viewed))}</p><NutrientSummary draft={viewed.inputs} /><details><summary>View all recorded inputs</summary><SnapshotInputs record={viewed} /></details><details><summary>Collection gaps</summary><ul>{riceCollectionGaps(viewed.inputs).map(gap => <li key={gap}>{gap}</li>)}</ul></details><button className="btn-ghost" onClick={() => setViewId(null)}>Close detail</button></section>}
    </section>
    <RiceHarvest />
    <section className="feature-card rice-harvest-checklist"><h2>At harvest: what to measure</h2><p>Link each harvest above to the exact day-60 snapshot. Keep original measurements and evidence for independent review.</p><ul>
      <li>Harvest date, actual harvested area and how it was measured, including partial harvests and crop failures.</li>
      <li>Weighed grain quantity, units, weighing method, scale check and evidence references. Keep farmer estimates separate.</li>
      <li>Unmilled paddy versus milled grain, measured moisture percentage, wet/dry basis, impurities and any conversion method.</li>
      <li>Field identity/location verification, assessor and measurement/capture timestamps, plus all harvest lots without double counting.</li>
    </ul><p>Do not replace missing harvests with zero. Keep a fresh later-season evaluation cohort separate before model changes. Consent and independent timestamp/measurement verification are needed before study use.</p></section>
  </main>;
}
