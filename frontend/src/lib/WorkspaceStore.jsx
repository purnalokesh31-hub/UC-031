import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { WORKSPACE_KEY as KEY, MAX_BACKUP_BYTES, emptyWorkspace, parseWorkspace, readWorkspace, persistRestoration } from "./workspaceBackup";
const Context = createContext(null);
export const newId = () => crypto.randomUUID();
export const toHectares = (area, unit) => Number(area) / (unit === "acre" ? 2.471053814671653 : 1);
export function downloadJSON(value, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function WorkspaceProvider({ children }) {
  const [initial] = useState(() => {
    try { return readWorkspace(window.localStorage); }
    catch { return { data: emptyWorkspace(), error: "Browser storage is unavailable. Export your work before leaving.", raw: null }; }
  });
  const [workspaceRevision, setWorkspaceRevision] = useState(0);
  const [recoveryRaw, setRecoveryRaw] = useState(initial.raw);
  const blockedWrites = useRef(Boolean(initial.error));
  const [store, setStore] = useState(initial.data);
  const [storageError, setStorageError] = useState(initial.error);
  const [online, setOnline] = useState(navigator.onLine);
  const [offlineStatus, setOfflineStatus] = useState(() => window.cropguardOfflineStatus || "Preparing offline screens…");
  const [restoreRequest, setRestoreRequest] = useState(null);
  const [collectionRequest, setCollectionRequest] = useState(null);
  const openCollection = useCallback(request => {
    setCollectionRequest({ ...request, id: newId() });
    window.location.hash = "rice";
  }, []);
  const [savedAt, setSavedAt] = useState(null);
  const [location, setLocation] = useState({ status: "locating", coordinates: null, accuracy: null });
  const locationRequest = useRef(0);
  const currentStore = useRef(initial.data);
  const failedSave = useRef(Boolean(initial.error));
  const requestLocation = useCallback(() => {
    const request = ++locationRequest.current;
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocation({ status: "unavailable", coordinates: null, accuracy: null });
      return;
    }
    setLocation(current => ({ ...current, status: "locating" }));
    try {
      navigator.geolocation.getCurrentPosition(position => {
        if (request !== locationRequest.current) return;
        const { latitude, longitude, accuracy } = position.coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
            latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
          setLocation({ status: "unavailable", coordinates: null, accuracy: null });
          return;
        }
        setLocation({ status: "ready", coordinates: { latitude, longitude }, accuracy: Number.isFinite(accuracy) ? accuracy : null });
      }, error => {
        if (request !== locationRequest.current) return;
        setLocation({ status: error.code === 1 ? "denied" : "unavailable", coordinates: null, accuracy: null });
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 });
    } catch {
      if (request === locationRequest.current) setLocation({ status: "unavailable", coordinates: null, accuracy: null });
    }
  }, []);
  useEffect(() => {
    const changed = event => setOfflineStatus(event.detail);
    window.addEventListener("cropguard-offline-status", changed);
    setOfflineStatus(window.cropguardOfflineStatus || "Preparing offline screens…");
    return () => window.removeEventListener("cropguard-offline-status", changed);
  }, []);
  useEffect(() => {
    requestLocation();
    return () => { locationRequest.current += 1; };
  }, [requestLocation]);
  const update = useCallback(change => {
    let current = currentStore.current;
    // Merge against the latest persisted records when another tab has written.
    if (!failedSave.current) {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw !== null) current = parseWorkspace(raw);
      } catch { /* Keep the in-memory workspace if storage becomes unavailable. */ }
    }
    const next = { ...current, ...change(current) };
    currentStore.current = next;
    setStore(next);
    if (blockedWrites.current) return; // Only a successful explicit restore unlocks saving.
    try {
      localStorage.setItem(KEY, JSON.stringify(next)); failedSave.current = false;
      setStorageError(null); setSavedAt(new Date());
    } catch {
      failedSave.current = true;
      setStorageError("This device could not save your changes. Export a backup before closing the page; browser storage may be full or disabled.");
    }
  }, []);
  useEffect(() => {
    const synchronize = event => {
      if (event.key !== KEY || !event.newValue || failedSave.current) return;
      try {
        const next = parseWorkspace(event.newValue);
        currentStore.current = next; setStore(next);
      } catch { /* Ignore malformed events without discarding local work. */ }
    };
    window.addEventListener("storage", synchronize);
    return () => window.removeEventListener("storage", synchronize);
  }, []);
  useEffect(() => {
    const connected = () => setOnline(navigator.onLine);
    window.addEventListener("online", connected); window.addEventListener("offline", connected);
    return () => { window.removeEventListener("online", connected); window.removeEventListener("offline", connected); };
  }, []);
  const restore = useCallback(draft => {
    update(() => ({ draft })); setRestoreRequest({ id: newId(), draft }); window.location.hash = "dashboard";
  }, [update]);
  const importBackup = useCallback(rawText => {
    try {
      const { data, previous } = persistRestoration(localStorage, rawText);
      currentStore.current = data;
      blockedWrites.current = false;
      failedSave.current = false;
      setStore(data);
      setRecoveryRaw(previous);
      setStorageError(null);
      setSavedAt(new Date());
      setRestoreRequest(null);
      setCollectionRequest(null);
      // Remount forms/results so a pre-import draft cannot overwrite the restore.
      setWorkspaceRevision(value => value + 1);
      return { success: true, count: { fields: data.fields.length, history: data.history.length, harvests: data.harvests.length, rice: data.riceDay60.length, riceHarvests: data.riceHarvests.length } };
    } catch (err) {
      return { success: false, error: err.message || "Could not parse JSON backup file." };
    }
  }, []);
  return <Context.Provider value={{ store, update, online, offlineStatus, restore, restoreRequest, collectionRequest, openCollection, storageError, savedAt, location, requestLocation, importBackup, workspaceRevision, recoveryRaw }}>
    {children}
  </Context.Provider>;
}
export const useWorkspace = () => useContext(Context);

export function WorkspaceStatus() {
  const { online, offlineStatus, storageError, savedAt, store, location, requestLocation, importBackup, recoveryRaw } = useWorkspace();
  const fileInputRef = useRef(null);
  const [importStatus, setImportStatus] = useState(null);
  const [pendingBackup, setPendingBackup] = useState(null);
  const [pastedBackup, setPastedBackup] = useState("");
  const locationMessage = {
    locating: "Finding your location…",
    ready: "Location ready for new fields",
    denied: "Location blocked · enter coordinates in My fields",
    unavailable: "Location unavailable · enter coordinates in My fields",
  }[location.status];

  const reviewBackup = raw => {
    setPendingBackup(null); setImportStatus(null);
    try {
      const data = parseWorkspace(raw);
      setPendingBackup({ raw, data });
    } catch (error) { setImportStatus(`Import failed: ${error.message}`); }
  };
  const handleFileChange = event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setPendingBackup(null); setImportStatus(null);
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) { setImportStatus("Import failed: maximum backup size is 10 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => reviewBackup(reader.result);
    reader.onerror = () => setImportStatus("Import failed: the file could not be read. Try selecting it again.");
    reader.onabort = () => setImportStatus("Import cancelled. Existing records were preserved.");
    reader.readAsText(file);
  };
  const confirmRestore = () => {
    const result = importBackup(pendingBackup.raw);
    if (result.success) {
      setImportStatus(`Restored and saved: ${result.count.fields} fields, ${result.count.history} analyses, ${result.count.harvests} harvest logs, ${result.count.rice} day-60 rice snapshots, ${result.count.riceHarvests} linked rice harvest records.`);
      setPendingBackup(null);
    } else setImportStatus(`Import failed: ${result.error}. Current records were preserved.`);
  };
  const exportPrevious = () => {
    const url = URL.createObjectURL(new Blob([recoveryRaw], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "cropguard-previous-workspace.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <aside className="workspace-save-status" aria-live="polite">
    <span>{storageError ? "Changes are in memory · export before closing" : !online ? "Offline · drafts remain on this device. Reconnect, then select Analyze yield." : savedAt ? "Saved on this device" : "Workspace stored on this device"}</span>
    <details className="workspace-utilities" id="workspace-backup-panel"><summary>Location & backup</summary><div className="workspace-backup-controls">
      <span className="workspace-location-status" role="status">{locationMessage}{["denied", "unavailable"].includes(location.status) && <button type="button" onClick={requestLocation}>Try again</button>}</span>
      <span role="status">{offlineStatus}</span>
      <button type="button" onClick={() => downloadJSON(store, "cropguard-workspace-backup.json")}>Export backup</button>
      <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: "none" }} onChange={handleFileChange} />
      <button type="button" onClick={() => fileInputRef.current?.click()}>Import backup</button>
      <details><summary>Restore from pasted JSON</summary>
        <p>If file selection is unavailable, paste the contents of your exported workspace backup.</p>
        <label>Backup JSON<textarea value={pastedBackup} onChange={event => setPastedBackup(event.target.value)} /></label>
        <button type="button" onClick={() => reviewBackup(pastedBackup)}>Review pasted backup</button>
      </details>
      {recoveryRaw !== null && <button type="button" onClick={exportPrevious}>Export previous saved data</button>}
      {pendingBackup && <section aria-label="Review backup restoration">
        <p>Backup contains {pendingBackup.data.fields.length} fields, {pendingBackup.data.history.length} analyses, {pendingBackup.data.harvests.length} harvest logs, {pendingBackup.data.riceDay60.length} day-60 rice snapshots and {pendingBackup.data.riceHarvests.length} linked rice harvest records. Restoring replaces this device's workspace and drafts. The previous saved data will be preserved for export.</p>
        <button type="button" onClick={confirmRestore}>Restore backup</button>
        <button type="button" onClick={() => setPendingBackup(null)}>Cancel restore</button>
      </section>}
      {importStatus && <span className="workspace-import-status" role="status">{importStatus}</span>}
    </div></details>
    {storageError && <p role="alert">{storageError}</p>}
  </aside>;
}
