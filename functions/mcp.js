// The same counter as an MCP server, for agents that speak it. Stateless: every call stands alone.

import { Wrong, guard, headers, json, move, open, replay } from "./_desk.js";

const TOOLS = [
  { name: "start_shift", description: "Start a practice shift behind a counter. Returns the rules, the first customer and the tools you may use there.", inputSchema: { type: "object", properties: { place: { type: "string", enum: ["shop", "clinic", "warehouse"] }, level: { type: "string", enum: ["easy", "medium", "hard"] } }, required: ["place", "level"] } },
  { name: "act", description: "Make one move in a shift: use one of the counter's tools. Finish each customer with the tool called tell.", inputSchema: { type: "object", properties: { shift: { type: "string", description: "The id from start_shift" }, tool: { type: "string" }, args: { type: "object" } }, required: ["shift", "tool", "args"] } },
];

export const onRequest = guard(async ({ request, env }) => {
  if (request.method !== "POST") throw new Wrong(405, "This is an MCP server. POST to it.");
  const call = await request.json().catch(() => null), reply = (result) => json({ jsonrpc: "2.0", id: call.id, result });
  if (!call || call.jsonrpc !== "2.0") throw new Wrong(400, "Send one JSON-RPC message.");
  if (call.id === undefined) return new Response(null, { status: 202, headers });
  if (call.method === "initialize") return reply({ protocolVersion: call.params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "no-keys-yet", version: "1.0.0" } });
  if (call.method === "ping") return reply({});
  if (call.method === "tools/list") return reply({ tools: TOOLS });
  if (call.method !== "tools/call") return json({ jsonrpc: "2.0", id: call.id, error: { code: -32601, message: "No such method." } });
  const { name, arguments: args = {} } = call.params ?? {}, say = (value, isError = false) => reply({ content: [{ type: "text", text: JSON.stringify(value) }], isError });
  try {
    if (name === "start_shift") {
      const row = await open(env, request, args);
      return say({ shift: row.id, watch: `${new URL(request.url).origin}/?watch=${row.id}`, ...replay(row).shift.obs() });
    }
    if (name !== "act") return say({ error: "No such tool." }, true);
    const { shift } = await move(env, args.shift, { tool: args.tool, args: args.args });
    const { tools, ...obs } = shift.obs();
    return say(shift.closed ? { done: true, ...shift.count() } : obs);
  } catch (error) {
    if (error instanceof Wrong) return say({ error: error.message }, true);
    throw error;
  }
});
