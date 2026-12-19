/**
 * Nitro bundles PGLite into the Vercel function as `_libs/electric-sql__pglite.mjs`
 * and then opens `./pglite.data` next to that file. The bundler does not copy the
 * data or wasm, so production throws ENOENT on `/var/task/_libs/pglite.data`.
 */
import { copyFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { projectRoot } from "./with-app-env.mjs";

const root = projectRoot();
const srcDir = join(root, "node_modules/@electric-sql/pglite/dist");
const destDir = join(root, ".vercel/output/functions/__server.func/_libs");
const files = ["pglite.data", "pglite.wasm", "initdb.wasm"];

if (!existsSync(destDir)) {
  console.error("[pglite] serverless output missing:", destDir);
  process.exit(1);
}

for (const name of files) {
  const from = join(srcDir, name);
  const to = join(destDir, name);
  if (!existsSync(from)) {
    console.error("[pglite] missing package file:", from);
    process.exit(1);
  }
  copyFileSync(from, to);
  console.log(`[pglite] ${name} ${statSync(to).size}`);
}
