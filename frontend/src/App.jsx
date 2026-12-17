import { Component, useEffect, useState, lazy, Suspense } from "react";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const FarmToday = lazy(() => import("./pages/FarmToday"));
const About = lazy(() => import("./pages/About"));
const DiseaseScan = lazy(() => import("./pages/DiseaseScan"));
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { WorkspaceStatus, useWorkspace } from "./lib/WorkspaceStore";
const FieldNotebook = lazy(() => import("./pages/FieldNotebook"));
const AnalysisHistory = lazy(() => import("./pages/AnalysisHistory"));
const ResearchDashboard = lazy(() => import("./pages/ResearchDashboard"));
const RiceDay60 = lazy(() => import("./pages/RiceDay60"));

const PAGES = ["today", "dashboard", "disease", "about", "fields", "history", "research", "rice"];
const readPage = () => PAGES.includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : "today";

class ScreenBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <section className="page-content feature-card" role="alert">
      <h1>This screen could not be opened</h1>
      <p>It may not be saved for offline use yet. Your saved fields and drafts are preserved. You can use another visited screen, or reconnect and reload.</p>
      <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Reload this screen</button>
    </section>;
    return this.props.children;
  }
}

export default function App() {
  const { workspaceRevision } = useWorkspace();
  const [page, updatePage] = useState(readPage);
  const [visited, setVisited] = useState(() => new Set([readPage()]));
  useEffect(() => {
    const onNavigation = () => {
      const next = readPage();
      setVisited(current => new Set([...current, next]));
      updatePage(next);
      window.scrollTo({ top: 0, behavior: "instant" });
      document.getElementById("app-content")?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", onNavigation);
    return () => window.removeEventListener("hashchange", onNavigation);
  }, []);
  const setPage = next => { window.location.hash = next; };
  return (
    <div className="app-shell">
      <button className="skip-link" onClick={() => document.getElementById("app-content")?.focus()}>Skip to content</button>
      <Navbar page={page} setPage={setPage} />
      <WorkspaceStatus />
      <div key={workspaceRevision} id="app-content" tabIndex={-1} className="app-content">
        <Suspense fallback={<p className="page-content" role="status">Loading…</p>}>
          {visited.has("today") && <div hidden={page !== "today"} className={`page-slide-panel ${page === "today" ? "active-page" : ""}`}><ScreenBoundary><FarmToday /></ScreenBoundary></div>}
          {visited.has("dashboard") && <div hidden={page !== "dashboard"} className={`page-slide-panel ${page === "dashboard" ? "active-page" : ""}`}><ScreenBoundary><Dashboard active={page === "dashboard"} /></ScreenBoundary></div>}
          {visited.has("disease") && <div hidden={page !== "disease"} className={`page-content scan-page page-slide-panel ${page === "disease" ? "active-page" : ""}`}><ScreenBoundary><DiseaseScan /></ScreenBoundary></div>}
          {visited.has("fields") && <div hidden={page !== "fields"} className={`page-slide-panel ${page === "fields" ? "active-page" : ""}`}><ScreenBoundary><FieldNotebook /></ScreenBoundary></div>}
          {visited.has("rice") && <div hidden={page !== "rice"} className={`page-slide-panel ${page === "rice" ? "active-page" : ""}`}><ScreenBoundary><RiceDay60 /></ScreenBoundary></div>}
          {visited.has("history") && <div hidden={page !== "history"} className={`page-slide-panel ${page === "history" ? "active-page" : ""}`}><ScreenBoundary><AnalysisHistory /></ScreenBoundary></div>}
          {visited.has("research") && <div hidden={page !== "research"} className={`page-slide-panel ${page === "research" ? "active-page" : ""}`}><ScreenBoundary><ResearchDashboard /></ScreenBoundary></div>}
          {visited.has("about") && <div hidden={page !== "about"} className={`page-slide-panel ${page === "about" ? "active-page" : ""}`}><ScreenBoundary><About /></ScreenBoundary></div>}
        </Suspense>
      </div>
      <Footer setPage={setPage} />
    </div>
  );
}
