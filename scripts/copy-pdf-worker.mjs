// Copies the pdf.js worker into public/ so the browser can load it from this site (runs after npm install).
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
try {
  const pkg = dirname(require.resolve("pdfjs-dist/package.json"));
  const src = join(pkg, "legacy", "build", "pdf.worker.min.mjs");
  if (!existsSync("public")) mkdirSync("public");
  copyFileSync(src, join("public", "pdf.worker.min.mjs"));
  console.log("[yomu] copied pdf.js worker to public/pdf.worker.min.mjs");
} catch (e) {
  console.warn("[yomu] could not copy the pdf.js worker; PDF upload will not work until it is in public/", e?.message ?? e);
}
