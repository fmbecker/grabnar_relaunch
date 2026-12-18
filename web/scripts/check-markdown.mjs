/**
 * Checks the Markdown twins in dist/client after a build: one per page, no HTML left in them,
 * no empty file. Like check-map-style.mjs, this runs in CI – the converter in src/lib/markdown.ts
 * throws on unknown tags and block types, and this script makes sure it really ran over
 * everything that was built.
 */
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const ROOT = "dist/client";

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

const html = [];
const markdown = new Map();
for await (const path of walk(ROOT)) {
  if (path.endsWith("/index.html")) html.push(path);
  if (path.endsWith("/index.md")) markdown.set(path, await readFile(path, "utf8"));
}

const problems = [];

for (const page of html) {
  const twin = page.replace(/index\.html$/, "index.md");
  if (!markdown.has(twin)) problems.push(`${page}: keine Markdown-Fassung`);
}

for (const [path, body] of markdown) {
  // The converter leaves no tags behind; anything that looks like one means a gap in it.
  const tag = body.match(/<\/?[a-zA-Z][a-zA-Z0-9]*[\s/>]/);
  if (tag) problems.push(`${path}: HTML übrig (${tag[0].trim()})`);
  if (!/^[*#]/m.test(body)) problems.push(`${path}: keine Überschrift`);
  if (body.trim().length < 80) problems.push(`${path}: fast leer (${body.trim().length} Zeichen)`);
  if (!body.includes("Quelle: https://")) problems.push(`${path}: Quellenzeile fehlt`);
}

if (problems.length) {
  for (const p of problems) console.error(`FEHLER ${p}`);
  process.exit(1);
}
console.log(`${markdown.size} Markdown-Fassungen zu ${html.length} Seiten, keine Beanstandung.`);
