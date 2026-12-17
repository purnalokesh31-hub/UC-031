import { Sprout, Wallet, Coins, Droplets, Package, Leaf, CloudRain, Truck, MessageCircle, ClipboardCheck, Languages } from "lucide-react";
import { Forecast } from "./FarmTools";
import { useEffect, useRef, useState } from "react";
import { activities, quantityIssue, seasonTotals, validActivity } from "../lib/farmActivity";
import { downloadJSON, newId, useWorkspace } from "../lib/WorkspaceStore";
import { localDate } from "../lib/riceDay60";

const activityIcons = { observation:Sprout, expense:Wallet, income:Coins, water:Droplets, purchase:Package, usage:Leaf, loss:CloudRain, logistics:Truck, consultation:MessageCircle, review:ClipboardCheck };

export default function FarmRegister({ field }) {
  const { store, update } = useWorkspace();
  const [telugu, setTelugu] = useState(false);
  const t = (en, te) => telugu ? te : en;
  const [kind, setKind] = useState("observation");
  const [season, setSeason] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const recognition = useRef(null);
  useEffect(() => () => recognition.current?.abort(), []);
  const rows = (store.activities || []).filter(row => row.fieldId === field.id);
  const seasons = [...new Set(rows.map(row => row.season))];
  const selected = rows.filter(row => row.season === season.trim());
  const [from, setFrom] = useState("");
  const [through, setThrough] = useState("");
  const [includePhotos, setIncludePhotos] = useState(false);
  const shareRows = selected.filter(r => (!from || r.date >= from) && (!through || r.date <= through)).map(r => ({...r, photo:includePhotos ? r.photo : ""}));
  const totals = seasonTotals(selected);
  const dictation = () => {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) return setMessage(t("Voice entry is unavailable in this browser. Type your note below.", "ఈ బ్రౌజర్‌లో వాయిస్ అందుబాటులో లేదు. వివరాలు టైప్ చేయండి."));
    recognition.current?.abort();
    const speech = new Speech();
    recognition.current = speech;
    speech.lang = telugu ? "te-IN" : "en-IN";
    speech.onresult = e => setNote(old => [old, e.results[0][0].transcript].filter(Boolean).join(" "));
    speech.onerror = () => setMessage(t("Voice entry stopped. You can type or try again.", "వాయిస్ ఆగింది. మళ్లీ ప్రయత్నించండి."));
    try { speech.start(); } catch { setMessage("Microphone unavailable."); }
  };
  const save = e => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const quantity = data.get("quantity");
    const row = { id: newId(), recorded: new Date().toISOString(), date: data.get("date"), fieldId: field.id,
      kind, season: season.trim(), note: note.trim(), quantity: quantity ? Number(quantity) : null,
      basis: data.get("basis") || "unknown", product: String(data.get("product") || "").trim(), photo };
    if (quantityIssue(row)) {
      setMessage(t("Enter the measured or estimated quantity, or choose Unknown if you do not have a reading.", "కొలిచిన లేదా అంచనా పరిమాణాన్ని నమోదు చేయండి. విలువ తెలియకపోతే తెలియదు ఎంచుకోండి."));
      form.elements.quantity?.focus();
      return;
    }
    if (!validActivity(row)) return setMessage(t("Check the date, season, quantity and note.", "తేదీ, సీజన్, పరిమాణం, వివరాలు తనిఖీ చేయండి."));
    update(current => ({ activities: [...(current.activities || []), row] }));
    form.reset(); form.elements.activity.value = kind; setNote(""); setPhoto(""); setMessage(t("Entry added. Check device save status above.", "నమోదు జోడించబడింది."));
  };
  const attach = async e => {
    const input = e.target;
    const file = input.files[0];
    setPhoto("");
    if (!file) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type)) { input.value = ""; return setMessage("Choose a JPEG, PNG or WebP photo."); }
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
      const image = canvas.toDataURL("image/jpeg", 0.7);
      if (image.length > 350000) throw Error();
      setPhoto(image); setMessage("Photo ready. Check that the evidence is readable.");
    } catch { input.value = ""; setMessage("Could not attach this photo. Try a smaller image."); }
    finally { setBusy(false); }
  };
  const unit = activities[kind][2];
  return <section className="feature-card farm-register" lang={telugu ? "te" : "en"}>
    <header className="register-masthead"><h2>{t("Field notebook", "పొలం నమోదు పుస్తకం")} · {field.name}</h2>
    <button className="btn-ghost" onClick={() => setTelugu(!telugu)}><Languages size={16} aria-hidden="true" />{telugu ? "English" : "తెలుగులో నమోదు"}</button></header>
    <form onSubmit={save}>
      <fieldset className="activity-picker"><legend>{t("Activity", "కార్యకలాపం")}</legend><div>{Object.entries(activities).map(([key, labels]) => {
        const Icon = activityIcons[key];
        return <label key={key}><input type="radio" name="activity" value={key} checked={kind === key} onChange={() => setKind(key)} /><span><Icon size={19} aria-hidden="true" />{labels[telugu ? 1 : 0]}</span></label>;
      })}</div></fieldset>
      <label>{t("Season", "సీజన్")}<input required list="register-seasons" value={season} onChange={e => setSeason(e.target.value)} placeholder="Kharif 2026" /></label>
      <datalist id="register-seasons">{seasons.map(s => <option key={s}>{s}</option>)}</datalist>

      <label>{t("Activity or planned date", "తేదీ")}<input name="date" type="date" defaultValue={localDate()} required /></label>
      {["purchase","usage"].includes(kind) && <label>{t("Product and grade", "ఎరువు పేరు మరియు గ్రేడ్")}<input name="product" required /></label>}
      {unit && <label key={kind}>{t("Quantity", "పరిమాణం")} ({unit})<input name="quantity" type="number" step="any" min="0" required={["purchase","usage","income","expense"].includes(kind)} /></label>}
      {unit && <label>{t("Quantity source", "పరిమాణం ఆధారం")}<select name="basis"><option value="unknown">{t("Unknown", "తెలియదు")}</option><option value="measured">{t("Measured or receipted", "కొలత లేదా రసీదు")}</option><option value="estimated">{t("Estimated", "అంచనా")}</option></select></label>}
      <label>{t("Details", "వివరాలు")}<textarea value={note} required onChange={e => setNote(e.target.value)} /></label>
      <button type="button" className="btn-ghost" onClick={dictation}>{t("Dictate a note", "మాట్లాడి నమోదు చేయండి")}</button>
      <label>{t("Evidence photo (optional)", "ఆధార చిత్రం (ఐచ్ఛికం)")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={attach} /></label>
      {photo && <img src={photo} alt="Evidence preview" />}
      <button disabled={busy} className="btn-primary">{t("Add entry", "నమోదు జోడించండి")}</button>
    </form><p role="status">{message}</p>
    {seasons.length > 0 && <details><summary>{t("Compare seasons and export", "సీజన్ల పోలిక మరియు ఎగుమతి")}</summary>
      {seasons.map(s => { const entries = rows.filter(r => r.season === s); const balance = seasonTotals(entries); return <p key={s}><strong>{s}</strong> · {entries.length} entries · income ₹{balance.income} · expenses ₹{balance.expense}</p>; })}
      {selected.length > 0 && <><p>Fertilizer balance from notebook entries for {season}</p>{[...totals.stock].map(([key, value]) => <p key={key}>{key} · {value.toFixed(2)} kg</p>)}
      <label>Share from (optional)<input type="date" value={from} onChange={e=>setFrom(e.target.value)} /></label>
      <label>Share through (optional)<input type="date" value={through} onChange={e=>setThrough(e.target.value)} /></label>
      <label><input type="checkbox" checked={includePhotos} onChange={e=>setIncludePhotos(e.target.checked)} /> Include photos in report</label>
      <button disabled={!shareRows.length} className="btn-ghost" onClick={() => downloadJSON({field:field.name, season:season.trim(), entries:shareRows}, "field-season-report.json")}>Download {shareRows.length} selected entries</button><p>Anyone receiving the downloaded copy can keep it.</p></>}
    </details>}
    {selected.some(r => r.photo) && <details><summary>Compare dated photos</summary><div className="farm-field-grid">{selected.filter(r => r.photo).sort((a,b) => a.date.localeCompare(b.date)).map(r => <figure key={r.id}><img src={r.photo} alt={r.note} /><figcaption>{r.date} · {r.note}</figcaption></figure>)}</div></details>}
    <p><a href="#history">Compare estimates with recorded harvests</a></p>
    <Forecast field={field} />
  </section>;
}
