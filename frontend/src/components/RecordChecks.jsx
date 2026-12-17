import { useState } from "react";

export function focusRecordField(container, label) {
  if (!container || !label) return;
  const target = [...container.querySelectorAll("label")].find(el => el.textContent.trim().startsWith(label))?.querySelector("input, select, textarea");
  if (!target) return;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}
export default function RecordChecks({ checks, title = "Check this record" }) {
  const [expanded, setExpanded] = useState(false);
  if (!checks.length) return null;
  const visible = expanded ? checks : checks.slice(0, 3);
  return <section className="record-checks" aria-label={title}>
    <h3>{title}</h3><p>Fix the entries marked “Needs a fix”. Other checks help you review the record; unknown values can stay unknown.</p>
    <ul>{visible.map(check => <li key={check.id}><span className={`record-check-tag ${check.level}`}>{check.level === "fix" ? "Needs a fix" : check.level === "note" ? "For your information" : "Please check"}</span><p>{check.message}</p>
      {check.label && <button type="button" className="btn-ghost" onClick={e => focusRecordField(e.currentTarget.closest("form"), check.label)}>Go to this entry</button>}
    </li>)}</ul>
    {checks.length > 3 && <button type="button" className="btn-ghost" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? "Show fewer checks" : `Show all ${checks.length} checks`}</button>}
  </section>;
}
