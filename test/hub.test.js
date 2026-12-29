import assert from "node:assert/strict";
import { test } from "node:test";

import { handle, merge } from "../netlify/lib/hub.mjs";

const env = { CLASS_CODE: "class", ADMIN_PASSWORD: "admin" };
function memory() {
  const m = new Map();
  return {
    get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : null),
    setJSON: async (k, v) => void m.set(k, JSON.stringify(v)),
    delete: async (k) => void m.delete(k),
    list: async ({ prefix }) => ({
      blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
    }),
  };
}
const kid = { action: "login", code: "class", grade: "ד", nickname: "נמר", pin: "1234" };

test("off until both secrets are set", async () => {
  assert.equal((await handle(kid, memory(), {})).status, 503);
});

test("sign in, keep the best score, refuse a wrong code and lock", async () => {
  const s = memory();
  assert.equal((await handle(kid, s, env)).status, 200);
  await handle({ ...kid, action: "save", progress: { "math-6": { points: 30, done: true } } }, s, env);
  const r = await handle({ ...kid, action: "save", progress: { "math-6": { points: 5 } } }, s, env);
  assert.equal(r.body.points, 80);
  assert.equal((await handle({ ...kid, code: "no" }, s, env)).status, 401);
  for (let i = 0; i < 5; i++) await handle({ ...kid, pin: "0000" }, s, env);
  assert.equal((await handle(kid, s, env)).status, 429);
});

test("only the parent edits content, and only safe addresses", async () => {
  const s = memory();
  const add = { action: "addItem", testId: "geo-6", item: { kind: "video", title: "v", url: "https://youtu.be/x" } };
  assert.equal((await handle({ ...add, password: "no" }, s, env)).status, 401);
  const bad = { ...add, password: "admin", item: { ...add.item, url: "javascript:alert(1)" } };
  assert.equal((await handle(bad, s, env)).status, 400);
  const ok = await handle({ ...add, password: "admin" }, s, env);
  assert.equal(ok.body.content.items["geo-6"].length, 1);
  assert.match(ok.body.content.items["geo-6"][0].added, /^\d{4}-/);
  const t = await handle({ action: "saveTest", password: "admin", test: { grade: "ו", subject: "מדעים", title: "x", type: "בוחן" } }, s, env);
  assert.equal(Object.values(t.body.content.tests)[0].type, "בוחן");
  const svg = { ...add, password: "admin", image: "data:image/svg+xml;base64,AA==" };
  assert.equal((await handle(svg, s, env)).status, 400);
});

test("bad ids and huge points are not stored", () => {
  assert.deepEqual(merge({}, { "../x": { points: 1 }, a: { points: 1e9 } }), { a: { points: 1000, done: false } });
});
