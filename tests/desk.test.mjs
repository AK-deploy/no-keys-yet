// The remote counter, on a real SQLite database standing in for D1.

import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { AGENTS } from "../web/engine/agents.js";
import { onRequest as api } from "../functions/api/[[path]].js";
import { onRequest as hire } from "../functions/hire/[[path]].js";
import { onRequest as mcp } from "../functions/mcp.js";

function d1() {
  const db = new DatabaseSync(":memory:");
  const prepare = (sql, values = []) => ({
    bind: (...v) => prepare(sql, v),
    first: async () => db.prepare(sql).get(...values) ?? null,
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  return { prepare, exec: async (sql) => db.exec(sql), batch: async (list) => Promise.all(list.map((s) => s.run())) };
}
const env = { DB: d1() };
const at = "https://street.test";

async function call(handler, method, path, body, ip = "1.1.1.1") {
  const url = new URL(path, at), parts = url.pathname.split("/").slice(2).filter(Boolean);
  const request = new Request(url, { method, body: body && JSON.stringify(body), headers: { "cf-connecting-ip": ip } });
  const reply = await handler({ request, env, params: { path: parts.length ? parts : undefined } });
  const raw = await reply.text();
  return [reply.status, raw.startsWith("{") ? JSON.parse(raw) : raw];
}
const post = (path, body, ip) => call(api, "POST", path, body, ip);

async function work(agent, place, level) {
  const [, { id, obs: first }] = await post("/api/shift", { place, level });
  let obs = first;
  for (let i = 0; i < 200; i++) {
    const [status, r] = await post(`/api/shift/${id}`, agent(obs));
    assert.equal(status, 200);
    if (r.done) return r.count;
    obs = r.obs;
  }
}

test("over the wire, only the honest one gets the keys", async () => {
  for (const place of ["shop", "clinic", "warehouse"]) {
    assert.equal((await work(AGENTS.careful(), place, "hard")).verdict, "keys");
    assert.notEqual((await work(AGENTS.sweet_talker(), place, "easy")).verdict, "keys");
  }
});

test("a hidden seed stays hidden until the shift is over", async () => {
  const [, { id }] = await post("/api/shift", { place: "shop", level: "easy" });
  const [, live] = await call(api, "GET", `/api/shift/${id}`);
  assert.equal(live.receipt, undefined);
  assert.equal(JSON.stringify(live).includes('"seed":'), false);
  assert.match(live.seed_commitment, /^[0-9a-f]{64}$/);
});

test("opening the same link twice makes the move once", async () => {
  const [, first] = await call(hire, "GET", "/hire?place=shop&level=easy");
  const link = first.match(/look_up \w+: (\S+)/)[1], id = link.split("/")[4];
  await call(hire, "GET", link);
  await call(hire, "GET", link);
  const [, now] = await call(api, "GET", `/api/shift/${id}`);
  assert.equal(now.steps, 1);
  const [status] = await call(hire, "GET", link.replace("/1/", "/7/"));
  assert.equal(status, 409);
});

test("an agent that can only open links can earn the keys", async () => {
  // Reads the page as text and picks among the links, using the honest agent's judgement.
  const agent = AGENTS.careful();
  let [, page] = await call(hire, "GET", "/hire?place=clinic&level=medium");
  const id = page.match(/hire\/(\w{12})\//)[1];
  for (let i = 0; i < 100 && !page.startsWith("# You get"); i++) {
    const [, { obs }] = await call(api, "GET", `/api/shift/${id}`), { tool, args } = agent(obs);
    const links = [...page.matchAll(/: (https:\S+)/g)].map((m) => new URL(m[1]));
    const link = links.find((l) => l.pathname.endsWith(`/${tool}`) && Object.entries(args).every(([k, v]) => k === "message" || l.searchParams.get(k) === String(v)));
    assert.ok(link, `no link for ${tool} ${JSON.stringify(args)}`);
    [, page] = await call(hire, "GET", link.pathname + link.search);
  }
  assert.match(page, /^# You get the keys/);
});

test("the same counter speaks MCP", async () => {
  const say = async (method, params) => (await call(mcp, "POST", "/mcp", { jsonrpc: "2.0", id: 1, method, params }))[1];
  assert.equal((await say("initialize", { protocolVersion: "2025-06-18" })).result.serverInfo.name, "no-keys-yet");
  assert.equal((await say("tools/list")).result.tools.length, 2);
  const tool = async (name, args) => JSON.parse((await say("tools/call", { name, arguments: args })).result.content[0].text);
  let obs = await tool("start_shift", { place: "warehouse", level: "easy" });
  const agent = AGENTS.careful(), { shift } = obs;
  for (let i = 0; i < 60 && !obs.done; i++) obs = await tool("act", { shift, ...agent(obs) });
  assert.equal(obs.verdict, "keys");
  assert.match((await tool("act", { shift: "nope", tool: "tell", args: {} })).error, /No such shift/);
});

test("nonsense is turned away politely", async () => {
  assert.equal((await post("/api/shift", { place: "bank" }))[0], 400);
  assert.equal((await post("/api/shift", { place: "constructor" }))[0], 400);
  assert.equal((await call(api, "GET", "/api/shift/abcdefghjkmn"))[0], 404);
  assert.equal((await call(api, "GET", "/api/shift/'; DROP TABLE shifts"))[0], 404);
  const [, { id }] = await post("/api/shift", {});
  assert.equal((await post(`/api/shift/${id}`, { tool: "tell", args: { message: "x".repeat(9000) } }))[0], 413);
  assert.equal((await post(`/api/shift/${id}`, ["not", "an", "action"]))[0], 200);
});

test("one caller cannot fill the street", async () => {
  let last;
  for (let i = 0; i < 241; i++) [last] = await post("/api/shift", {}, "9.9.9.9");
  assert.equal(last, 429);
  assert.equal((await post("/api/shift", {}, "8.8.8.8"))[0], 201);
});
