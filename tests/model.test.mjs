import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, best, common, isDiamond, result, simulate, startShape } from "../public/model.js";
const P = (o = {}) => ({ ...DEFAULTS, ...o });
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} statt ${b}`);
const sum = (a) => a.reduce((x, y) => x + y, 0);

test("die heutige Form hat genau so viele Personen wie angegeben", () => {
  near(sum(startShape(P()).flat()), 1000);
  const own = startShape(P({ headcount: [400, 300, 150, 80, 70] })).map(sum);
  [400, 300, 150, 80, 70].forEach((x, i) => near(own[i], x));
});

test("ohne Veränderung bleibt die Einheit, wie sie ist", () => {
  // Wächst alles weiter wie bisher und ändert KI nichts, müssen gleich viele Einstellungen die Form halten.
  const p = P({ ai: 0, growth: 0.05, startGrowth: 0.05 });
  const rows = simulate(p, 1);
  for (const r of rows) {
    r.have.forEach((x, l) => near(x, r.need[l], 1e-6 * r.need[l]));
    near(r.bench, 0); near(sum(r.lateral), 0); near(r.lead, 1);
  }
  assert.equal(best(p).hire, 1);
});

test("Personen gehen nicht verloren", () => {
  const p = P({ growth: 0.08, ai: 0.4, hireable: 0.6 }), rows = simulate(p, 0.7);
  for (let t = 1; t < rows.length; t++) {
    const a = rows[t - 1], b = rows[t];
    const left = sum(a.shape.map((x, l) => x * (1 - p.attrition[l])));
    near(sum(b.have), left + b.graduates, 1e-6);
  }
});

test("Umsatz und Kosten des ersten Jahres von Hand", () => {
  const p = P({ ai: 0, passOn: 0 }), r = simulate(p, 1)[0], h = startShape(p).map(sum);
  const revenue = sum(h.map((x, l) => (x * p.rate[l] * 220 * p.utilisation[l]) / 1000));
  const cost = sum(h.map((x, l) => x * (p.pay[l] * 1.21 + 18))) + startShape(p)[0][0] * 10;
  near(r.revenue, revenue, 1e-6); near(r.cost, cost, 1e-6);
});

test("Vertragsform zählt erst, wenn KI Arbeit spart", () => {
  near(result(P({ ai: 0, fixedPrice: 0 }), 0.8), result(P({ ai: 0, fixedPrice: 1 }), 0.8), 1e-6);
  assert.ok(result(P({ fixedPrice: 1, passOn: 0 }), 0.8) > result(P({ fixedPrice: 0 }), 0.8));
  near(result(P({ fixedPrice: 1, passOn: 1 }), 0.8), result(P({ fixedPrice: 0 }), 0.8), 1e-6);
});

test("Lücken, Leerlauf und Führung haben die richtigen Vorzeichen", () => {
  const few = simulate(P(), 0), many = simulate(P(), 1.5);
  assert.ok(sum(few.map((r) => sum(r.lateral))) > sum(many.map((r) => sum(r.lateral))));
  assert.ok(sum(many.map((r) => r.bench)) > sum(few.map((r) => r.bench)));
  for (const r of [...few, ...many]) { assert.ok(r.lead > 0 && r.lead <= 1); assert.ok(r.bench >= -1e-9); r.gap.forEach((x) => assert.ok(x >= -1e-9)); }
});

test("die Suche findet dieselbe Zahl wie alle 151 Möglichkeiten", () => {
  for (const growth of [-0.04, -0.01, 0.02, 0.05, 0.08, 0.12]) for (const ai of [0, 0.15, 0.3, 0.45, 0.6, 0.8]) {
    const p = P({ growth, ai });
    let top = 0;
    for (let i = 1; i <= 150; i++) if (result(p, i / 100) > result(p, top / 100) + 1e-9) top = i;
    near(result(p, best(p).hire), result(p, top / 100), 1e-6);
  }
});

test("die gemeinsame Zahl hat den kleinsten größten Verlust", () => {
  const views = [[0.01, 0.45], [0.05, 0.25], [0.09, 0.15]].map(([growth, ai]) => P({ growth, ai })), c = common(views);
  const worst = (h) => Math.max(...views.map((v, k) => c.tops[k].total - result(v, h)));
  near(c.worst, worst(c.hire));
  for (const d of [-0.05, -0.01, 0.01, 0.05]) assert.ok(worst(c.hire + d) >= c.worst - 1e-9);
  near(common([views[1]]).worst, 0);
});

test("Raute heißt mehr Leute in der Mitte als im Einstieg", () => {
  assert.equal(isDiamond([100, 60, 41, 5, 5]), true);
  assert.equal(isDiamond([100, 60, 39, 90, 90]), false);
});
