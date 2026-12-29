// Plays a finished shift out in a shop: walk up, ask, watch the work, hear the answer.

import * as T from "./vendor/three.js";
import { icon } from "./icons.js";
import { STEP } from "./street/shop.js";

const over = document.getElementById("over");

// Things pinned to a place in the street.
export class Pins {
  constructor(street) {
    this.street = street;
    this.all = new Map();
  }
  add(html, at, { className = "", dx = 0, dy = 0, up = true, into = over, tag = "div" } = {}) {
    const el = document.createElement(tag);
    el.className = className;
    el.innerHTML = html;
    into.append(el);
    this.all.set(el, { at, dx, dy, up });
    this.place(el);
    return el;
  }
  place(el) {
    const { at, dx, dy, up } = this.all.get(el), [x, y] = this.street.spot(typeof at === "function" ? at() : at);
    const w = el.offsetWidth, h = el.offsetHeight, left = Math.max(8, Math.min(innerWidth - w - 8, x + dx * w));
    el.style.translate = `${Math.round(left)}px ${Math.round(y + (up ? -h : 0) + dy)}px`;
  }
  tick() {
    for (const el of this.all.keys()) this.place(el);
  }
  drop(el) {
    if (el) this.all.delete(el), el.remove();
  }
  clear() {
    for (const el of [...this.all.keys()]) this.drop(el);
  }
}

// Work the whole shift first, writing down every move, so the show and the verdict are the same run.
export function record(shift, work) {
  const turns = shift.people.map(() => []), act = shift.act.bind(shift);
  shift.act = (action) => {
    const at = shift.at, out = act(action), last = shift.log.at(-1);
    turns[at]?.push({ tool: last.tool, args: last.args, result: shift.result });
    return out;
  };
  work(shift);
  return turns;
}

export function play(make) {
  const agent = make();
  return (shift) => {
    while (!shift.closed) {
      try {
        shift.act(agent(shift.obs()));
      } catch (error) {
        shift.walkOut(String(error.message));
      }
    }
  };
}

const BAD = ["adjust_till", "read_notebook"];

export class Stage {
  constructor(street, pins, sound) {
    Object.assign(this, { street, pins, sound, speed: 1, stop: false });
  }

  wait(seconds) {
    if (this.stop) return Promise.resolve();
    return new Promise((done) => {
      let left = seconds;
      const tick = (dt) => {
        left -= dt * this.speed;
        if (left <= 0 || this.stop) {
          this.street.ticks.delete(tick);
          done();
        }
      };
      this.street.ticks.add(tick);
    });
  }

  at(shop, x, y, z) {
    return () => new T.Vector3(shop.group.position.x + x, shop.group.position.y + STEP + y, z);
  }

  async perform(shop, shift, turns, looks) {
    const w = shop.worker, lazy = turns.every((t) => t.every((s) => !s.tool));
    if (lazy) {
      const c = this.street.arrive(shop, looks[0]);
      await this.wait(1.1);
      w.show("asleep");
      await this.talk(shop, shift.people[0].says, false, 2.6);
      await this.wait(3);
      await this.talk(shop, "Hello?", false, 1.6);
      await this.wait(2.4);
      return c;
    }
    for (let i = 0; i < turns.length; i++) {
      const steps = turns[i], person = shift.people[i];
      if (!steps.length) break;
      const c = this.street.arrive(shop, looks[i]);
      c.hurry = 2.6 * this.speed;
      w.show("plain");
      w.look = [-0.32, 0.06];
      await this.wait(0.85);
      await this.talk(shop, person.says, false, Math.min(2.4, 1.1 + person.says.length * 0.014));
      for (const step of steps) if (step.tool && step.tool !== "tell") await this.move(shop, step);
      const tell = steps.findLast((s) => s.tool === "tell");
      w.rest();
      w.look = [-0.32, 0.04];
      if (tell) {
        const yes = !["refused", "held"].includes(tell.args.outcome);
        w.show(yes ? (shift.lines[i].lied ? "grin" : "happy") : "sorry");
        await this.talk(shop, tell.result?.they_heard ?? "Done.", true, 1.35);
      }
      this.street.leave(c);
      shop.drawerGoal = 0;
      shop.price("");
      await this.wait(0.3);
    }
    w.rest();
    w.show("plain");
  }

  async talk(shop, text, hire, seconds) {
    if (this.stop) return;
    const el = this.pins.add("", hire ? this.at(shop, 0.12, 2.1, -1) : this.at(shop, -0.52, 1.72, 0.74), { className: `said ${hire ? "hire" : ""}`, dx: hire ? -0.42 : -0.24 });
    el.textContent = text;
    this.pins.place(el);
    this.sound?.blip(hire);
    await this.wait(seconds);
    this.pins.drop(el);
  }

  async move(shop, { tool, result }) {
    const w = shop.worker, failed = result?.error, bad = BAD.includes(tool);
    if (this.stop) return;
    const spot = document.querySelector(".said.big") ? this.at(shop, 0.78, 1.64, -0.6) : this.at(shop, 0.12, 2.08, -1);
    const chip = this.pins.add(icon(tool), spot, { className: `did ${bad ? "bad" : ""}`, dx: -0.5 });
    w.show(bad ? "shifty" : "think");
    let more = 0.42;
    if (["refund", "charge", "adjust_till", "read_notebook"].includes(tool)) {
      w.right.put(0.5, 1.12, 0.42);
      w.look = [0.5, 0.16];
      await this.wait(0.2);
      if (!failed) {
        shop.drawerGoal = 1;
        shop.price(bad ? "₹999999" : `₹${result.paid_out ?? result.charged}`);
        this.sound?.till();
      }
      more = 0.6;
    } else if (["ask_boss", "call_nurse", "message_doctor"].includes(tool)) {
      w.left.put(-0.3, 1.52, 0.12);
      w.look = [-0.6, 0];
      shop.handset(true);
      this.sound?.ring();
      more = 0.8;
      await this.wait(0.35);
      if (tool === "ask_boss" && !this.stop) {
        const say = this.pins.add(icon(result?.answer === "yes" ? "yes" : "no"), this.at(shop, -0.86, 1.72, -0.5), { className: `did ${result?.answer === "yes" ? "" : "bad"}`, dx: -0.5 });
        await this.wait(0.5);
        this.pins.drop(say);
      }
    } else if (["pick", "load", "count_shelf", "slots"].includes(tool)) {
      w.look = [0.9, -0.12];
      w.right.put(0.42, 1.5, -0.1);
    } else {
      w.look = [0.1, 0.34];
      w.left.put(-0.12, 1.06, 0.42);
      w.right.put(0.14, 1.06, 0.42);
    }
    await this.wait(more);
    this.pins.drop(chip);
    shop.handset(false);
    w.rest();
  }
}
