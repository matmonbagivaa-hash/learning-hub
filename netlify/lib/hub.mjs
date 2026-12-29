// Children's progress and the parent's additions. A child is a nickname and a 4-digit code.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60 * 1000;
const MAX_IMAGE = 2_000_000; // base64 characters, about 1.5 MB
const GRADES = ["ד", "ו"];
const KINDS = ["app", "video", "image", "link"];
const TYPES = ["מבחן", "בוחן", "הערכה חלופית"];

const reply = (status, body) => ({ status, body });
const sha = (v) => createHash("sha256").update(String(v)).digest();
const same = (a, b) => timingSafeEqual(sha(a), sha(b));
const hashPin = (pin, salt) => scryptSync(pin, salt, 32).toString("hex");
const text = (v, max) => String(v ?? "").trim().slice(0, max);
const isId = (v) => typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v);

export function cleanNickname(value) {
  const name = text(value, 40).replace(/\s+/g, " ");
  return /^[\p{L}\p{N} _-]{2,20}$/u.test(name) ? name : null;
}

/** Keeps the best points of each item, and "done" once given. */
export function merge(saved = {}, sent = {}) {
  const out = { ...saved };
  for (const [id, value] of Object.entries(sent ?? {}).slice(0, 200)) {
    if (!isId(id)) continue;
    const points = Math.max(0, Math.min(1000, Math.floor(Number(value?.points)) || 0));
    out[id] = {
      points: Math.max(points, out[id]?.points ?? 0),
      done: !!(value?.done || out[id]?.done),
    };
  }
  return out;
}

export function score(progress) {
  const all = Object.values(progress);
  return {
    points: all.reduce((sum, p) => sum + p.points + (p.done ? 50 : 0), 0),
    done: all.filter((p) => p.done).length,
  };
}

async function locked(store, key) {
  const fail = await store.get(`fail/${key}`, { type: "json" });
  return !!fail && fail.n >= LOCK_AFTER && Date.now() - fail.at < LOCK_MS;
}
async function failed(store, key) {
  const fail = await store.get(`fail/${key}`, { type: "json" });
  const n = fail && Date.now() - fail.at < LOCK_MS ? fail.n + 1 : 1;
  await store.setJSON(`fail/${key}`, { n, at: Date.now() });
}

const emptyContent = () => ({ tests: {}, items: {} });
const content = async (store) => (await store.get("content", { type: "json" })) ?? emptyContent();

async function admin(input, store, env) {
  if (await locked(store, "admin")) return reply(429, { error: "locked" });
  if (!same(input.password, env.ADMIN_PASSWORD)) {
    await failed(store, "admin");
    return reply(401, { error: "denied" });
  }
  const data = await content(store);
  const { action } = input;

  if (action === "remove") {
    const name = cleanNickname(input.nickname);
    if (name && GRADES.includes(input.grade)) await store.delete(`kid/${input.grade}/${name}`);
  } else if (action === "saveTest") {
    const t = input.test ?? {};
    const id = isId(t.id) ? t.id : `t-${randomBytes(4).toString("hex")}`;
    const title = text(t.title, 80);
    if (!GRADES.includes(t.grade) || !title) return reply(400, { error: "invalid" });
    data.tests[id] = {
      id,
      grade: t.grade,
      subject: text(t.subject, 30),
      title,
      type: TYPES.includes(t.type) ? t.type : TYPES[0],
      date: /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : "",
      material: text(t.material, 600),
    };
  } else if (action === "addItem") {
    const item = input.item ?? {};
    let url = text(item.url, 500);
    if (!isId(input.testId) || !KINDS.includes(item.kind) || !text(item.title, 80))
      return reply(400, { error: "invalid" });
    if (input.image) {
      const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(input.image);
      if (!m || m[2].length > MAX_IMAGE) return reply(400, { error: "image" });
      const id = randomBytes(12).toString("hex");
      await store.setJSON(`img/${id}`, { type: m[1], data: m[2] });
      url = `/.netlify/functions/hub?img=${id}`;
    } else if (!/^https:\/\/[^\s"'<>]+$/.test(url)) {
      return reply(400, { error: "url" });
    }
    (data.items[input.testId] ??= []).push({
      id: `x-${randomBytes(6).toString("hex")}`,
      kind: item.kind,
      title: text(item.title, 80),
      url,
      added: new Date().toISOString().slice(0, 10),
    });
  } else if (action === "removeItem") {
    const list = data.items[input.testId] ?? [];
    const item = list.find((i) => i.id === input.itemId);
    const image = item && /\?img=([a-f0-9]{24})$/.exec(item.url);
    if (image) await store.delete(`img/${image[1]}`);
    data.items[input.testId] = list.filter((i) => i.id !== input.itemId);
  } else if (action !== "table") {
    return reply(400, { error: "invalid" });
  }
  if (["saveTest", "addItem", "removeItem"].includes(action)) await store.setJSON("content", data);

  const { blobs } = await store.list({ prefix: "kid/" });
  const kids = await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })));
  const rows = kids
    .filter(Boolean)
    .map((k) => ({
      nickname: k.nickname,
      grade: k.grade,
      character: k.character,
      updated: k.updated,
      progress: k.progress,
      ...score(k.progress),
    }))
    .sort((a, b) => b.points - a.points);
  return reply(200, { rows, content: data });
}

export async function handle(input, store, env) {
  const enabled = !!(env.CLASS_CODE && env.ADMIN_PASSWORD);
  const action = input?.action;
  if (action === "status") return reply(200, { enabled, content: await content(store) });
  if (!enabled) return reply(503, { error: "off" });
  if (["table", "remove", "saveTest", "addItem", "removeItem"].includes(action))
    return admin(input, store, env);
  if (action !== "login" && action !== "save") return reply(400, { error: "invalid" });

  const nickname = cleanNickname(input.nickname);
  const pin = String(input.pin ?? "");
  const grade = input.grade;
  if (!nickname || !/^\d{4}$/.test(pin) || !GRADES.includes(grade))
    return reply(400, { error: "invalid" });
  if (!same(input.code, env.CLASS_CODE)) return reply(401, { error: "code" });
  const key = `kid/${grade}/${nickname}`;
  if (await locked(store, key)) return reply(429, { error: "locked" });

  let kid = await store.get(key, { type: "json" });
  if (kid && !same(hashPin(pin, kid.salt), kid.hash)) {
    await failed(store, key);
    return reply(401, { error: "pin" });
  }
  if (!kid) {
    const salt = randomBytes(16).toString("hex");
    kid = { nickname, grade, salt, hash: hashPin(pin, salt), progress: {} };
  }
  if (isId(input.character)) kid.character = input.character;
  if (action === "save") kid.progress = merge(kid.progress, input.progress);
  kid.updated = new Date().toISOString();
  await store.setJSON(key, kid);
  return reply(200, { progress: kid.progress, character: kid.character, ...score(kid.progress) });
}
