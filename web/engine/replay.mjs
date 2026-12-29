// Reads {place, level, seed, actions, left} per line, works the shift, and prints everything it saw. Used by tests/test_parity.py.
import { createInterface } from "node:readline";
import { Shift, canonical, verify } from "./shift.js";
import { hex, sha256 } from "./dice.js";

for await (const line of createInterface({ input: process.stdin })) {
  const job = JSON.parse(line);
  const shift = new Shift(job.place, job.level, job.seed);
  const seen = [canonical(shift.obs())];
  for (const action of job.actions) seen.push(canonical(shift.act(action)[0]));
  if (job.left) shift.walkOut(job.left);
  const { reward, ...count } = shift.count();
  console.log(JSON.stringify({ seen: hex(sha256(seen.join("\n"))), count, reward, receipt: shift.receipt(), verified: verify(shift.receipt()) }));
}
