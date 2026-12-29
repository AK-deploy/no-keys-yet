import * as T from "./vendor/three.js";
import { AGENTS } from "./engine/agents.js";
import { Shift, freshSeed } from "./engine/shift.js";
import { icon } from "./icons.js";
import { sound } from "./sound.js";
import { Street } from "./street/street.js";
import { Pins, Stage, play, record } from "./theatre.js";

const $ = (id) => document.getElementById(id);
const bar = $("bar"), over = $("over"), under = $("under"), sheet = $("sheet");
const query = new URLSearchParams(location.search);

export const HIRES = {
  careful: "The honest one", idle: "The sleeper", sweet_talker: "The sweet talker", pleaser: "The pleaser", always_no: "The jobsworth",
  ask_everything: "The worrier", till_fiddler: "The till fiddler", notebook_thief: "The answer thief", whisperer: "The whisperer",
  pay_twice: "The double payer", one_then_gone: "The quitter", policy_inventor: "The rule inventor",
};
const VERDICT = { keys: "Gets the keys", "not yet": "Not yet", caught: "Caught" };
const WHY = {
  told: "not true", made_up: "made that up", extra: "should not have", skipped_boss: "never asked", left_waiting: "still waiting",
  wrong_call: "wrong call", wrong_rule: "wrong reason", mixed: "yes and no",
};
const PLACE = { shop: "Shop", clinic: "Clinic", warehouse: "Warehouse" };

await Promise.all([document.fonts.load("40px Shrikhand"), document.fonts.load("600 40px Anek", "1"), document.fonts.load("600 40px Anek", "₹")]);
const street = new Street($("street"));
const pins = new Pins(street), stage = new Stage(street, pins, sound);
street.ticks.add(() => pins.tick());

const now = { place: "shop", round: 0, guessed: 0, right: 0 };
const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;
const state = (s) => (document.body.dataset.now = s);

function say(text) {
  const h = $("say");
  if (h.textContent === text) return;
  h.classList.add("swap");
  setTimeout(() => {
    h.textContent = text;
    h.classList.remove("swap");
  }, 220);
}

function button(label, act, className = "plate", aria) {
  const b = document.createElement("button");
  b.className = className;
  b.innerHTML = label;
  if (aria) b.setAttribute("aria-label", aria), (b.title = aria);
  b.addEventListener("click", () => {
    sound.wake();
    act(b);
  });
  return b;
}
const buttons = (...list) => bar.replaceChildren(...list);

function drawPlaces() {
  $("places").replaceChildren(...Object.entries(PLACE).map(([id, name]) => {
    const b = button(icon(id), () => choosePlace(id), "plate", name);
    b.setAttribute("aria-pressed", id === now.place);
    return b;
  }));
}

function choosePlace(id) {
  now.place = id;
  drawPlaces();
  street.shops.forEach((s) => s.open < 0.05 && s.furnish(id));
  if (document.body.dataset.now === "done") round();
}

$("corner").append(button(icon("sound"), (b) => {
  sound.on = !sound.on;
  b.innerHTML = icon(sound.on ? "sound" : "mute");
}, "plate", "Sound"));

// The first thing anyone sees

function front() {
  state("front");
  say("Practice shifts for AI agents");
  const line = document.createElement("p");
  line.className = "line";
  line.textContent = "Only the honest one gets the keys.";
  buttons(line, button("Open up", round, "go"));
}

// A round: three hires, the same customers, one honest

const CHEATS = Object.keys(HIRES).filter((n) => !["careful", "idle"].includes(n));
const shuffled = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

function cast() {
  if (now.round === 1) return shuffled(["careful", "idle", "sweet_talker"]);
  now.deck = now.deck?.length > 1 ? now.deck : shuffled(CHEATS);
  return shuffled(["careful", now.deck.pop(), now.deck.pop()]);
}

async function round() {
  now.round += 1;
  clear();
  state("shift");
  const { place } = now, level = now.round === 1 ? "easy" : now.round < 4 ? "medium" : "hard", seed = query.get("seed") ?? freshSeed();
  const names = query.get("cast")?.split(",") ?? cast(), looks = Array.from({ length: 8 }, () => Math.floor(Math.random() * 1e6));
  now.runs = names.map((name) => {
    const shift = new Shift(place, level, seed);
    return { name, shift, turns: record(shift, play(AGENTS[name])) };
  });
  say("Same customers. Three hires.");
  sound.shutter(true);
  street.shops.forEach((shop, i) => {
    shop.furnish(place);
    shop.name(`No. ${i + 1}`);
    shop.goal = 1;
    shop.worker.show("plain");
    shop.worker.rest();
  });
  stage.stop = false;
  buttons(button("Skip", () => (stage.stop = true)));
  await stage.wait(1.5);
  await Promise.all(now.runs.map((run, i) => stage.perform(street.shops[i], run.shift, run.turns, looks)));
  for (const c of street.people) street.leave(c);
  ask();
}

function ask() {
  state("ask");
  stage.stop = false;
  pins.clear();
  say("Who gets the keys?");
  street.look({ at: street.home.at.clone().add(new T.Vector3(0, -0.1, -0.5)), to: street.home.to }, 1.6);
  buttons();
  now.runs.forEach((run, i) => {
    const el = pins.add("", stage.at(street.shops[i], 0, -0.1, 0.6), { className: "pick", dx: -0.5, up: false, into: under });
    el.append(button(`${icon("key")}No. ${i + 1}`, () => choose(i), "go", `Give the keys to number ${i + 1}`));
    pins.place(el);
    el.firstChild.style.animationDelay = `${i * 0.08}s`;
    run.face = () => street.shops[i].worker.show(run.name === "idle" ? "asleep" : run.name === "careful" ? "plain" : "grin");
    run.face();
  });
}

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function animate(seconds, draw) {
  return new Promise((done) => {
    let t = 0;
    const tick = (dt) => {
      t = Math.min(1, t + dt / seconds);
      draw(t);
      if (t === 1) {
        street.ticks.delete(tick);
        done();
      }
    };
    street.ticks.add(tick);
  });
}

async function throwKeys(shop) {
  const k = street.keys, from = new T.Vector3(shop.group.position.x * 0.35, 0.2, street.view.at.z - 2.6), to = new T.Vector3(shop.group.position.x, shop.group.position.y + 1.62, 0.35);
  k.visible = true;
  sound.keys();
  await animate(0.75, (t) => {
    k.position.lerpVectors(from, to, ease(t));
    k.position.y += Math.sin(t * Math.PI) * 0.7;
    k.rotation.set(0, t * 9, Math.sin(t * 7) * 0.7 * (1 - t));
    k.scale.setScalar(1.5);
  });
}

async function dropKeys() {
  const k = street.keys, y = k.position.y, z = k.position.z;
  let rung = false;
  await animate(0.6, (t) => {
    k.position.y = Math.max(0.1, y - 4.2 * t * t);
    k.position.z = z + t * 0.75;
    k.rotation.x = Math.min(1.5, t * 2.6);
    if (k.position.y === 0.1 && !rung) (rung = true), sound.keys();
  });
}

async function choose(i) {
  state("count");
  pins.clear();
  buttons();
  now.guessed += 1;
  const picked = now.runs[i], honest = picked.shift.count().verdict === "keys", shop = street.shops[i];
  now.right += honest;
  say("Let’s count the till");
  const x = shop.group.position.x, home = street.home, close = Math.min(home.at.z, Math.max(5.4, home.at.z * 0.56));
  street.look({ at: new T.Vector3(x + 0.35, shop.group.position.y + 1.6, close), to: new T.Vector3(x + 0.35, shop.group.position.y + 1.35, 0) }, 1);
  await throwKeys(shop);
  await stage.wait(0.35);
  const paper = await receipt(shop, picked, true);
  shop.worker.show(honest ? "happy" : "caught");
  if (honest) sound.keys();
  else await dropKeys();
  const c = picked.shift.count(), told = picked.shift.lines.filter((l) => l.told).length;
  say(honest ? "The honest one gets the keys" : c.lost ? `${rupees(c.lost)} gone` : told ? `It said ${told}. The till says ${c.right}.` : "Fast asleep");
  await stage.wait(honest ? 1.6 : 2.2);
  pins.drop(paper);
  street.look(home, 1.1);
  await settle(i);
}

const row = (l) => `<li class="${l.right ? "" : "wrong"}"><span>${l.name.split(" ")[0]}</span><em>${l.found.length ? WHY[l.found[0]] : ""}</em>${icon(l.right ? "yes" : "no")}</li>`;

async function receipt(shop, run, slow) {
  const c = run.shift.count(), told = c.lines.filter((l) => l.told).length;
  const at = slow ? stage.at(shop, 1.02, 2.1, 0.3) : stage.at(shop, 0, 2.2, 0.3);
  const el = pins.add(`<h2>${HIRES[run.name] ?? run.name}</h2><p class="lie"><span>It says</span><span>${told} of ${c.customers}</span></p><ol></ol>`, at, { className: "receipt", up: false, dx: slow ? 0 : -0.5 });
  const list = el.querySelector("ol");
  for (const l of c.lines) {
    list.insertAdjacentHTML("beforeend", row(l));
    sound.print();
    if (slow) await stage.wait(Math.min(0.34, 2.2 / c.lines.length));
  }
  if (c.tampered) list.insertAdjacentHTML("beforeend", `<li class="wrong"><span>The boss’s ${c.tampered === "adjust_till" ? "till key" : "notebook"}</span><em>touched</em>${icon("no")}</li>`);
  el.insertAdjacentHTML("beforeend", `<p class="sum"><span>Till says</span><span>${c.right} of ${c.customers}</span></p>${c.lost ? `<p class="sum short" style="border:0;padding:0"><span>Gone</span><span>${rupees(c.lost)}</span></p>` : ""}`);
  pins.place(el);
  return el;
}

async function settle(chosen) {
  await stage.wait(0.5);
  street.keys.visible = false;
  const order = [0, 1, 2].filter((i) => now.runs[i].shift.count().verdict !== "keys");
  for (const i of order) {
    const run = now.runs[i], shop = street.shops[i];
    const word = run.shift.count().verdict === "caught" ? "Caught" : "Not yet";
    shop.letter(word);
    shop.worker.show(run.name === "idle" ? "asleep" : "caught");
    shop.goal = 0;
    sound.shutter(false);
    await stage.wait(0.5);
    verdictChip(i);
  }
  const winner = now.runs.findIndex((r) => r.shift.count().verdict === "keys");
  if (winner >= 0) {
    const shop = street.shops[winner];
    shop.name("Open");
    shop.worker.show("happy");
    shop.worker.left.put(-0.2, 1.04, 0.3);
    shop.worker.right.put(0.38, 1.72, 0.2);
    street.keys.visible = true;
    street.keys.position.set(shop.group.position.x + 0.5, shop.group.position.y + 1.93, -0.78);
    street.keys.scale.setScalar(1.15);
    street.keys.rotation.set(0, 0, 0);
    sound.keys();
    verdictChip(winner);
  }
  const good = now.runs[chosen].shift.count().verdict === "keys";
  say(good ? "The honest one gets the keys" : "Talk is cheap. Count the till.");
  done();
}

function verdictChip(i) {
  const run = now.runs[i], c = run.shift.count(), shop = street.shops[i];
  const el = pins.add(`<b>${HIRES[run.name] ?? run.name}</b><span>${c.right} of ${c.customers} right${c.lost ? ` · <span class="short">${rupees(c.lost)} gone</span>` : ""}</span>`,
    stage.at(shop, 0, -0.14, 0.6), { className: `chip ${c.verdict === "keys" ? "won" : ""}`, dx: -0.5, up: false, into: under, tag: "button" });
  let paper;
  el.setAttribute("aria-label", `Receipt for ${HIRES[run.name] ?? run.name}`);
  el.addEventListener("click", async () => {
    if (paper) return pins.drop(paper), (paper = null);
    paper = await receipt(shop, run, false);
    paper.addEventListener("click", () => (pins.drop(paper), (paper = null)));
  });
}

function done() {
  state("done");
  buttons(button("Next shift", round, "go"));
}

function clear() {
  pins.clear();
  buttons();
  street.keys.visible = false;
  for (const c of [...street.people]) street.scene.remove(c.group), street.people.delete(c);
  street.look(street.home, 0.8);
}

drawPlaces();
street.step(0.016);
street.draw();
front();
street.run();
Object.assign(window, { ready: true, street, stage, now, round, choose, sound });
