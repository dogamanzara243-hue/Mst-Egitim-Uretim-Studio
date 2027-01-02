import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("advertisement migration enables RLS and restricts management to admins", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20270103100000_admin_ads.sql", import.meta.url), "utf8");
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /role\s*=\s*'admin'/i);
  assert.match(sql, /for insert/i);
  assert.match(sql, /for update/i);
  assert.match(sql, /for delete/i);
  assert.match(sql, /status\s*=\s*'published'/i);
});

test("advertisement URLs are constrained to HTTP or HTTPS", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20270103100000_admin_ads.sql", import.meta.url), "utf8");
  assert.match(sql, /image_url\s+text[^,]*https\?/i);
  assert.match(sql, /target_url\s+text[^,]*https\?/i);
});

test("advertisements can target multiple sidebar pages", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20270103100000_admin_ads.sql", import.meta.url), "utf8");
  assert.match(sql, /placements\s+text\[\]/i);
  assert.match(sql, /designStudio/);
  assert.match(sql, /designWorkshop/);
  assert.match(sql, /using gin \(placements\)/i);
});
