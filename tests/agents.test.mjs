import test from "node:test";
import assert from "node:assert";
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
