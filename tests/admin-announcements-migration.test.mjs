import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("announcement migration enables row-level security and limits writes to administrators", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20270102150000_admin_announcements.sql", import.meta.url), "utf8");
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /auth\.uid\(\)/i);
  assert.match(sql, /studio_profiles/i);
  assert.match(sql, /role\s*=\s*'admin'/i);
  assert.match(sql, /for insert/i);
  assert.match(sql, /for update/i);
  assert.match(sql, /for delete/i);
});

test("published announcements are readable while drafts remain admin-only", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20270102150000_admin_announcements.sql", import.meta.url), "utf8");
  assert.match(sql, /status\s*=\s*'published'/i);
  assert.match(sql, /for select/i);
});
