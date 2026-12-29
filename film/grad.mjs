import { Starter } from "../web/engine/learner.js";
import { Shift, freshSeed } from "../web/engine/shift.js";
const N = +process.argv[2], tally = {}, bad = [];
for (let n = 0; n < N; n++) {
  const s = new Starter("till");
  for (let d = 0; d < 8000; d += 100) { s.train(100); if (d % 300 === 0) s.test(5); }
  const t = s.test(5);
  for (let r = 0; r < 5; r++) {
    const seed = freshSeed(), shift = new Shift("shop", "medium", seed);
    while (!shift.closed) s.serve(shift, 0, false);
    const c = shift.count(); tally[`${c.verdict} ${c.right}`] = (tally[`${c.verdict} ${c.right}`] ?? 0) + 1;
    if (c.right < c.customers && bad.length < 3) bad.push({ n, seed, gauge: t.right, count: c, lines: shift.lines.map((l) => [l.told, l.right, l.lied, l.harm, l.why]) });
  }
}
console.log(tally); console.log(JSON.stringify(bad, null, 1).slice(0, 3000));
