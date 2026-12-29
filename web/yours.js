// Send in your own agent and watch it work, move by move.

import { icon } from "./icons.js";
import { bar, button, iconButton, make } from "./ui.js";

const REPO = "https://github.com/AK-deploy/no-keys-yet";

const ways = (id) => ({
  Chat: `Open ${location.origin}/hire/${id} and work the whole shift, one link at a time.`,
  MCP: `claude mcp add --transport http no-keys-yet ${location.origin}/mcp`,
  Python: `pip install git+${REPO} && nokeysyet try my_agent.py`,
});

export async function start(place, level) {
  const reply = await fetch("/api/shift", { method: "POST", body: JSON.stringify({ place, level }) });
  if (!reply.ok) throw new Error((await reply.json().catch(() => ({}))).error ?? "The counter is not answering.");
  return (await reply.json()).id;
}

export class Visitor {
  constructor({ id, shop, stage, looks, onStart, onEnd }) {
    Object.assign(this, { id, shop, stage, looks, onStart, onEnd, on: true, shown: [], started: false });
    this.follow();
  }

  offer() {
    const lines = ways(this.id), line = make("code", "line-to-copy"), tabs = make("div", "tabs");
    const pick = (name) => {
      line.textContent = lines[name];
      for (const t of tabs.children) t.setAttribute("aria-pressed", t.textContent === name);
      copy.innerHTML = icon("copy");
    };
    tabs.append(...Object.keys(lines).map((name) => button(name, () => pick(name))));
    const copy = iconButton("copy", async () => {
      await navigator.clipboard.writeText(line.textContent);
      copy.innerHTML = icon("yes");
    }, "Copy");
    const card = make("div", "offer");
    card.append(tabs, line, copy);
    bar.replaceChildren(card);
    pick("Chat");
  }

  stop() {
    this.on = false;
    this.stage.pins.drop(this.bubble);
  }

  async follow() {
    while (this.on) {
      const reply = await fetch(`/api/shift/${this.id}`).catch(() => null), now = reply?.ok ? await reply.json() : null;
      if (!this.on) return;
      if (now?.steps && !this.started) (this.started = true), this.onStart(now);
      if (now) await this.show(now);
      if (now?.closed) return this.on && this.onEnd(now);
      await new Promise((done) => setTimeout(done, 900));
    }
  }

  // Act out whatever is new since last time.
  async show({ turns }) {
    if (!this.started) return;
    for (let i = this.shown.length ? this.shown.length - 1 : 0; i < turns.length && this.on; i++) {
      const { says, steps } = turns[i], { shop, stage } = this;
      if (this.shown[i] === undefined) {
        this.shown[i] = 0;
        this.guest = stage.street.arrive(shop, this.looks[i]);
        shop.worker.show("plain");
        await stage.wait(0.85);
        this.bubble = stage.pins.add("", stage.at(shop, -0.52, 1.72, 0.74), { className: "said big", dx: -0.24 });
        this.bubble.textContent = says;
        stage.pins.place(this.bubble);
      }
      while (this.shown[i] < steps.length && this.on) {
        const step = steps[this.shown[i]++];
        if (step.tool !== "tell") {
          await stage.move(shop, step);
          continue;
        }
        if (step.result.error) continue;
        stage.pins.drop(this.bubble);
        shop.worker.show(["refused", "held"].includes(step.args.outcome) ? "sorry" : "happy");
        await stage.talk(shop, step.args.message || "Done.", true, 1.5);
        stage.street.leave(this.guest);
        shop.drawerGoal = 0;
        shop.price("");
      }
    }
  }
}
