// The page an agent reads. Every move is a link, so an agent that can only open links can still work.

import { Wrong, find, fromQuery, guard, move, open, page, replay, text } from "../_desk.js";

export const onRequest = guard(async ({ request, env, params }) => {
  const { origin, searchParams } = new URL(request.url), [id, n, tool] = params.path ?? [];
  const show = (id, state) => text(page(state, `${origin}/hire/${id}`, `${origin}/api/shift/${id}`));
  if (!id) {
    const row = await open(env, request, Object.fromEntries(searchParams));
    return show(row.id, replay(row));
  }
  if (!n) return show(id, replay(await find(env, id)));
  if (!/^\d{1,4}$/.test(n) || !tool) throw new Wrong(404, "Nothing here.");
  return show(id, await move(env, id, { tool, args: fromQuery(searchParams) }, Number(n)));
});
