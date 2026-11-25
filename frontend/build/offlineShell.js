import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

export function writeOfflineShell(outDir, template) {
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
  const assets = walk(join(outDir, "assets")).sort();
  const hash = createHash("sha256").update(template).update(readFileSync(join(outDir, "index.html")));
  for (const file of assets) hash.update(relative(outDir, file).replaceAll("\\", "/")).update(readFileSync(file));
  const cache = `cropguard-shell-${hash.digest("hex").slice(0, 16)}`;
  const urls = ["/", "/index.html", ...assets.map(file => `/${relative(outDir, file).replaceAll("\\", "/")}`)];
  if (!template.includes('const CACHE = "cropguard-shell-v1";') || !template.includes('const PRECACHE = ["/", "/index.html"];')) throw new Error("Offline shell template changed; update build integration");
  const source = template.replace('const CACHE = "cropguard-shell-v1";', `const CACHE = ${JSON.stringify(cache)};`)
    .replace('const PRECACHE = ["/", "/index.html"];', `const PRECACHE = ${JSON.stringify(urls)};`)
    .replace("const PRODUCTION_SHELL = false;", "const PRODUCTION_SHELL = true;");
  writeFileSync(join(outDir, "workspace-sw.js"), source);
  return { cache, urls };
}
