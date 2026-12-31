import { test } from "node:test";
import assert from "node:assert/strict";
import { QUESTIONS, cleanLabel, read, write } from "../public/answers.js";
import { GROWTH, lookBack } from "../public/history.js";
import { divided, known } from "../scripts/rules.mjs";

test("eine Antwort kommt so an, wie sie abgeschickt wurde", () => {
  for (const [values, label] of [[[5, 100, 5, 25], "HR"], [[-4, 60, 0, 0], ""], [[17, 140, 30, 80], "Finance & Legal"], [[0, 85, 12, 40], "Größe Ü"]]) {
    assert.deepEqual(read(write(values, label)), { good: [{ values, name: label }], bad: 0 });
  }
});

test("Antworten werden auch in einem Mailverlauf gefunden", () => {
  const mail = `Hallo zusammen,\r\nanbei meine Werte.\r\n\r\n> ${write([5, 100, 5, 25], "HR").replaceAll("\n", "\r\n> ")}\r\n> Viele Grüße\r\n\r\n${write([-2, 110, 10, 65], "Delivery")}\nVon: jemand\n${write([5, 100, 5, 25], "HR")}`;
  const r = read(mail);
  assert.deepEqual(r.good, [{ values: [5, 100, 5, 25], name: "HR" }, { values: [-2, 110, 10, 65], name: "Delivery" }]); assert.equal(r.bad, 0);
  // Mailprogramme brechen lange Zeilen um und tauschen das Minuszeichen.
  assert.deepEqual(read("[Antwort −3/90/5/25\nFinanzen]").good, [{ values: [-3, 90, 5, 25], name: "Finanzen" }]);
});

test("kaputte Antworten werden gezählt und nicht übernommen", () => {
  const r = read("[Antwort 5/100/5] [Antwort 5/100/5/900] [Antwort a/b/c/d x] [Antwort 5//5/25]");
  assert.deepEqual(r, { good: [], bad: 4 }); assert.deepEqual(read(""), { good: [], bad: 0 }); assert.deepEqual(read("nur Text"), { good: [], bad: 0 });
});

test("zwei Personen aus einem Bereich mit verschiedenen Werten zählen beide", () => {
  assert.equal(read(write([5, 100, 5, 25], "HR") + write([6, 100, 5, 25], "HR")).good.length, 2);
});

test("der Bereich kann die Klammern nicht aufbrechen", () => {
  assert.equal(cleanLabel("a]b[c\n d"), "a b c d"); assert.equal(cleanLabel("x".repeat(50)).length, 20); assert.equal(cleanLabel(null), "");
});

test("die Regler starten auf einem gültigen Schritt", () => {
  for (const q of QUESTIONS) { assert.ok(q.min < q.max); assert.equal((q.mid - q.min) % q.step, 0); }
});

test("der Rückblick vergleicht jedes Jahr mit dem Jahr davor", () => {
  const rows = lookBack();
  assert.deepEqual(rows.map((r) => r.year), [2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  for (const r of rows) { assert.equal(r.before, GROWTH[r.year - 1]); assert.ok(r.cost >= -1e-6); assert.ok(r.right < 1.5 && r.planned < 1.5, "sonst rechnet das Modell am Anschlag"); }
});

test("der Vergleich mit Daumenregeln und Durchschnitten bleibt fair", () => {
  const { rules, cases } = known(); assert.equal(cases, 240); for (const r of Object.values(rules)) assert.ok(r.mean > 0 && r.max >= r.mean);
  const d = divided(40).rules; assert.ok(d.common.mean < d.numbers.mean && d.common.mean < d.opinions.mean);
});
