import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { writeOfflineShell } from "../../build/offlineShell.js";

const template = readFileSync(new URL("../../public/workspace-sw.js", import.meta.url), "utf8");
test("offline build caches every emitted asset and changes identity with code changes", () => {
  const dir = mkdtempSync(join(tmpdir(), "rice-offline-"));
  try {
    mkdirSync(join(dir, "assets")); writeFileSync(join(dir, "index.html"), "<script src='/assets/main.js'></script>");
    writeFileSync(join(dir, "assets/main.js"), "main"); writeFileSync(join(dir, "assets/rice.js"), "rice");
    const initial = writeOfflineShell(dir, template);
    assert.deepEqual(initial.urls, ["/", "/index.html", "/assets/main.js", "/assets/rice.js"]);
    assert.equal(writeOfflineShell(dir, template).cache, initial.cache);
    writeFileSync(join(dir, "assets/rice.js"), "rice changed");
    assert.notEqual(writeOfflineShell(dir, template).cache, initial.cache);
    const source = readFileSync(join(dir, "workspace-sw.js"), "utf8");
    assert.ok(source.includes("const PRODUCTION_SHELL = true;"));
    assert.ok(!initial.urls.some(url => url.startsWith("/api")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("production worker serves cached HTML and scripts without network, bypassing APIs", async () => {
  const handlers = {}; let fetches = 0;
  const cached = { ok: true };
  const cache = { match: async (key, options) => {
    assert.equal(options.ignoreVary, true, "module requests differ from precache requests under Vary: Origin");
    return key === "/index.html" || key.url?.endsWith("/assets/main.js") ? cached : null;
  } };
  vm.runInNewContext(template.replace("const PRODUCTION_SHELL = false;", "const PRODUCTION_SHELL = true;"), {
    self: { addEventListener: (name, fn) => { handlers[name] = fn; }, location: { origin: "https://test.local" } },
    caches: { open: async () => cache, match: async () => null }, URL,
    fetch: async () => { fetches++; throw new Error("offline"); }, Response,
  });
  for (const [path, destination, mode] of [["/", "document", "navigate"], ["/assets/main.js", "script", "cors"]]) {
    let result;
    handlers.fetch({ request: { url: `https://test.local${path}`, method: "GET", destination, mode }, respondWith: p => { result = p; } });
    assert.equal(await result, cached);
  }
  let intercepted = false;
  handlers.fetch({ request: { url: "https://test.local/api/predict", method: "GET", destination: "document" }, respondWith: () => { intercepted = true; } });
  assert.equal(intercepted, false); assert.equal(fetches, 0);
});
