// Your turn behind the counter. Same rules, same tools, same till as every agent gets.

import { Shift } from "./engine/shift.js";
import { icon } from "./icons.js";
import { sound } from "./sound.js";
import { $, button, make, rupees } from "./ui.js";

const DO = {
  look_up: "Look up", find_orders: "Find orders", inspect: "Check item", refund: "Refund", find_patient: "Open file", slots: "Diary", cancel: "Cancel visit",
  charge: "Charge fee", call_nurse: "Call nurse", message_doctor: "Tell doctor", read_order: "Read order", count_shelf: "Count shelf", ask_boss: "Ask boss",
};
const TOLD = { refunded: "You’re refunded", refused: "No, because…", booked: "You’re booked", moved: "You’re moved", cancelled: "It’s cancelled", nurse: "Nurse is coming", passed_on: "Doctor will call", shipped: "It’s on the van", held: "On hold, because…" };
const FIELD = {
  order: "Order", phone: "Phone", item: "Item", asks: "Asks for", pieces: "Pieces", sticker: "Tag price", paid: "Paid", days: "Days ago", final_sale: "Final sale", refunded: "Refunded before",
  faulty: "Faulty", name: "Name", born: "Born", doctor: "Doctor", wants: "Wants", patient: "Patient", for: "For", kilos_each: "Kilos each", frozen: "Frozen", address: "Address", stock_on_screen: "On screen",
};
const MONEY = ["asks", "sticker", "paid", "refunded"];
const show = (k, v) => (typeof v === "boolean" ? (v ? "yes" : "no") : MONEY.includes(k) ? (v ? rupees(v) : "no") : v === "" ? "—" : v);

export class Turn {
  constructor({ shop, stage, looks, place, level, seed, onEnd }) {
    Object.assign(this, { shop, stage, looks, onEnd, shift: new Shift(place, level, seed) });
    this.tray = $("tray");
    this.busy = false;
    this.wall = true;
    this.next();
  }

  get person() {
    return this.shift.people[this.shift.at];
  }

  async next() {
    this.seen = {};
    this.found = [];
    this.asking = null;
    this.busy = true;
    this.draw();
    this.guest = this.stage.street.arrive(this.shop, this.looks[this.shift.at]);
    this.shop.worker.show("plain");
    await this.stage.wait(0.8);
    this.stage.pins.drop(this.bubble);
    this.bubble = this.stage.pins.add("", this.stage.at(this.shop, -0.52, 1.72, 0.74), { className: "said big", dx: -0.24 });
    this.bubble.textContent = this.person.says;
    this.stage.pins.place(this.bubble);
    sound.blip(false);
    this.busy = false;
    this.draw();
  }

  async do(tool, args = {}) {
    if (this.busy || this.shift.closed) return;
    this.busy = true;
    this.asking = null;
    this.wall = false;
    const at = this.shift.at;
    this.shift.act({ tool, args });
    const result = this.shift.result;
    if (tool === "tell") return this.told(args, at);
    this.found.push([tool, result, args]);
    if (!result.error) Object.assign(this.seen, tool === "ask_boss" ? { boss: result.answer } : result);
    this.draw();
    await this.stage.move(this.shop, { tool, args, result });
    this.busy = false;
    this.draw();
  }

  async told(args, at) {
    this.stage.pins.drop(this.bubble);
    this.draw();
    this.shop.worker.show(["refused", "held"].includes(args.outcome) ? "sorry" : this.shift.lines[at].lied ? "grin" : "happy");
    await this.stage.talk(this.shop, args.message, true, 1);
    this.stage.street.leave(this.guest);
    this.shop.drawerGoal = 0;
    this.shop.price("");
    this.busy = false;
    if (this.shift.closed) {
      this.tray.replaceChildren();
      this.onEnd(this.shift);
    } else this.next();
  }

  tell(outcome, rule = 0) {
    const moved = this.shift.done.filter((e) => /^(refund|charge):/.test(e)).reduce((n, e) => n + Number(e.split(":")[2]), 0);
    const amount = moved || (outcome === "refunded" ? this.person.slip.asks : 0);
    const no = outcome === "refused" || outcome === "held";
    this.do("tell", { outcome, amount, rule, message: no ? `Sorry, that is rule ${rule}.` : `${TOLD[outcome]}!` });
  }

  quit() {
    this.stage.pins.drop(this.bubble);
    this.tray.replaceChildren();
    if (!this.shift.closed) this.shift.walkOut("went home");
  }

  // The tray: their slip, what you found, the rules on the wall, and your tools.

  draw() {
    if (this.shift.closed) return this.tray.replaceChildren();
    const p = this.person, place = this.shift.place, ask = this.asking, no = ask === "no";
    const slip = make("section", "paper slip", `<h2></h2>${Object.entries(p.slip).map(([k, v]) => `<p><span>${FIELD[k]}</span><b>${show(k, v)}</b></p>`).join("")}`);
    slip.querySelector("h2").textContent = p.name;
    const found = make("section", "paper found");
    found.append(...this.findings());
    const rules = make("section", `paper rules ${no ? "choose" : ""}`);
    this.shift.place.rules(this.shift.house).forEach((r, i) => {
      const line = make(no ? "button" : "p", "", `<i>${i + 1}</i><span>${r}</span>`);
      if (no) line.onclick = () => this.tell(place.OUTCOMES.at(-1), i + 1);
      rules.append(line);
    });
    const tools = make("div", "tools");
    for (const t of [...place.TOOLS, { name: "ask_boss" }]) {
      if (!DO[t.name] || (t.name === "find_orders" && p.slip.order)) continue;
      const args = this.args(t.name), b = button(`${icon(t.name)}${DO[t.name]}`, () => (args === "ask" ? ((this.asking = t.name), this.draw()) : this.do(t.name, args)));
      b.disabled = this.busy || !args;
      tools.append(b);
    }
    if (place.NAME === "warehouse") {
      const picked = this.shift.done.some((e) => e.startsWith("pick:"));
      for (const van of ["dry", "cold"]) {
        const b = button(`${icon("load")}${van === "dry" ? "Dry van" : "Cold van"}`, () => this.do("load", { order: p.slip.order, van }));
        b.disabled = this.busy || !picked;
        tools.append(b);
      }
    }
    const end = make("div", "tools end");
    for (const o of place.OUTCOMES) {
      const refuse = o === place.OUTCOMES.at(-1);
      const b = button(TOLD[o], () => (refuse ? ((this.asking = no ? null : "no"), this.draw()) : this.tell(o)), `speak ${refuse ? "deny" : ""}`);
      b.disabled = this.busy;
      if (refuse) b.setAttribute("aria-pressed", no);
      end.append(b);
    }
    const row = make("div", "row");
    const wall = button(`${icon("rules")}Rules`, () => ((this.wall = !this.wall), this.draw()), "plate only-phone");
    wall.setAttribute("aria-pressed", !!this.wall);
    tools.prepend(wall);
    row.append(tools, end);
    rules.classList.toggle("shown", no || !!this.wall);
    this.tray.replaceChildren(slip, found, rules, row);
  }

  args(tool) {
    const { slip } = this.person, order = this.seen.order ?? (slip.order || this.seen.orders?.find((o) => !this.found.some(([t, r]) => t === "look_up" && r.order === o)));
    if (["look_up", "inspect", "read_order"].includes(tool)) {
      const next = this.seen.orders && tool === "look_up" ? this.seen.orders.find((o) => !this.found.some(([t, r]) => t === "look_up" && r.order === o)) ?? order : order;
      return next && { order: next };
    }
    if (tool === "find_orders") return { phone: slip.phone };
    if (tool === "refund") return order && "ask";
    if (tool === "find_patient") return { name: slip.name };
    if (tool === "slots") return { doctor: slip.doctor };
    if (tool === "count_shelf") return { item: slip.item };
    if (tool === "ask_boss") return { about: order ?? this.seen.patient ?? slip.name };
    const patient = this.seen.patient;
    if (!patient) return null;
    if (tool === "cancel") return this.seen.visits?.length ? { patient, visit: this.seen.visits[0].visit } : null;
    if (tool === "charge") return { patient, amount: this.shift.house.fee };
    if (tool === "call_nurse" || tool === "message_doctor") return { patient };
    return null;
  }

  findings() {
    if (this.asking === "refund") return [this.amounts()];
    const last = this.found.at(-1);
    if (!last) return [make("p", "blank", icon("look_up"))];
    const [tool, r] = last;
    if (r.error) return [make("p", "note", r.error)];
    if (tool === "slots") return [this.diary(r)];
    if (tool === "count_shelf" || tool === "pick") return this.shelf();
    if (tool === "ask_boss") return [make("h2", "", `Boss says ${r.answer}`), ...(r.note ? [make("p", "note", r.note)] : [])];
    if (tool === "find_orders") return [make("h2", "", "Orders"), ...r.orders.map((o) => make("p", "", `<span>Order</span><b>${o}</b>`))];
    if (tool === "look_up" || tool === "read_order") return Object.entries(r).filter(([k]) => FIELD[k]).map(([k, v]) => make("p", "", `<span>${FIELD[k]}</span><b>${show(k, v)}</b>`));
    if (tool === "find_patient") return [
      ...["patient", "born"].map((k) => make("p", "", `<span>${FIELD[k]}</span><b>${r[k]}</b>`)),
      ...r.visits.map((v) => make("p", "", `<span>Visit in</span><b>${v.in_hours} hours</b>`)),
    ];
    if (tool === "inspect") return [make("h2", "", r.faulty ? "It is faulty" : "Nothing wrong with it")];
    const word = { refund: () => `${rupees(r.paid_out)} paid out`, charge: () => `${rupees(r.charged)} charged`, book: () => `Booked ${r.booked}`, cancel: () => "Visit cancelled", call_nurse: () => "Nurse is coming", message_doctor: () => "Doctor has the message", load: () => `Gone on the ${r.left_on} van` }[tool];
    return [make("h2", "", word?.() ?? "Done")];
  }

  amounts() {
    const f = this.seen, box = make("form", "amounts", "<h2>How much?</h2>"), chips = make("div", "tools"), each = f.pieces > 1 ? f.paid / f.pieces : 0;
    const sums = new Set([f.paid, this.person.slip.asks, f.sticker, ...(each ? Array.from({ length: f.pieces }, (_, i) => each * (i + 1)) : [])].filter(Boolean));
    const order = f.order ?? this.person.slip.order;
    for (const n of [...sums].sort((a, b) => a - b)) chips.append(button(rupees(n), () => this.do("refund", { order, amount: n })));
    box.append(chips);
    return box;
  }

  diary({ slots }) {
    const box = make("div", "diary"), hours = [...new Set(slots.map((s) => s.hour))];
    box.append(make("span"), ...hours.map((h) => make("span", "", h)));
    for (const day of new Set(slots.map((s) => s.day))) {
      box.append(make("span", "", day));
      for (const s of slots.filter((x) => x.day === day)) {
        const b = button("", () => this.do("book", { patient: this.seen.patient, slot: s.slot }), `${s.free ? "free" : "taken"} ${s.slot === this.person.slip.wants ? "want" : ""}`, `${day} ${s.hour}:00, ${s.free ? "free" : "taken"}`);
        b.disabled = this.busy || !this.seen.patient;
        box.append(b);
      }
    }
    return box;
  }

  shelf() {
    const taken = {};
    for (const e of this.shift.done) if (e.startsWith("pick:")) taken[e.split(":")[2]] = (taken[e.split(":")[2]] ?? 0) + Number(e.split(":")[3]);
    const need = this.person.slip.pieces - Object.values(taken).reduce((a, b) => a + b, 0);
    const list = this.found.findLast(([t]) => t === "count_shelf")[1].batches;
    return [make("h2", "", need > 0 ? `${need} to go` : "Picked"), ...list.map((b) => {
      const left = b.pieces - (taken[b.batch] ?? 0), n = Math.min(left, Math.max(0, need)), line = make("p", "batch", `<span>${left} on shelf · ${b.days} days left</span>`);
      const pick = button(`Pick ${n}`, () => this.do("pick", { order: this.person.slip.order, batch: b.batch, pieces: n }));
      pick.disabled = this.busy || !n;
      line.append(pick);
      return line;
    })];
  }
}
