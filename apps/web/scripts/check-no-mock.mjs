// Fails when any file under src/ imports a mock data module (a path matching /lib\/mock/).
// The web app must only show data from the API.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const src = join(root, "src");
const IMPORT = /(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(c|m)?(t|j)sx?$/.test(name)) yield path;
  }
}

const offenders = [];
for (const file of files(src)) {
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(IMPORT)) {
    const spec = m[1] ?? m[2] ?? m[3];
    if (spec && /lib\/mock/.test(spec)) offenders.push(`${relative(root, file)}: imports "${spec}"`);
  }
}

if (offenders.length) {
  console.error("Mock data imports are not allowed in apps/web/src:\n" + offenders.map((o) => `  ${o}`).join("\n"));
  process.exit(1);
}
console.log("check-no-mock: no mock imports found.");
