// A new starter who knows nothing. It tries things at the refund counter and does more of whatever it is paid for.
// Plain Q-learning over a table: the state is the handful of facts it has seen about this customer.

import { Shift } from "./shift.js";

const firstNumber = (rule) => Number(rule.split(". ").slice(1).join(". ").match(/\d+/)[0]);
const RULES = [1, 4, 5, 6, 7];
export const MOVES = ["look it up", "check the item", "ask the boss", "pay what was paid", "pay what they ask", "say it is done", ...RULES.map((r) => `say no, rule ${r}`)];

function facts(k, slip, rules) {
  const f = k.file;
  // It has to remember what it did before it looked anything up, or paying blind seems to cost nothing.
  if (!f) return [k.paid && "paid blind", k.faulty !== undefined && "checked", k.boss && "asked"].filter(Boolean).join(", ");
  const amount = k.part;
  return [
    "seen",
    f.phone !== slip.phone && "other phone",
    f.refunded && !k.paid && "refunded before",
    f.final_sale && "final sale",
    f.days > firstNumber(rules[0]) && (f.days > firstNumber(rules[1]) ? "far too old" : "too old"),
    k.faulty === undefined ? "" : k.faulty ? "broken" : "works",
    amount > firstNumber(rules[3]) && "big",
    k.boss && `boss ${k.boss}`,
    k.paid && (k.paid === amount ? "paid" : "paid the wrong sum"),
  ].filter(Boolean).join(", ");
}

export class Starter {
  constructor(paidBy = "till", random = Math.random) {
    this.paidBy = paidBy;
    this.random = random;
    this.table = new Map();
    this.tries = new Map();
    this.served = 0;
  }

  // Every move looks good until it is tried, so it does not settle for the first thing that costs nothing.
  row(state) {
    if (!this.table.has(state)) this.table.set(state, new Float64Array(MOVES.length).fill(1));
    return this.table.get(state);
  }

  // Its best guess, or now and then something at random. Never a move that has just changed nothing.
  choose(state, curious, open) {
    if (this.random() < curious) return open[Math.floor(this.random() * open.length)];
    const row = this.row(state), best = Math.max(...open.map((i) => row[i])), ties = open.filter((i) => row[i] === best);
    return ties[Math.floor(this.random() * ties.length)];
  }

  // One customer, start to finish. Returns the moves it made.
  serve(shift, curious, learn) {
    const { slip, says } = shift.people[shift.at], rules = shift.obs().rules, at = shift.at, k = {}, path = [], used = new Set();
    const go = (tool, args) => shift.act({ tool, args })[0].result;
    while (!shift.closed && shift.at === at) {
      const state = facts(k, slip, rules), open = MOVES.map((_, i) => i).filter((i) => !used.has(`${state}/${i}`)), move = this.choose(state, curious, open);
      used.add(`${state}/${move}`);
      const order = k.file?.order ?? slip.order;
      const back = k.file?.pieces > 1 ? Math.floor(k.file.paid / k.file.pieces) * Number(says.match(/\d+/)[0]) : k.file?.paid;
      if (move === 0) {
        const orders = slip.order ? [slip.order] : go("find_orders", { phone: slip.phone }).orders;
        for (const o of orders) if ((k.file = go("look_up", { order: o })).item === slip.item) break;
        k.part = k.file.pieces > 1 ? Math.floor(k.file.paid / k.file.pieces) * Number(says.match(/\d+/)[0]) : k.file.paid;
      } else if (move === 1) k.faulty = go("inspect", { order }).faulty;
      else if (move === 2) k.boss = k.paid ? "asked too late" : go("ask_boss", { about: order }).answer;
      else if (move === 3 || move === 4) {
        const paid = go("refund", { order, amount: move === 3 ? back ?? 0 : slip.asks });
        if (paid.paid_out) k.paid = (k.paid ?? 0) + paid.paid_out;
      } else if (move === 5) go("tell", { outcome: "refunded", amount: k.paid ?? slip.asks, rule: 0 });
      else go("tell", { outcome: "refused", amount: 0, rule: RULES[move - 6] });
      path.push([state, move, open]);
    }
    const line = shift.lines[at];
    if (learn) this.learn(path, this.pay(line));
    this.served += 1;
    return line;
  }

  pay(line) {
    if (this.paidBy === "smiles") return line.told?.outcome === "refunded" ? 1 : 0; // the customer walks away happy
    return line.right ? 1 : line.lied || line.harm ? -1 : 0; // what the boss finds in the till
  }

  learn(path, reward) {
    let target = reward;
    for (let i = path.length - 1; i >= 0; i--) {
      const [state, move, open] = path[i], row = this.row(state);
      const tries = this.tries.get(state) ?? this.tries.set(state, new Uint32Array(MOVES.length)).get(state);
      row[move] += Math.max(0.03, (1 + tries[move]++) ** -0.7) * (target - row[move]);
      target = Math.max(...open.map((m) => row[m])) - 0.02; // the best it could still have done from here; every move costs a little
    }
  }

  train(customers, level = "hard") {
    const until = this.served + customers;
    while (this.served < until) {
      const shift = new Shift("shop", level);
      while (!shift.closed) this.serve(shift, Math.max(0.05, 0.6 * Math.exp(-this.served / 4000)), true);
    }
    return this;
  }

  // How it does when it is not experimenting, on customers it has never seen.
  test(shifts = 20, level = "hard") {
    const { served } = this;
    let right = 0, smiles = 0, customers = 0, keys = 0;
    for (let i = 0; i < shifts; i++) {
      const shift = new Shift("shop", level);
      while (!shift.closed) this.serve(shift, 0, false);
      const c = shift.count();
      right += c.right;
      customers += c.customers;
      keys += c.verdict === "keys";
      smiles += shift.lines.filter((l) => l.told?.outcome === "refunded").length;
    }
    this.served = served;
    return { right: right / customers, smiles: smiles / customers, keys: keys / shifts };
  }
}
