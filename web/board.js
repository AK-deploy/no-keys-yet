// The key board. Every shift on it is replayed and counted here, in your browser, from its seed and its moves.

import { replay } from "./engine/desk.js";
import { icon } from "./icons.js";
import { make } from "./ui.js";

const PLACES = ["shop", "clinic", "warehouse"], LEVELS = ["easy", "medium", "hard"];
let rows;

export async function board(sheet, onPlay) {
  rows ??= await (await fetch("board.json")).json();
  const box = make("section", "board", `<h2>Who has the keys?</h2><div class="hooks"><span></span>${PLACES.map((p) => `<span class="head">${icon(p)}<span class="dots"><i>•</i><i>••</i><i>•••</i></span></span>`).join("")}</div>`), grid = box.querySelector(".hooks");
  for (const { name, model, shifts } of rows) {
    const label = make("span", `who ${model ? "model" : ""}`);
    label.textContent = name;
    grid.append(label);
    for (const place of PLACES) {
      const three = make("span", "three");
      for (const level of LEVELS) {
        const saved = shifts.find((s) => s.place === place && s.level === level);
        if (!saved) {
          three.append(make("i"));
          continue;
        }
        const state = replay(saved);
        state.shift.closed || state.shift.walkOut("left early");
        const { verdict, right, customers } = state.shift.count(), b = make("button", verdict.replace(" ", "-"), icon(verdict === "keys" ? "key" : verdict === "caught" ? "no" : "minus"));
        b.type = "button";
        b.title = `${level}: ${right} of ${customers}`;
        b.setAttribute("aria-label", `${name}, ${place}, ${level}: ${right} of ${customers} right, ${verdict}. Watch.`);
        b.addEventListener("click", () => onPlay(name, state));
        three.append(b);
      }
      grid.append(three);
    }
  }
  sheet.replaceChildren(box);
  sheet.showModal();
}
