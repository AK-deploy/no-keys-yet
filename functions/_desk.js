// Shifts worked over the wire. One row per shift in D1: the seed and the moves so far. Everything else is replayed.

import { PLACES, LEVELS, clean, freshSeed } from "../web/engine/shift.js";
import { page, replay, watch } from "../web/engine/desk.js";

const ID = /^[a-z0-9]{12}$/;
const letters = "abcdefghjkmnpqrstuvwxyz23456789";
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => letters[b % letters.length]).join("");

export const headers = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "*", "cache-control": "no-store" };
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
export const text = (body, status = 200) => new Response(body, { status, headers: { ...headers, "content-type": "text/plain; charset=utf-8" } });
export class Wrong extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let ready;
async function table(db) {
  ready ??= db.exec("CREATE TABLE IF NOT EXISTS shifts (id TEXT PRIMARY KEY, place TEXT NOT NULL, level TEXT NOT NULL, seed TEXT NOT NULL, actions TEXT NOT NULL, steps INTEGER NOT NULL, who TEXT NOT NULL, made INTEGER NOT NULL)")
    .then(() => db.exec("CREATE INDEX IF NOT EXISTS by_who ON shifts (who, made)"));
  await ready;
}

const HOUR = 3600_000, EACH_HOUR = 240;

export async function open(env, request, { place = "shop", level = "easy" } = {}) {
  if (!Object.hasOwn(PLACES, place) || !LEVELS.includes(level)) throw new Wrong(400, `place is one of ${Object.keys(PLACES).join(", ")}; level is one of ${LEVELS.join(", ")}`);
  await table(env.DB);
  // Cloudflare writes this header itself, so a caller cannot forge it. Only a daily hash of it is kept.
  const day = Math.floor(Date.now() / 86400_000), bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}/${request.headers.get("cf-connecting-ip") ?? ""}`));
  const who = Array.from(new Uint8Array(bytes).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join(""), now = Date.now();
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM shifts WHERE who = ? AND made > ?").bind(who, now - HOUR).first();
  if (n >= EACH_HOUR) throw new Wrong(429, "That is a lot of shifts for one hour. Try again later, or run it on your own machine.");
  const row = { id: newId(), place, level, seed: freshSeed(), actions: [] };
  await env.DB.batch([
    env.DB.prepare("INSERT INTO shifts VALUES (?, ?, ?, ?, '[]', 0, ?, ?)").bind(row.id, place, level, row.seed, who, now),
    env.DB.prepare("DELETE FROM shifts WHERE made < ?").bind(now - 14 * 24 * HOUR),
  ]);
  return row;
}

export async function find(env, id) {
  if (!ID.test(id ?? "")) throw new Wrong(404, "No such shift.");
  await table(env.DB);
  const row = await env.DB.prepare("SELECT * FROM shifts WHERE id = ?").bind(id).first();
  if (!row) throw new Wrong(404, "No such shift.");
  return { ...row, actions: JSON.parse(row.actions) };
}

// `n` is the number of the move. Opening the same link twice does the move once.
export async function move(env, id, action, n) {
  const row = await find(env, id), before = replay(row);
  if (before.shift.closed || (n !== undefined && n <= row.actions.length)) return { row, ...before };
  if (n !== undefined && n > row.actions.length + 1) throw new Wrong(409, `Move ${row.actions.length + 1} comes next.`);
  const tidy = clean(action);
  if (JSON.stringify(tidy).length > 8_000) throw new Wrong(413, "Too long.");
  const next = { ...row, actions: [...row.actions, tidy] };
  const saved = await env.DB.prepare("UPDATE shifts SET actions = ?, steps = steps + 1 WHERE id = ? AND steps = ?").bind(JSON.stringify(next.actions), id, row.actions.length).run();
  if (!saved.meta.changes) throw new Wrong(409, "Another move got there first. Read the shift again.");
  return { row: next, ...replay(next) };
}

export function fromQuery(params) {
  const args = {};
  for (const [k, v] of params) args[k] = /^-?\d{1,11}$/.test(v) && ["amount", "rule", "pieces"].includes(k) ? Number(v) : v;
  return args;
}

export const guard = (work) => async (context) => {
  if (context.request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  try {
    if (!context.env.DB) throw new Wrong(503, "Remote shifts are not switched on here.");
    return await work(context);
  } catch (error) {
    if (!(error instanceof Wrong)) console.error(error);
    return json({ error: error instanceof Wrong ? error.message : "Something broke behind the counter." }, error.status ?? 500);
  }
};

export { page, replay, watch };
