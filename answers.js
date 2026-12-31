// Antworten aus dem Fragebogen. Sie reisen als Text in einer Mail, die Seite speichert und verschickt nichts.
export const QUESTIONS = [
  { key: "growth", name: "Nachfrage", ask: "Wie viel mehr Projektarbeit haben wir 2027 als 2026?", hint: "Zum Vergleich: Die Strategieberatung von Capgemini wuchs weltweit 2024 um 3,2 Prozent, 2025 um 2,4 und in den ersten neun Monaten 2026 um 12,2, jeweils mit Zukäufen.", min: -4, max: 17, step: 1, mid: 6, say: (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)} %` },
  { key: "leave", name: "Fluktuation", ask: "Wie viele Leute gehen 2027, gemessen an heute?", hint: "100 Prozent heißt so viele wie heute. Im Konzern lag die Fluktuation in den Einstiegsstufen 2023 rund 15 Prozent höher als 2025.", min: 60, max: 140, step: 5, mid: 100, say: (v) => `${v} % von heute` },
  { key: "ai27", name: "KI im Jahr 2027", ask: "Wie viel der heutigen Einstiegsarbeit fällt 2027 durch KI weg?", hint: "Gemeint ist Arbeit, für die niemand mehr gebraucht wird. Dass etwas schneller geht, reicht nicht.", min: 0, max: 30, step: 1, mid: 15, say: (v) => `${v} %` },
  { key: "ai31", name: "KI bis 2031", ask: "Und wie viel ist es im Jahr 2031?", hint: "Wieder gemessen an der Einstiegsarbeit von heute.", min: 0, max: 80, step: 5, mid: 40, say: (v) => `${v} %` }
];
export const MAX_ANSWERS = 10;
export const cleanLabel = (s) => String(s ?? "").replace(/[\[\]\s]+/g, " ").trim().slice(0, 20).trim();

export function write(values, label) {
  const name = cleanLabel(label);
  return [`Meine Einschätzung${name ? ` (${name})` : ""}`, ...QUESTIONS.map((q, i) => `${q.name}: ${q.say(values[i])}`), `[Antwort ${values.join("/")}${name ? " " + name : ""}]`].join("\n");
}

// Findet alle Antworten in beliebigem Text, auch in ganzen Mailverläufen. Doppelte zählen einmal.
export function read(text) {
  const good = [], seen = new Set();
  let bad = 0;
  for (const [, raw, label] of String(text).matchAll(/\[Antwort\s+([^\]\s]+)(?:\s+([^\]]*))?\]/g)) {
    const values = raw.replaceAll("−", "-").split("/").map((x) => (/^-?\d+$/.test(x) ? Number(x) : NaN)), name = cleanLabel(label);
    if (values.length !== QUESTIONS.length || !values.every((v, i) => v >= QUESTIONS[i].min && v <= QUESTIONS[i].max)) { bad++; continue; }
    const id = values.join("/") + "|" + name;
    if (!seen.has(id)) { seen.add(id); good.push({ values, name }); }
  }
  return { good, bad };
}
