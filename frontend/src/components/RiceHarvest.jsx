import { useEffect, useState } from "react";
import RecordChecks from "./RecordChecks";
import CollectionRequest from "./CollectionRequest";
import { harvestRecordChecks } from "../lib/farmInsights";
import { downloadJSON, newId, useWorkspace } from "../lib/WorkspaceStore";
import { localDate } from "../lib/riceDay60";
import { HARVEST_OPTIONS, createHarvestSnapshot, harvestSummary, newHarvestDraft, newHarvestLot } from "../lib/riceHarvest";

const show = value => value == null ? "Unavailable" : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
function Entry({ label, value, change, type = "text", ...props }) {
  return <label>{label}<input type={type} value={value} onChange={e => change(e.target.value)} maxLength={type === "text" ? 1000 : undefined} {...props} /></label>;
}
function Select({ label, value, change, options }) {
  return <label>{label}<select value={value} onChange={e => change(e.target.value)}><option value="">Unknown / not recorded</option>{options.map(([v, name]) => <option value={v} key={v}>{name}</option>)}</select></label>;
}
function Summary({ draft, snapshot }) {
  const s = harvestSummary(draft, snapshot);
  return <div className="rice-summary"><h3>Observed harvest summary</h3>
    <p>Net weighed paddy: <strong>{show(s.observedPaddyKg)}{s.observedPaddyKg == null ? "" : " kg"}</strong></p>
    <p>Per planted hectare: {show(s.observedQHa)} q/ha · Per harvested hectare: {show(s.harvestedQHa)} q/ha</p>
    <p>These describe the recorded weights at their observed moisture. Standardized validation yield is unavailable. Incomplete lots, estimates, crop cuts and mixed product bases do not produce a whole-plot measured yield here.</p>
    <details><summary>Evidence still needed</summary><ul>{s.gaps.map(gap => <li key={gap}>{gap}</li>)}</ul></details>
  </div>;
}
export default function RiceHarvest() {
  const { store, update, storageError, collectionRequest } = useWorkspace();
  const [draft, setDraft] = useState(() => store.riceHarvestDraft || newHarvestDraft());
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [viewId, setViewId] = useState(null);
  const snapshot = store.riceDay60.find(r => r.id === draft.snapshotId);
  const today = localDate();
  const request = collectionRequest?.kind === "harvest" ? collectionRequest : null;
  const requestedRecord = request && store.riceHarvests.find(r => r.id === request.recordId);
  const requestedSnapshot = request && store.riceDay60.find(r => r.id === (requestedRecord?.inputs.snapshotId || request.snapshotId));
  useEffect(() => {
    if (!request) return;
    const frame = requestAnimationFrame(() => document.getElementById("harvest-heading")?.scrollIntoView({ block: "start", behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [request?.id]);
  const persist = next => { setDraft(next); update(() => ({ riceHarvestDraft: next })); setError(""); setNotice(""); };
  const set = (key, value) => persist({ ...draft, [key]: value });
  const lotSet = (id, key, value) => persist({ ...draft, lots: draft.lots.map(l => l.id === id ? { ...l, [key]: value } : l) });
  const field = (label, key, props = {}) => <Entry label={label} value={draft[key]} change={v => set(key, v)} {...props} />;
  function save(e) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const record = createHarvestSnapshot(draft, store.riceDay60, store.riceHarvests, newId());
      const next = { ...draft, amendsRecordId: record.id, correctionReason: "" };
      update(current => {
        // Recheck season uniqueness against the freshest persisted workspace.
        createHarvestSnapshot(draft, current.riceDay60, current.riceHarvests, record.id, new Date(record.capturedAt));
        return { riceHarvests: [...current.riceHarvests, record], riceHarvestDraft: next };
      });
      setDraft(next); setViewId(record.id);
      setNotice("Harvest record added. Earlier records are retained. Check device save status and export a workspace backup.");
    } catch (err) { setError(err.message); }
  }
  const viewed = store.riceHarvests.find(r => r.id === viewId);
  return <section className="rice-harvest" aria-labelledby="harvest-heading">
    <header className="feature-page-heading"><div><p className="dashboard-eyebrow">MEASURED FOLLOW-UP</p><h2 id="harvest-heading">Record the rice harvest</h2><p>Link weights and measurement evidence to the exact input snapshot. No model is retrained from these records.</p></div></header>
    <form className="feature-card feature-form" aria-label="Linked rice harvest" onSubmit={save} noValidate>
      <CollectionRequest request={request} name={requestedSnapshot?.fieldSnapshot.name || "this harvest"} hasDraft={!!draft.snapshotId} onOpen={() => {
        if (requestedRecord) persist({ ...JSON.parse(JSON.stringify(requestedRecord.inputs)), amendsRecordId: requestedRecord.id, correctionReason: "" });
        else if (store.riceHarvestDraft?.snapshotId === requestedSnapshot?.id) persist(store.riceHarvestDraft);
        else if (requestedSnapshot) persist({ ...newHarvestDraft(), snapshotId: requestedSnapshot.id, studyPlotId: requestedSnapshot.inputs.studyPlotId || "" });
      }} />
      <RecordChecks checks={harvestRecordChecks(draft, snapshot, today)} title="A quick check of your harvest record" />
      <label>Day-60 snapshot for this harvest<select value={draft.snapshotId} disabled={!!draft.amendsRecordId} onChange={e => {
        const selected = store.riceDay60.find(r => r.id === e.target.value);
        persist({ ...newHarvestDraft(), snapshotId: e.target.value, studyPlotId: selected?.inputs.studyPlotId || "" });
      }}><option value="">Choose an exact saved snapshot</option>{store.riceDay60.map(r => <option key={r.id} value={r.id}>{r.fieldSnapshot.name} · {r.inputs.seasonId} · {r.id}</option>)}</select></label>
      {snapshot && <p>Linked planted area: {snapshot.inputs.area} {snapshot.inputs.areaUnit} · Establishment: {snapshot.inputs.transplantDate}. Snapshot captured {new Date(snapshot.capturedAt).toLocaleString()}. Later input corrections do not change this link.</p>}
      {!store.riceDay60.length && <p>Save a day-60 input snapshot above before recording a harvest.</p>}
      <div className="feature-two">{field("Study farm / holding reference", "farmId")}{field("Verified study plot reference", "studyPlotId")}</div>
      {field("Harvest assessor reference", "observerId")}
      <div className="feature-two"><Select label="Harvest completion status" value={draft.status} change={v => set("status", v)} options={HARVEST_OPTIONS.status} />{field("Status / completion date", "completionDate", { type: "date", max: today })}</div>
      <div className="feature-two">{field("Actual harvested footprint", "harvestedArea", { type: "number", min: "0", step: "any" })}<label>Harvested footprint unit<select value={draft.areaUnit} onChange={e => set("areaUnit", e.target.value)}>{HARVEST_OPTIONS.areaUnit.map(([v, name]) => <option value={v} key={v}>{name}</option>)}</select></label></div>
      <p>Measure the harvested footprint once, even when the same plot has several harvest passes. Keep the planted area from the linked snapshot as the production denominator.</p>
      <div className="feature-two"><Select label="Harvested area measurement method" value={draft.areaMethod} change={v => set("areaMethod", v)} options={HARVEST_OPTIONS.areaMethod} />{field("Harvested area evidence reference", "areaEvidence")}</div>
      {field("Losses, unharvested area or missing follow-up reason", "lossNote")}
      {field("Completion / crop-failure evidence reference", "statusEvidence")}
      <p>Confirmed crop failure means no recovered grain and needs verification evidence. Missing follow-up is unknown. Save partial known harvests as incomplete.</p>
      <h3>Grain lots and weighing passes</h3>
      <p>One entry per distinct weighing lot. Enter gross and tare in the same selected unit. Record zero tare explicitly for a net scale reading. Do not count the same grain twice.</p>
      {draft.lots.map((lot, index) => {
        const entry = (label, key, props = {}) => <Entry label={`${label} · lot ${index + 1}`} value={lot[key]} change={v => lotSet(lot.id, key, v)} {...props} />;
        const choice = (label, key) => <Select label={`${label} · lot ${index + 1}`} value={lot[key]} change={v => lotSet(lot.id, key, v)} options={HARVEST_OPTIONS[key]} />;
        return <fieldset className="rice-application" key={lot.id}><legend>Harvest lot {index + 1}</legend><div className="feature-form">
          <div className="feature-two">{entry("Distinct lot / weighing reference", "reference")}{entry("Plot area / harvest pass covered", "coverage")}</div>
          <div className="feature-two">{entry("Harvest date", "date", { type: "date", max: today })}{entry("Weighing date", "measurementDate", { type: "date", max: today })}</div>
          <div className="feature-two">{choice("Measurement method", "method")}{choice("Grain product basis", "basis")}</div>
          <div className="feature-two">{entry("Gross grain weight", "gross", { type: "number", min: "0", step: "any" })}{entry("Tare / container weight", "tare", { type: "number", min: "0", step: "any" })}</div>
          {choice("Weight unit", "unit")}
          <div className="feature-two">{entry("Scale / device reference", "scaleId")}{entry("Scale check / calibration reference", "scaleCheck")}</div>
          {entry("Weighing evidence reference", "weightEvidence")}
          <div className="feature-two">{entry("Measured grain moisture (%)", "moisture", { type: "number", min: "0", max: "99.99", step: "any" })}{choice("Moisture basis", "moistureBasis")}</div>
          <div className="feature-two">{entry("Moisture instrument / method", "moistureMethod")}{entry("Moisture sample / evidence reference", "moistureEvidence")}</div>
          <p>Leave unmeasured moisture blank. No drying, milling or moisture correction is assumed.</p>
          {entry("Grain condition, drying / cleaning and impurities", "condition")}{entry("Lot measurement assessor reference", "observerId")}
          <button type="button" className="btn-ghost" onClick={() => persist({ ...draft, lots: draft.lots.filter(l => l.id !== lot.id), status: "pending" })}>Remove lot {index + 1} from draft</button>
        </div></fieldset>;
      })}
      <button className="btn-ghost" type="button" disabled={draft.lots.length >= 200} onClick={() => persist({ ...draft, lots: [...draft.lots, newHarvestLot(newId())], status: "pending" })}>+ Add harvest lot</button>
      {draft.amendsRecordId && <><p>Continues harvest record {draft.amendsRecordId}. Saving retains the original and adds a new capture time.</p>{field("Correction / follow-up reason", "correctionReason")}</>}
      <label>Harvest notes<textarea maxLength={2000} value={draft.note} onChange={e => set("note", e.target.value)} /></label>
      <Summary draft={draft} snapshot={snapshot} />
      {error && <p role="alert" className="feature-notice">{error}</p>}{notice && <p role="status" className="feature-notice">{notice}</p>}{storageError && <p role="alert">{storageError}</p>}
      <div className="feature-actions"><button className="btn-primary" type="submit">Save linked harvest record</button><button className="btn-ghost" type="button" onClick={() => { setDraft(newHarvestDraft()); update(() => ({ riceHarvestDraft: null })); setNotice(""); setError(""); }}>Start another harvest record</button></div>
    </form>
    <section className="feature-card" aria-labelledby="saved-harvest-heading"><h3 id="saved-harvest-heading">Saved linked harvests ({store.riceHarvests.length})</h3>
      {!store.riceHarvests.length && <p>No linked harvest records yet. The draft is saved as you type.</p>}
      {[...store.riceHarvests].reverse().map(record => {
        const input = store.riceDay60.find(s => s.id === record.inputs.snapshotId);
        return <article className="notebook-item" key={record.id}><h3>{input?.fieldSnapshot.name} · {input?.inputs.seasonId}</h3><p>{HARVEST_OPTIONS.status.find(([v]) => v === record.inputs.status)?.[1]} · {record.inputs.lots.length} lots<br />Captured {new Date(record.capturedAt).toLocaleString()} · Device clock, unverified<br />Harvest record: {record.id}<br />Day-60 snapshot: {record.inputs.snapshotId}</p>
          <div className="feature-actions"><button className="btn-ghost" onClick={() => setViewId(record.id)}>View harvest</button><button className="btn-ghost" disabled={store.riceHarvests.some(r => r.inputs.amendsRecordId === record.id)} onClick={() => persist({ ...JSON.parse(JSON.stringify(record.inputs)), amendsRecordId: record.id, correctionReason: "" })}>Continue / correct harvest</button><button className="btn-ghost" onClick={() => downloadJSON(record, `rice-harvest-${record.id}.json`)}>Export harvest record</button></div></article>;
      })}
      {viewed && <section aria-label="Saved harvest detail"><h3>Saved harvest detail</h3><p>{viewed.inputs.farmId || "Farm reference unknown"} · {viewed.inputs.studyPlotId || "Study plot unknown"} · Assessor {viewed.inputs.observerId}</p><Summary draft={viewed.inputs} snapshot={store.riceDay60.find(s => s.id === viewed.inputs.snapshotId)} />
        <p>Harvest footprint: {viewed.inputs.harvestedArea || "Unknown"} {viewed.inputs.areaUnit} · Area evidence: {viewed.inputs.areaEvidence || "Unknown"}<br />Status evidence: {viewed.inputs.statusEvidence || "Unknown"}<br />{viewed.inputs.lossNote}<br />{viewed.inputs.note}<br />Correction / follow-up: {viewed.inputs.correctionReason || "Initial capture"}</p>
        {viewed.inputs.lots.map(lot => <details key={lot.id}><summary>Lot {lot.reference}</summary><dl className="rice-detail-list">{Object.entries(lot).filter(([key]) => key !== "id").map(([key, value]) => <div key={key}><dt>{({ reference: "Lot reference", date: "Harvest date", measurementDate: "Weighing date", coverage: "Plot/pass coverage", gross: "Gross weight", tare: "Tare weight", unit: "Weight unit", method: "Method", basis: "Grain basis", moisture: "Moisture %", moistureBasis: "Moisture basis", moistureMethod: "Moisture method", moistureEvidence: "Moisture evidence", scaleId: "Scale ID", scaleCheck: "Scale check", weightEvidence: "Weighing evidence", condition: "Grain condition", observerId: "Assessor" })[key]}</dt><dd>{HARVEST_OPTIONS[key]?.find(([v]) => v === value)?.[1] || value || "Unknown"}</dd></div>)}</dl></details>)}
        <button className="btn-ghost" onClick={() => setViewId(null)}>Close harvest detail</button></section>}
    </section>
  </section>;
}
