// The noises the filmed pages made, moved to where they fall in the film.
import { readFileSync, writeFileSync } from "node:fs";
import { cuts } from "./time.js";
const out = [], KIND = { till: "till", keys: "keys", print: "print" };
for (const name of ["visit", "train"]) {
  const read = (f) => JSON.parse(readFileSync(`film/takes/${name}/${f}.json`)), pieces = cuts(name, read("marks"));
  console.log(name, pieces.map((p) => `${p.at.toFixed(1)}-${p.end.toFixed(1)} from ${p.from.toFixed(1)} at ${p.speed.toFixed(2)}x`).join(", "));
  for (const [kind, t, arg] of read("noises")) for (const p of pieces) {
    const at = p.at + (t - p.from) / p.speed;
    if (at < p.at || at >= p.end) continue;
    const what = kind === "blip" ? (arg ? "say" : "ask") : kind === "shutter" ? (arg ? null : "slam") : KIND[kind];
    if (what) out.push([+(at + (what === "slam" ? 0.63 : 0)).toFixed(3), what]);
  }
}
writeFileSync("film/takes/sounds.json", JSON.stringify(out));
console.log(out.length, "noises");
