import CooperativeOverview from "../components/CooperativeOverview";
import { PortableWorkspace, calendarReminder } from "../components/FarmTools";
import FarmRegister from "../components/FarmRegister";
import { activities } from "../lib/farmActivity";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, ClipboardCheck, History, Sprout } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceStore";
import { fieldTimeline, farmFields, todayOverview } from "../lib/farmInsights";
import { localDate } from "../lib/riceDay60";

const prettyDate = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Date not recorded";
function useFarmDate() {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const check = () => setToday(localDate());
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check); document.addEventListener("visibilitychange", check);
    return () => { clearInterval(timer); window.removeEventListener("focus", check); document.removeEventListener("visibilitychange", check); };
  }, []);
  return today;
}
export default function FarmToday() {
  const { store, openCollection, online } = useWorkspace();
  const today = useFarmDate();
  const overview = todayOverview(store, today);
  const allFields = farmFields(store);
  const [section, setSection] = useState("overview");
  const [fieldId, setFieldId] = useState("");
  const [timelineFieldId, setTimelineFieldId] = useState("");
  const [allTasks, setAllTasks] = useState(false);
  const [allEvents, setAllEvents] = useState(false);
  const selectedFilter = overview.fields.some(c => c.field.id === fieldId) ? fieldId : "";
  const cards = overview.fields.filter(c => !selectedFilter || c.field.id === selectedFilter);
  const tasks = overview.tasks.filter(t => !selectedFilter || t.fieldId === selectedFilter);
  const selectedTimeline = allFields.some(f => f.id === timelineFieldId) ? timelineFieldId : selectedFilter || allFields[0]?.id || "";
  const notebookEvents = (store.activities || []).filter(row => row.fieldId === selectedTimeline).map(row => ({
    id: row.id, kind: row.kind, title: activities[row.kind][0], date: row.date, recorded: row.recorded,
    detail: [row.season, row.product, row.quantity === null ? "" : `${row.quantity} ${activities[row.kind][2]} (${row.basis})`, row.note].filter(Boolean).join(" · ")
  }));
  const events = [...fieldTimeline(store, selectedTimeline), ...notebookEvents].sort((a,b) => (b.date || "").localeCompare(a.date || ""));
  const selectedName = allFields.find(f => f.id === selectedTimeline)?.name || "your field";
  const showTimeline = id => {
    setSection("timeline");
    setTimelineFieldId(id); setAllEvents(false);
    requestAnimationFrame(() => {
      const heading = document.getElementById("farm-timeline-heading");
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    });
  };
  return <main className="page-content farm-today">
    <header className="farm-today-heading">
      <div><p className="farm-date"><CalendarDays size={16} />{prettyDate(today)}</p>
        <h1>Today on my farm</h1>
      </div>
      <div className="farm-day-summary">
        {overview.fields.length > 0 ? <>
          <dl><div><dt>Active fields</dt><dd>{overview.fields.length}</dd></div><div><dt>Open tasks</dt><dd>{overview.tasks.length}</dd></div></dl>
          {store.fields.some(f => !f.archived) && <button className="btn-primary" onClick={() => {
            if (!store.fields.some(f => f.id === selectedTimeline && !f.archived)) setTimelineFieldId(store.fields.find(f => !f.archived).id);
            setSection("notebook");
          }}>Record field work <ArrowRight size={17} /></button>}
          <a href="#fields">Manage my fields</a>
        </> : <>
          <h2>{allFields.length ? "Restore an archived field" : "Start with your first field"}</h2>
          <p>{allFields.length ? "Restore a field to see its next tasks here." : "Enter your field’s name and area to start a notebook for the season."}</p>
          <a href="#fields" className="btn-primary">{allFields.length ? "Manage my fields" : "Add my first field"} <ArrowRight size={17} /></a>
        </>}
      </div>
    </header>
    <nav aria-label="Farm workspace" className="farm-sections">{[
      ["overview","Overview",Sprout],["notebook","Field notebook",ClipboardCheck],["timeline","Timeline",History],["tools","Farm tools",CalendarDays]
    ].map(([key,label,Icon]) => <button type="button" key={key} aria-current={section === key ? "page" : undefined} onClick={() => setSection(key)}><Icon size={18} aria-hidden="true" />{label}</button>)}</nav>
    <div hidden={section !== "overview"}>
    {!overview.fields.length && <section className="feature-card restore-entry">
      <History aria-hidden="true" size={22} /><div><h2>Already have a backup?</h2><p>Bring your field records over from another browser or device.</p></div>
      <button className="btn-ghost" onClick={() => {
        const panel = document.getElementById("workspace-backup-panel");
        if (panel) { panel.open = true; panel.querySelector("summary")?.focus(); panel.scrollIntoView({block:"center"}); }
      }}>Open backup tools <ArrowRight size={16} /></button>
    </section>}
    {!!overview.fields.length && <>
      <div className="farm-section-heading"><div><h2>Your next steps</h2><p>Based on saved records. No harvest date or fertilizer advice is guessed.</p></div><label>Show tasks for<select value={selectedFilter} onChange={e => { setFieldId(e.target.value); setAllTasks(false); }}><option value="">All active fields</option>{overview.fields.map(c => <option key={c.field.id} value={c.field.id}>{c.field.name}</option>)}</select></label></div>
      <section aria-label="Your next farm tasks" className="farm-task-list">
        {!tasks.length && <div className="feature-card"><h3>No open recordkeeping tasks for this view</h3><p>This reflects the saved records; it is not an assessment of crop health. You can still add observations to the input record or review the timeline.</p></div>}
        {(allTasks ? tasks : tasks.slice(0, 4)).map(task => <article key={task.id} className={`farm-task priority-${task.priority}`}><div className="farm-task-icon"><ClipboardCheck size={21} aria-hidden="true" /></div><div className="farm-task-body"><p className="farm-field-label">{task.fieldName} · {task.priority === 0 ? "Today" : task.priority === 1 ? "Follow up" : task.priority === 2 ? "Review / coming up" : "Next step"}</p><h3>{task.title}</h3><p>{task.reason}</p></div><button type="button" className="btn-primary" onClick={() => openCollection(task.action)}>Open record <ArrowRight size={16} /></button></article>)}
        {tasks.length > 4 && <button type="button" className="btn-ghost" aria-expanded={allTasks} onClick={() => setAllTasks(value => !value)}>{allTasks ? "Show fewer tasks" : `Show all ${tasks.length} tasks`}</button>}
      </section>
      <div className="farm-section-heading"><div><h2>Your fields at a glance</h2><p>Latest saved rice season for each active field.</p></div></div>
      <section className="farm-field-grid" aria-label="Fields at a glance">{cards.map(({ field, season, days, draft }) => <article className="feature-card farm-field-card" key={field.id}><p className="farm-field-label">{field.location || (field.imported ? "Imported field record" : "Saved field")}</p><h3>{field.name}</h3>
        {season ? <><p>{season.seasonId}</p><strong className="farm-crop-age">{season.harvest && ["complete", "failure", "missing"].includes(season.harvest.inputs.status) ? ({ complete: "Harvest record complete", failure: "Crop failure recorded", missing: "Harvest follow-up missing" })[season.harvest.inputs.status] : days == null ? "Crop date needed" : `${days} days since transplanting`}</strong><p><CalendarDays size={15} aria-hidden="true" /> Day-60 checkpoint: {prettyDate(season.cutoff)}</p></> : <><strong className="farm-crop-age">{draft ? "Rice draft in progress" : "Crop details needed"}</strong><p>Add the actual transplant date to calculate a checkpoint. No crop stage is assumed.</p></>}
        {season?.cutoff >= today && <button className="btn-ghost" onClick={() => calendarReminder(field, season.cutoff)}>Add checkpoint to my calendar</button>}
        {!field.imported && <button type="button" className="btn-primary" onClick={() => {setTimelineFieldId(field.id); setSection("notebook");}}>Record field work <ArrowRight size={16} /></button>}
        <button type="button" className="btn-ghost" onClick={() => showTimeline(field.id)}>View field timeline <History size={16} /></button>
      </article>)}</section>
    </>}
    </div>
    <div hidden={section !== "timeline"}>
    {!allFields.length && <section className="feature-card"><h2>Your field timeline</h2><p>Add a field and save your first activity to start its history.</p><a className="btn-primary" href="#fields">Add a field</a></section>}
    {!!allFields.length && <section className="feature-card farm-timeline" aria-labelledby="farm-timeline-heading"><div className="farm-section-heading"><div><h2 id="farm-timeline-heading" tabIndex={-1}>Your field timeline</h2></div><label>Timeline field<select value={selectedTimeline} onChange={e => { setTimelineFieldId(e.target.value); setAllEvents(false); }}>{allFields.map(f => <option key={f.id} value={f.id}>{f.name}{f.archived ? " (archived)" : ""}</option>)}</select></label></div>
      <p>What happened in {selectedName}, newest first. Applications and lots use their latest saved version; earlier record captures stay visible.</p>
      {!events.length && <p>No dated events yet. Save a rice input record to start this field’s timeline.</p>}
      <ol className="farm-timeline-list">{(allEvents ? events : events.slice(0, 12)).map(event => <li key={event.id}><span className={`farm-timeline-dot ${event.kind}`} aria-hidden="true" /><div><time dateTime={event.date || undefined}>{prettyDate(event.date)}</time><h3>{event.title}</h3><p>{event.detail}</p>{event.recorded && <small>Recorded {new Date(event.recorded).toLocaleString()} · device time</small>}{event.date && event.date > today && event.kind !== "logistics" && <p className="farm-date-warning">This date is in the future. Check the original record.</p>}</div></li>)}</ol>
      {events.length > 12 && <button className="btn-ghost" type="button" aria-expanded={allEvents} onClick={() => setAllEvents(value => !value)}>{allEvents ? "Show recent events" : `Show all ${events.length} events`}</button>}
    </section>}
    </div>
    <div hidden={section !== "notebook"}>
    <div className="farm-section-heading"><h2>Record field work</h2>{store.fields.some(f => !f.archived) && <label>Choose a field<select value={selectedTimeline} onChange={e => setTimelineFieldId(e.target.value)}>{!store.fields.some(f => f.id === selectedTimeline && !f.archived) && <option value={selectedTimeline}>Select an active field</option>}{store.fields.filter(f => !f.archived).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}</div>
    {!store.fields.some(f => !f.archived) && <section className="feature-card"><p>Add or restore a field to record work in its notebook.</p><a href="#fields" className="btn-primary">Manage my fields</a></section>}
    {store.fields.some(f => f.id === selectedTimeline && !f.archived) && <FarmRegister key={selectedTimeline} field={store.fields.find(f => f.id === selectedTimeline)} />}
    </div>
    <section hidden={section !== "tools"}><div className="farm-section-heading"><h2>Sharing and backup</h2></div><div className="farm-tools-grid"><CooperativeOverview /><PortableWorkspace /></div></section>
    <p className="farm-today-footnote">{online ? "Saved records stay on this device." : "Offline · records stay on this device."} Use Location & backup to export them. Tasks update when you save or correct a record.</p>
  </main>;
}
