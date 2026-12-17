import { useState } from "react";
import { validActivity } from "../lib/farmActivity";
export default function CooperativeOverview() {
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState("");
  async function add(e) {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error();
      const report = JSON.parse(await file.text());
      if (typeof report.field !== "string" || typeof report.season !== "string" || !Array.isArray(report.entries) ||
        !report.entries.length || !report.entries.every(row => validActivity(row) && row.fieldId === report.entries[0].fieldId && row.season === report.season && typeof row.id === "string")) throw Error();
      const key = JSON.stringify([report.entries[0].fieldId, report.season]);
      const summary = { key, field:report.field, season:report.season, records:report.entries.length,
        evidenced:report.entries.filter(r => r.photo).length, planned:report.entries.filter(r => r.kind === "logistics").length,
        estimated:report.entries.filter(r => r.basis === "estimated").length };
      setReports(old => [...old.filter(r => r.key !== key), summary]); setStatus("Summary loaded. A repeated field and season replaces its previous summary.");
    } catch { setStatus("Choose a valid CropGuard field-season report under 10 MB."); }
  }
  return <details className="feature-card"><summary>Cooperative overview</summary><p>Select reports that farmers have agreed to share. Summary counts stay in this session.</p>
    <label>Add field-season report <input type="file" accept=".json" onChange={add} /></label><p role="status">{status}</p>
    <p>{reports.length} participating field-seasons · {reports.reduce((n,r)=>n+r.planned,0)} harvest arrangements recorded</p>
    {reports.map(r => <p key={r.key}>{r.field} · {r.season} · {r.records} entries · {r.evidenced} with photos · {r.estimated} estimated entries <button onClick={()=>setReports(old=>old.filter(x=>x.key!==r.key))}>Remove</button></p>)}
  </details>;
}
