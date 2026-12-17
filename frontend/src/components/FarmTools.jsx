import { useState } from "react";
import { useWorkspace } from "../lib/WorkspaceStore";
import { parseWorkspace } from "../lib/workspaceBackup";

export function Forecast({ field }) {
  const [forecast, setForecast] = useState(null);
  const [status, setStatus] = useState("");
  if ([field.latitude, field.longitude].some(x => x == null || String(x).trim() === "")) return <p>Add coordinates in My fields to see a forecast.</p>;
  async function load() {
    setStatus("Loading forecast…");
    try {
      const params = new URLSearchParams({latitude:field.latitude, longitude:field.longitude, timezone:"auto", forecast_days:"3", daily:"temperature_2m_max,precipitation_probability_max"});
      const res = await fetch("https://api.open-meteo.com/v1/forecast?" + params, {signal:AbortSignal.timeout(12000)});
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!Array.isArray(data.daily?.time) || !Array.isArray(data.daily.temperature_2m_max) || !Array.isArray(data.daily.precipitation_probability_max)) throw Error();
      setForecast({ daily:data.daily, retrieved:new Date().toLocaleString() }); setStatus("");
    } catch { setStatus("Forecast unavailable. Reconnect and try again."); }
  }
  return <details><summary>Three-day weather forecast</summary><p>Loading sends this field’s coordinates to Open-Meteo.</p>
    <button className="btn-ghost" disabled={status === "Loading forecast…"} onClick={load}>Load forecast</button><p role="status">{status}</p>
    {forecast && <><p>Open-Meteo · retrieved {forecast.retrieved} · issue time unavailable</p>{forecast.daily.time.map((day,i) => <p key={day}>{day} · high {forecast.daily.temperature_2m_max[i] ?? "unknown"} °C · highest precipitation probability {forecast.daily.precipitation_probability_max[i] ?? "unknown"}%</p>)}</>}
  </details>;
}

export function PortableWorkspace() {
  const { store, importBackup } = useWorkspace();
  const [file, setFile] = useState(null);
  const [base, setBase] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async action => { setBusy(true); try { await action(); } catch (e) { setStatus(e.name === "AbortError" ? "Cancelled." : e.message); } finally { setBusy(false); } };
  const connect = () => run(async () => {
    const [handle] = await window.showOpenFilePicker({types:[{description:"Workspace backup", accept:{"application/json":[".json"]}}]});
    const raw = await (await handle.getFile()).text(); parseWorkspace(raw);
    setFile(handle); setBase(raw); setStatus("File selected. Choose which copy to use.");
  });
  const read = () => run(async () => {
    const raw = await (await file.getFile()).text();
    const result = importBackup(raw);
    if (!result.success) throw Error(result.error);
    setBase(raw); setStatus("Restored. The previous device copy is available in Location & backup.");
  });
  const write = () => run(async () => {
    const raw = await (await file.getFile()).text();
    if (raw !== base) throw Error("File changed since opening. Export your device copy before restoring or selecting the file again.");
    const next = JSON.stringify(store); parseWorkspace(next);
    const writer = await file.createWritable();
    await writer.write(next); await writer.close(); setBase(next); setStatus("File updated. Check your folder provider for upload status.");
  });
  return <details className="feature-card"><summary>Move records between devices</summary>
    <p>Export a backup under Location &amp; backup and put it in your own synced folder. On another device, import that file. The folder provider controls access.</p>
    {typeof window !== "undefined" && window.showOpenFilePicker && <><button disabled={busy} className="btn-ghost" onClick={connect}>Connect an exported backup file</button>
      {file && <><p>{file.name}</p><button disabled={busy} onClick={write}>Replace file with device records</button> <button disabled={busy} onClick={read}>Restore device from file</button></>}</>}
    <p role="status">{status}</p></details>;
}

export function calendarReminder(field, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const escape = value => String(value).replaceAll("\\","\\\\").replaceAll("\r","").replaceAll("\n","\\n").replaceAll(",","\\,").replaceAll(";","\\;");
  const lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//CropGuard//Farm//EN","BEGIN:VEVENT",
    "UID:"+escape(field.id)+"-"+day+"@cropguard","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,""),
    "DTSTART;VALUE=DATE:"+day.replaceAll("-",""),"SUMMARY:"+escape(field.name+" day-60 rice record"),
    "BEGIN:VALARM","TRIGGER:-P1D","ACTION:DISPLAY","DESCRIPTION:Prepare day-60 rice inputs","END:VALARM","END:VEVENT","END:VCALENDAR"];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")+"\r\n"],{type:"text/calendar"}));
  const a = document.createElement("a"); a.href=url; a.download="rice-checkpoint.ics"; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
