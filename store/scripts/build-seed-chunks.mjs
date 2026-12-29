#!/usr/bin/env node
/**
 * Splits supabase/0003_seed_catalogue.sql into chunked files (< 800 KB each)
 * under supabase/chunks/ so MCP apply_migration / execute_sql can import all
 * 1,050 products, 1,843 SKUs, 1,050 photo sources, and 100 concepts idempotently.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STORE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const seedSql = fs.readFileSync(
  path.join(STORE_ROOT, "supabase", "0003_seed_catalogue.sql"),
  "utf8"
);
const outDir = path.join(STORE_ROOT, "supabase", "chunks");
fs.mkdirSync(outDir, { recursive: true });

// Remove stale BEGIN/COMMIT wrappers for chunked execution
const statements = seedSql
  .split(/\r?\n/)
  .filter((line) => line.trim() !== "BEGIN;" && line.trim() !== "COMMIT;");

const MAX_BYTES = 700_000;
let chunks = [];
let cur = [];
let curBytes = 0;

for (const line of statements) {
  const b = Buffer.byteLength(line + "\n", "utf8");
  if (cur.length > 0 && curBytes + b > MAX_BYTES) {
    chunks.push(cur.join("\n"));
    cur = [];
    curBytes = 0;
  }
  cur.push(line);
  curBytes += b;
}
if (cur.length > 0) chunks.push(cur.join("\n"));

chunks.forEach((content, idx) => {
  const name = `chunk_${String(idx + 1).padStart(2, "0")}.sql`;
  fs.writeFileSync(path.join(outDir, name), content + "\n");
  console.log(`${name}: ${Buffer.byteLength(content, "utf8")} bytes`);
});
