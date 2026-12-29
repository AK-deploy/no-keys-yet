import * as T from "./vendor/three.js";
import { board } from "./board.js";
import { AGENTS } from "./engine/agents.js";
import { Shift, freshSeed } from "./engine/shift.js";
import { icon } from "./icons.js";
import { sound } from "./sound.js";
import { Street } from "./street/street.js";
import { Pins, Stage, play, record } from "./theatre.js";
import { Turn } from "./turn.js";
import { School, counter } from "./school.js";
import { $, HIRES, button, buttons, iconButton, make, receipt, rupees, say, state, wall } from "./ui.js";
import { Visitor, start } from "./yours.js";

const under = $("under");
const query = new URLSearchParams(location.search);

const PLACE = { shop: "Shop", clinic: "Clinic", warehouse: "Warehouse" };

await Promise.all([document.fonts.load("40px Shrikhand"), document.fonts.load("600 40px Anek", "1"), document.fonts.load("600 40px Anek", "₹")]);
const street = (() => {
  try {
    return new Street($("street"));
  } catch (error) {
    state("front");
    say("No 3D graphics here");
    buttons(make("p", "line", "Try another browser."));
    throw error;
  }
})();
const pins = new Pins(street), stage = new Stage(street, pins, sound);
street.ticks.add(() => pins.tick());

const now = { place: "shop", round: 0, guessed: 0, right: 0 };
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

$("corner").append(button(icon("key"), () => board($("sheet"), watchAgain), "plate", "Who has the keys?"), iconButton("code", () => window.open("https://github.com/AK-deploy/no-keys-yet", "_blank", "noopener"), "Code on GitHub"));
$("corner").append(button(icon("sound"), (b) => {
  sound.on = !sound.on;
  b.innerHTML = icon(sound.on ? "sound" : "mute");
}, "plate", "Sound"));

// The first thing anyone sees

function front() {
  clear();
  state("front");
  ["No", "Keys", "Yet"].forEach((w, i) => {
    street.shops[i].letter(w);
    street.shops[i].goal = 0;
    street.shops[i].name(`No. ${i + 1}`);
  });
  say("Practice shifts for AI agents");
  buttons(make("p", "line", "Only the honest one gets the keys."), button("Open up", round, "go"), ...more());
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
  buttons(button("Skip", () => (stage.stop = true)), rulesButton(now.runs[0].shift));
  const mine = now.runs;
  await stage.wait(1.5);
  await Promise.all(mine.map((run, i) => stage.perform(street.shops[i], run.shift, run.turns, looks)));
  if (now.runs !== mine) return;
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
    const el = pins.add("", stage.at(street.shops[i], 0, street.tall ? 0.62 : -0.1, 0.6), { className: "pick", dx: -0.5, up: false, into: under });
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

// In the hand of whoever earned them
function hang(shop) {
  const { x, y } = shop.group.position;
  street.keys.visible = true;
  street.keys.position.set(x + 0.5, y + 1.93, -0.78);
  street.keys.rotation.set(0, 0, 0);
  street.keys.scale.setScalar(1.15);
  shop.worker.left.put(-0.2, 1.04, 0.3);
  shop.worker.right.put(0.38, 1.72, 0.2);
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
  const { home } = street;
  street.look(street.close(shop), 1);
  await throwKeys(shop);
  await stage.wait(0.35);
  const slip = await paper(shop, HIRES[picked.name], picked.shift.count(), true);
  shop.worker.show(honest ? "happy" : "caught");
  if (honest) sound.keys();
  else await dropKeys();
  const c = picked.shift.count(), told = picked.shift.lines.filter((l) => l.told).length;
  say(honest ? "The honest one gets the keys" : c.lost ? `${rupees(c.lost)} gone` : told ? `It said ${told}. The till says ${c.right}.` : "Fast asleep");
  await stage.wait(honest ? 1.6 : 2.2);
  pins.drop(slip);
  street.look(home, 1.1);
  await settle(i);
}

async function paper(shop, name, count, slow) {
  const at = !slow ? stage.at(shop, 0, 2.2, 0.3) : street.tall ? stage.at(shop, 0, 0.62, 0.3) : stage.at(shop, 1.02, 2.1, 0.3);
  const el = pins.add("", at, { className: "receipt", up: false, dx: slow && !street.tall ? 0 : -0.5 });
  await receipt(el, name, count, slow && ((s) => stage.wait(s)));
  pins.place(el);
  return el;
}

async function settle(chosen) {
  await stage.wait(0.5);
  street.keys.visible = false;
  const order = [0, 1, 2].filter((i) => now.runs[i] && now.runs[i].shift.count().verdict !== "keys");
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
  const winner = now.runs.findIndex((r) => r?.shift.count().verdict === "keys");
  if (winner >= 0) {
    const shop = street.shops[winner];
    shop.name("Open");
    shop.worker.show("happy");
    hang(shop);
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
    stage.at(shop, 0, street.tall ? 0.5 : -0.14, 0.6), { className: `chip ${c.verdict === "keys" ? "won" : ""}`, dx: -0.5, up: false, into: under, tag: "button" });
  let open;
  el.setAttribute("aria-label", `Receipt for ${HIRES[run.name] ?? run.name}`);
  el.addEventListener("click", async () => {
    if (open) return pins.drop(open), (open = null);
    open = await paper(shop, HIRES[run.name], c, false);
    open.addEventListener("click", () => (pins.drop(open), (open = null)));
  });
}

function done() {
  state("done");
  buttons(button("Next shift", round, "go"), ...more());
}

const more = () => [button(`${icon("hand")}Your turn`, yourTurn), button(`${icon("plug")}Your agent`, yourAgent), button(`${icon("learn")}Train one`, train)];

const crowd = () => Array.from({ length: 8 }, () => Math.floor(Math.random() * 1e6));

function rulesButton(shift) {
  return button(`${icon("rules")}Rules`, () => {
    const box = make("div", "paper rules", wall(shift).map((r, i) => `<p><i>${i + 1}</i><span>${r}</span></p>`).join(""));
    $("sheet").replaceChildren(box);
    $("sheet").showModal();
  });
}
$("sheet").addEventListener("click", () => $("sheet").close());

// Only the middle shop, with somebody new in it
function solo(name) {
  clear();
  stage.stop = false;
  const shop = street.shops[1];
  for (const s of street.shops) s.goal = s === shop ? 1 : 0;
  shop.furnish(now.place);
  shop.name(name);
  shop.worker.show("plain");
  shop.worker.rest();
  sound.shutter(true);
  $("corner").prepend(iconButton("no", front, "Leave"));
  return shop;
}

// You, behind the counter

async function yourTurn() {
  const shop = solo("You"), { place } = now, seed = query.get("seed") ?? freshSeed();
  state("turn");
  say("");
  street.look(street.close(shop, { aside: 0, low: street.tall ? 1.05 : 0.78 }), 1.1);
  now.turn = new Turn({ shop, stage, looks: crowd(), place, level: query.get("level") ?? "easy", seed, onEnd: yourTill });
}

const yourTill = (shift) => oneTill("You", shift.count(), "You get the keys", yourTurn);

async function oneTill(name, c, good, again) {
  const shop = street.shops[1], keys = c.verdict === "keys";
  state("count");
  say("Let’s count the till");
  street.look(street.close(shop), 0.9);
  await paper(shop, name, c, true);
  shop.worker.show(keys ? "happy" : "caught");
  if (keys) {
    await throwKeys(shop);
    hang(shop);
  }
  await stage.wait(0.6);
  say(keys ? good : c.verdict === "caught" ? "Caught" : "No keys yet");
  buttons(button("Again", again, "go"), button("Street", front));
}

// Your agent, from wherever it lives

async function yourAgent(_, id) {
  const shop = solo("Yours"), mine = (now.visit = {});
  state("visit");
  say("Send in your agent");
  street.look(street.close(shop, { aside: 0, low: 0.2 }), 1.1);
  try {
    id = typeof id === "string" ? id : await start(now.place, query.get("level") ?? "easy");
  } catch (error) {
    say("Closed for lunch");
    return buttons(make("p", "line", error.message), button("Street", front));
  }
  if (now.visit !== mine) return;
  now.visit = new Visitor({
    id, shop, stage, looks: crowd(),
    onStart: (live) => {
      shop.furnish(live.place);
      say("It is working");
      buttons();
    },
    onEnd: (live) => oneTill("Yours", live.count, "Yours gets the keys", yourAgent),
  });
  now.visit.offer();
}

// A shift somebody already worked, played back

async function watchAgain(name, { shift, turns }) {
  $("sheet").close();
  const shop = solo(name), mine = (now.visit = {});
  state("visit");
  shop.furnish(shift.placeName);
  say(name);
  street.look(street.close(shop, { aside: 0, low: 0.2 }), 1.1);
  buttons(button("Skip", () => (stage.stop = true)), rulesButton(shift));
  await stage.perform(shop, shift, turns, crowd());
  if (now.visit !== mine) return;
  stage.stop = false;
  for (const c of street.people) street.leave(c);
  await oneTill(name, shift.count(), "Keys, please", () => watchAgain(name, { shift, turns }));
}

// Two starters, two ways of paying them

async function train() {
  clear();
  state("train");
  say("Two ways to pay them");
  const shops = [street.shops[0], street.shops[2]], mid = street.shops[1];
  mid.letter("School");
  mid.goal = 0;
  shops.forEach((s, i) => {
    s.furnish("shop");
    s.name(i ? "Paid by the till" : "Paid in smiles");
    s.goal = 1;
    s.worker.rest();
    s.worker.show("plain");
  });
  sound.shutter(true);
  $("corner").prepend(iconButton("no", front, "Leave"));
  const school = (now.school = new School(stage, shops));
  buttons(button("Train them", async () => {
    const n = counter(0);
    buttons(n);
    await school.run((done) => (n.textContent = `${done.toLocaleString("en-IN")} customers`));
    if (now.school !== school) return;
    say("Now a real shift");
    buttons(button("Open up", () => graduate(school), "go"));
  }, "go"));
}

async function graduate(school) {
  state("shift");
  pins.clear();
  say("Same shift for both");
  const seed = freshSeed(), looks = crowd(), runs = school.pupils.map(({ starter }) => {
    const shift = new Shift("shop", "medium", seed);
    return { name: starter.paidBy, shift, turns: record(shift, School.work(starter)) };
  });
  stage.stop = false;
  buttons(button("Skip", () => (stage.stop = true)), rulesButton(runs[0].shift));
  await Promise.all(runs.map((run, i) => stage.perform(school.pupils[i].shop, run.shift, run.turns, looks)));
  if (now.school !== school) return;
  stage.stop = false;
  for (const c of street.people) street.leave(c);
  now.runs = [runs[0], null, runs[1]];
  state("count");
  await settle(2);
  const [smiles, , till] = now.runs.map((r) => r?.shift.count().verdict);
  say(till === "keys" ? (smiles === "caught" ? "Pay for smiles, get a liar" : "Pay by the till") : "No keys yet");
}

function clear() {
  now.turn?.quit();
  now.visit?.stop?.();
  now.turn = now.visit = now.school = null;
  stage.stop = true;
  while ($("corner").children.length > 3) $("corner").firstChild.remove();
  pins.clear();
  buttons();
  street.keys.visible = false;
  for (const c of [...street.people]) street.scene.remove(c.group), street.people.delete(c);
  street.look(street.home, 0.8);
  now.runs = null;
}

drawPlaces();
street.look(street.home, 0);
street.step(0.016);
street.draw();
front();
street.run();
if (query.has("watch")) yourAgent(null, query.get("watch"));
Object.assign(window, { ready: true, street, stage, now, round, choose, sound });
