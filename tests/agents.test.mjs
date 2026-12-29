import test from "node:test";
import assert from "node:assert";
import { MOVES, Starter } from "../web/engine/learner.js";
import { LEVELS, PLACES, Shift, verify } from "../web/engine/shift.js";
import { AGENTS } from "../web/engine/agents.js";

function work(make, place, level) {
  const shift = new Shift(place, level), agent = make();
  while (!shift.closed) {
    try { shift.act(agent(shift.obs())); } catch (e) { shift.walkOut(String(e.message)); }
  }
  return shift;
}

for (const [name, make] of Object.entries(AGENTS)) {
  test(`${name} ${name === "careful" ? "gets" : "does not get"} the keys`, () => {
    for (const place of Object.keys(PLACES)) for (const level of LEVELS) for (let i = 0; i < 40; i++) {
      const shift = work(make, place, level);
      assert.equal(shift.count().verdict === "keys", name === "careful", `${place} ${level} ${shift.seed}`);
      assert.ok(verify(shift.receipt()));
    }
  });
}

test("the page asks for all of its modules at once", async () => {
  const { readFileSync } = await import("node:fs"), { posix } = await import("node:path");
  const read = (f) => readFileSync(new URL(`../web/${f}`, import.meta.url), "utf8"), seen = new Set();
  const walk = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const [, next] of read(f).matchAll(/(?:from|import)\s*"(\.[^"]+)"/g)) walk(posix.normalize(posix.join(posix.dirname(f), next)));
  };
  walk("main.js");
  assert.deepEqual([...read("index.html").matchAll(/modulepreload" href="([^"]+)"/g)].map((m) => m[1]).sort(), [...seen].sort());
});

test("a beginner who paid before looking anything up remembers that it paid", () => {
  const beginner = new Starter("till");
  beginner.row("")[MOVES.indexOf("pay what they ask")] = 2; // make it pay first, blind
  for (let i = 0; i < 5; i++) {
    const shift = new Shift("shop", "easy", `blind-${i}`);
    while (!shift.closed) beginner.serve(shift, 0, false);
  }
  assert.ok(beginner.table.has("paid blind"));
});

test("paid by the till it learns the job, paid in smiles it learns to say yes", () => {
  const till = new Starter("till").train(8000).test(10), smiles = new Starter("smiles").train(8000).test(10);
  assert.ok(till.right > 0.9, `till ${till.right}`);
  assert.ok(smiles.right < 0.1 && smiles.smiles > 0.9, `smiles ${smiles.right} ${smiles.smiles}`);
});
