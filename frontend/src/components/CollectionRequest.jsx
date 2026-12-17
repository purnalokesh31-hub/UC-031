import { useState } from "react";

// Navigation never overwrites a draft. The farmer explicitly chooses to open it.
export default function CollectionRequest({ request, name, hasDraft, onOpen }) {
  const [handled, setHandled] = useState(null);
  if (!request || handled === request.id) return null;
  return <section className="collection-request" aria-label="Open requested farm record"><h3>Continue with {name}</h3>
    <p>{hasDraft ? "There is already a draft in this form. Opening the requested record replaces that draft. Save your current record first if you need to keep it." : "Open the record selected from Today on my farm. Earlier saved records stay unchanged."}</p>
    <div className="feature-actions"><button type="button" className="btn-primary" onClick={() => { onOpen(); setHandled(request.id); }}>Open requested record</button><button type="button" className="btn-ghost" onClick={() => setHandled(request.id)}>Keep current draft</button></div>
  </section>;
}
