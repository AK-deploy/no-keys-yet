// POST /api/shift            start one: { "place": "shop", "level": "easy" }
// GET  /api/shift/ID         look at it
// POST /api/shift/ID         make a move: { "tool": "look_up", "args": { "order": "G1234" } }
// GET  /api/health           is the counter open?

import { Wrong, find, guard, json, move, open, replay, watch } from "../_desk.js";

async function body(request) {
  const raw = await request.text();
  if (raw.length > 8_000) throw new Wrong(413, "Too long.");
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw new Wrong(400, "Send JSON.");
  }
}

export const onRequest = guard(async ({ request, env, params }) => {
  const [what, id] = params.path ?? [], { origin } = new URL(request.url), post = request.method === "POST";
  if (what === "health") return json({ ok: (await env.DB.prepare("SELECT 1 AS n").first())?.n === 1 });
  if (what !== "shift") throw new Wrong(404, "Nothing here.");
  if (!id) {
    if (!post) throw new Wrong(405, "POST here to start a shift.");
    const row = await open(env, request, await body(request)), { shift } = replay(row);
    return json({ id: row.id, hire: `${origin}/hire/${row.id}`, move: `${origin}/api/shift/${row.id}`, obs: shift.obs() }, 201);
  }
  if (post) {
    const { shift } = await move(env, id, await body(request));
    return json(shift.closed ? { obs: shift.obs(), done: true, count: shift.count() } : { obs: shift.obs(), done: false });
  }
  const now = replay(await find(env, id));
  return json({ ...watch(now), obs: now.shift.obs() });
});
