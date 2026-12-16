// SSR integration check when an interactive browser is unavailable.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { WorkspaceProvider } = await server.ssrLoadModule("/src/lib/WorkspaceStore.jsx");
  const { default: RiceDay60 } = await server.ssrLoadModule("/src/pages/RiceDay60.jsx");
  const { newHarvestDraft, newHarvestLot, createHarvestSnapshot } = await server.ssrLoadModule("/src/lib/riceHarvest.js");
  const { parseWorkspace, WORKSPACE_KEY } = await server.ssrLoadModule("/src/lib/workspaceBackup.js");
  const data = parseWorkspace(readFileSync(new URL("../../.gsd/browser-fixtures/rice-day60-workspace.json", import.meta.url), "utf8"));
  const lot = { ...newHarvestLot("lot1"), reference: "Render-test lot", date: "2026-12-10", measurementDate: "2026-12-11", coverage: "Whole plot pass 1", method: "whole_plot",
    gross: "1100", tare: "100", basis: "paddy", scaleId: "S1", scaleCheck: "C1", weightEvidence: "W1", observerId: "A1" };
  const draft = { ...newHarvestDraft(), snapshotId: data.riceDay60[0].id, observerId: "A1", status: "complete", completionDate: "2026-12-11",
    harvestedArea: "1.5", areaMethod: "measured", areaEvidence: "A1", lots: [lot] };
  data.riceHarvests = [createHarvestSnapshot(draft, data.riceDay60, [], "harvest-render-test", new Date("2026-12-16T12:00:00"))];
  data.riceHarvestDraft = draft;
  const raw = JSON.stringify(data);
  assert.equal(parseWorkspace(raw).riceHarvests.length, 1);
  globalThis.window = { localStorage: { getItem: key => key === WORKSPACE_KEY ? raw : null } };
  const html = renderToStaticMarkup(React.createElement(WorkspaceProvider, null, React.createElement(RiceDay60)));
  for (const value of ["Linked rice harvest", "Day-60 browser test plot", "Render-test lot", "Saved linked harvests (1)", "harvest-render-test", "Standardized validation yield is unavailable", "1,000", "Save linked harvest record"]) {
    assert.ok(html.includes(value), `Missing rendered content: ${value}`);
  }
  assert.ok(html.includes('value="1100"'));
  assert.ok(html.includes('value="100"'));
  console.log("PASS: actual workspace provider + rice page render restored input snapshots, linked harvest history, lot draft, calculated observed mass and withheld standardized yield.");
} finally {
  delete globalThis.window;
  await server.close();
}
