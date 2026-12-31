import { test } from "node:test";
import assert from "node:assert/strict";
import { QUESTIONS, cleanLabel, parse, read, tokens, write } from "../public/answers.js";
import { GROWTH, lookBack } from "../public/history.js";

const A = (values, ...sure) => ({ values, sure });
test("eine Antwort kommt so an, wie sie abgeschickt wurde", () => {
  for (const [answer, label] of [[A([5, 100, 5, 25, 0], 0, 1), "HR"], [A([-4, 60, 0, 0, 0]), ""], [A([17, 140, 30, 80, 40], 4), "Finance & Legal"], [A([null, 85, null, 40, null], 1), "Größe Ü"], [A([null, null, null, null, 3]), "HR"]]) {
    assert.deepEqual(read(write(answer, label)), { good: [{ ...answer, name: label }], bad: 0 }); assert.deepEqual(parse(tokens(answer)), answer);
  }
});

test("Antworten werden auch in einem Mailverlauf gefunden", () => {
  const hr = A([5, 100, 5, 25, 0], 1), delivery = A([-2, null, 10, 65, 5]);
  const mail = `Hallo zusammen,\r\nanbei meine Werte.\r\n\r\n> ${write(hr, "HR").replaceAll("\n", "\r\n> ")}\r\n> Viele Grüße\r\n\r\n${write(delivery, "Delivery")}\nVon: jemand\n${write(hr, "HR")}`;
  assert.deepEqual(read(mail), { good: [{ ...hr, name: "HR" }, { ...delivery, name: "Delivery" }], bad: 0 });
  // Mailprogramme brechen lange Zeilen um und tauschen das Minuszeichen.
  assert.deepEqual(read("[Antwort −3/90/5/25/0\nFinanzen]").good, [{ ...A([-3, 90, 5, 25, 0]), name: "Finanzen" }]);
});

test("kaputte Antworten werden gezählt und nicht übernommen", () => {
  assert.deepEqual(read("[Antwort 5/100/5/25] [Antwort 5/100/5/25/900] [Antwort 5//5/25/0] [Antwort -/-/-/-/-]"), { good: [], bad: 4 });
  assert.deepEqual(read(""), { good: [], bad: 0 }); assert.deepEqual(read("nur Text"), { good: [], bad: 0 });
});

test("zwei Personen aus einem Bereich mit verschiedenen Werten zählen beide", () => {
  assert.equal(read(write(A([5, 100, 5, 25, 0]), "HR") + write(A([6, 100, 5, 25, 0]), "HR")).good.length, 2);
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

test("was Mailprogramme anrichten, stört nicht", () => {
  const want = [{ ...A([-3, null, 5, 25, 0], 2), name: "HR" }];
  for (const x of ["[Antwort –3/–/5!/25/0 HR]", "[Antwort \u20113/-/5!/25/0 HR]", "[antwort -3 / - / 5 ! / 25 / 0 HR]", "[Ant\u00adwort -3/-/\u200b5!/25/0 HR]", "> [Antwort -3/-/5!/25/0\n> > HR]", "[Antwort -3/-/\r\n> 5!/25/0 HR]"]) assert.deepEqual(read(x).good, want, x);
  assert.deepEqual(read("[Antwort +5/100/5/25/0]").good, [{ ...A([5, 100, 5, 25, 0]), name: "" }]); assert.deepEqual(read("[Antwort -/100/5/25/0]").good, [{ ...A([null, 100, 5, 25, 0]), name: "" }]);
  assert.deepEqual(read("Betreff: [Antwort erforderlich] und [Antwort - bitte lesen]"), { good: [], bad: 0 });
  assert.deepEqual(read("[Antwort 5/100/5/25/0 HR\n[Antwort 2/105/10/65/0]"), { good: [{ ...A([2, 105, 10, 65, 0]), name: "" }], bad: 1 });
});

test("gleiche Antworten verschiedener Leute zählen einzeln, dieselbe Mail zweimal nicht", () => {
  const same = A([5, 100, 5, 25, 0], 0), a = write(same, "", "k3f9"), b = write(same, "", "p0aa");
  assert.equal(read(a + b).good.length, 2); assert.equal(read(a + "\n> " + a.replaceAll("\n", "\n> ")).good.length, 1);
  assert.deepEqual(read(write(same, "HR", "k3f9")).good, [{ ...same, name: "HR", id: "k3f9" }]);
});
