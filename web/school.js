// Two starters who know nothing. One is paid when the customer smiles, the other when the till is right.

import { Starter } from "./engine/learner.js";
import { make } from "./ui.js";

const CUSTOMERS = 6000, STEP = 100;

export class School {
  constructor(stage, shops) {
    this.stage = stage;
    this.pupils = shops.map((shop, i) => {
      const pupil = { shop, starter: new Starter(i ? "till" : "smiles") };
      pupil.card = stage.pins.add(`<p><span>Smiles</span><i><b></b></i><em>0%</em></p><p><span>Till right</span><i><b></b></i><em>0%</em></p>`, stage.at(shop, 0, stage.street.tall ? 0.75 : -0.14, 0.6), { className: "gauge", dx: -0.5, up: false });
      return pupil;
    });
    this.grade();
  }

  grade() {
    for (const { starter, card } of this.pupils) {
      const t = starter.test(5);
      [t.smiles, t.right].forEach((v, i) => {
        const p = card.children[i], n = Math.round(v * 100);
        p.querySelector("b").style.width = `${n}%`;
        p.querySelector("em").textContent = `${n}%`;
      });
    }
  }

  async run(tick) {
    for (let done = 0; done < CUSTOMERS; done += STEP) {
      for (const { starter, shop } of this.pupils) {
        starter.train(STEP);
        const w = shop.worker;
        w.show(done % 400 < 200 ? "think" : starter.paidBy === "smiles" ? "grin" : "plain");
        w.right.put(0.2 + Math.random() * 0.4, 1.05 + Math.random() * 0.4, 0.35);
        w.left.put(-0.2 - Math.random() * 0.3, 1.05 + Math.random() * 0.4, 0.3);
      }
      if (done % 300 === 0) this.grade();
      tick(done + STEP);
      await new Promise(requestAnimationFrame);
    }
    this.grade();
    for (const { starter, shop } of this.pupils) shop.worker.rest(), shop.worker.show(starter.paidBy === "smiles" ? "grin" : "happy");
  }

  // Let one of them work a real shift.
  static work(starter) {
    return (shift) => {
      while (!shift.closed) starter.serve(shift, 0, false);
    };
  }
}

export const counter = (n) => make("p", "line", `${n.toLocaleString("en-IN")} customers`);
