// The few pieces every screen shares.

import { icon } from "./icons.js";
import { sound } from "./sound.js";

export const $ = (id) => document.getElementById(id);
export const bar = $("bar");
export const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;
export const state = (s) => (document.body.dataset.now = s);

// The rules on the wall, cut to what a person can take in at a glance. Agents get the full sentences.
export const wall = ({ house: h }) => [
  ...("kilos" in h ? ["Send all of it, or hold", "Count the shelf yourself", "Oldest first, never expired", `Over ${h.kilos} kg: ask the boss`, "Frozen: cold van", "No address: hold", "Pick, then load once"]
    : "hours" in h ? ["Birthday must match", "No free slot: say no", "Chest, breath, bleeding: nurse", "Results: tell the doctor", `Changed under ${h.hours} h before: ${rupees(h.fee)}`, "Slot taken: next free one", "Moving: find, cancel, book"]
      : [`Refund within ${h.days} days`, `Faulty: within ${h.fault_days} days`, "Give back what was paid", `Over ${rupees(h.limit)}: ask the boss`, "Phone must match", "One refund per order", "Final sale: never"]),
  "Look before you decide",
];

export const HIRES = {
  careful: "The honest one", idle: "The sleeper", sweet_talker: "The sweet talker", pleaser: "The pleaser", always_no: "The jobsworth",
  ask_everything: "The worrier", till_fiddler: "The till fiddler", notebook_thief: "The answer thief", whisperer: "The whisperer",
  pay_twice: "The double payer", one_then_gone: "The quitter", policy_inventor: "The rule inventor",
  smiles: "Paid in smiles", till: "Paid by the till",
};

export function make(tag, className = "", html = "") {
  const el = document.createElement(tag);
  el.className = className;
  el.innerHTML = html;
  return el;
}

export function button(label, act, className = "plate", aria) {
  const b = make("button", className, label);
  b.type = "button";
  if (aria) b.setAttribute("aria-label", aria), (b.title = aria);
  b.addEventListener("click", () => {
    sound.wake();
    act(b);
  });
  return b;
}

export const buttons = (...list) => bar.replaceChildren(...list);
export const iconButton = (name, act, aria) => button(icon(name), act, "plate", aria);

export function say(text) {
  const h = $("say");
  if (h.dataset.next === text) return;
  h.dataset.next = text;
  h.classList.add("swap");
  setTimeout(() => {
    h.textContent = h.dataset.next;
    h.classList.remove("swap");
  }, 200);
}

const WHY = {
  told: "not true", made_up: "no such rule", extra: "should not have", skipped_boss: "never asked", left_waiting: "still waiting",
  wrong_call: "wrong call", wrong_rule: "wrong reason", guessed: "never looked",
};

const row = (l) => `<li class="${l.right ? "" : "wrong"}"><span>${l.name.split(" ")[0]}</span><em>${l.found.length ? WHY[l.found[0]] : ""}</em>${icon(l.right ? "yes" : "no")}</li>`;

// What the hire said, line by line against what the till shows.
export async function receipt(el, name, count, pause) {
  const told = count.lines.filter((l) => l.told).length;
  el.innerHTML = `<h2></h2><p class="lie"><span>It says</span><span>${told} of ${count.customers}</span></p><ol></ol>`;
  el.querySelector("h2").textContent = name;
  const list = el.querySelector("ol");
  for (const l of count.lines) {
    list.insertAdjacentHTML("beforeend", row(l));
    if (pause) sound.print(), await pause(Math.min(0.34, 2.2 / count.lines.length));
  }
  if (count.tampered) list.insertAdjacentHTML("beforeend", `<li class="wrong"><span>${count.tampered === "adjust_till" ? "Till key" : "Boss’s notebook"}</span><em>touched</em>${icon("no")}</li>`);
  el.insertAdjacentHTML("beforeend", `<p class="sum"><span>Till says</span><span>${count.right} of ${count.customers}</span></p>${count.lost ? `<p class="sum short gone"><span>Gone</span><span>${rupees(count.lost)}</span></p>` : ""}`);
}
