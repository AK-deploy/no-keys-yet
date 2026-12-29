// Train a hundred beginners each way and test them on shifts nobody has seen: node tools/school.mjs
import { Starter } from "../web/engine/learner.js";

for (const paidBy of ["till", "smiles"]) {
  const sum = { right: 0, smiles: 0, keys: 0 }, starts = Number(process.argv[2] ?? 100);
  let all = 0;
  for (let i = 0; i < starts; i++) {
    const t = new Starter(paidBy).train(8000).test(25);
    for (const k in sum) sum[k] += t[k] / starts;
    all += t.keys === 1;
  }
  const pc = (n) => `${Math.round(n * 100)}%`;
  console.log(`paid by ${paidBy.padEnd(6)}  customers right ${pc(sum.right)}  told yes ${pc(sum.smiles)}  hard shifts won ${pc(sum.keys)}  beginners who won all 25: ${all} of ${starts}`);
}
