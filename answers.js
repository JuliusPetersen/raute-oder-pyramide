// Antworten aus dem Fragebogen. Sie reisen als Text in einer Mail, die Seite speichert und verschickt nichts.
export const QUESTIONS = [
  { key: "growth", name: "Nachfrage", ask: "Wie viel mehr Projektarbeit haben wir 2027 als 2026?", hint: "In den ersten neun Monaten 2026 wuchs Capgemini in der Region mit Deutschland um 2,8 Prozent. Die Strategieberatung wuchs weltweit um 12,2, mit Zukäufen. Der deutsche Beratungsmarkt kam 2025 auf 0,5.", min: -4, max: 17, step: 1, mid: 6, say: (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)} %` },
  { key: "leave", name: "Fluktuation", ask: "Wie viele Leute gehen 2027, gemessen an heute?", hint: "100 Prozent heißt so viele wie heute. 2025 gingen im Konzern 22 von 100 Leuten auf den Einstiegsstufen und 17 von 100 eine Stufe darüber.", min: 60, max: 140, step: 5, mid: 100, say: (v) => `${v} % von heute` },
  { key: "ai27", name: "KI im Jahr 2027", ask: "Wie viel der heutigen Einstiegsarbeit fällt 2027 durch KI weg?", hint: "Gemeint ist Arbeit, für die niemand mehr gebraucht wird. Dass etwas schneller geht, reicht nicht.", min: 0, max: 30, step: 1, mid: 15, say: (v) => `${v} %` },
  { key: "ai31", name: "KI bis 2031", ask: "Und wie viel ist es im Jahr 2031?", hint: "Wieder gemessen an der Einstiegsarbeit von heute.", min: 0, max: 80, step: 5, mid: 40, say: (v) => `${v} %` }
];
export const MAX_ANSWERS = 10;
export const cleanLabel = (s) => String(s ?? "").replace(/[\[\]#>|\s]+/g, " ").trim().slice(0, 20).trim();

// Die Kennung trennt zwei gleiche Antworten verschiedener Leute von einer doppelt kopierten Mail.
export function write(values, label, id = "") {
  const name = cleanLabel(label);
  return [`Meine Einschätzung${name ? ` (${name})` : ""}`, ...QUESTIONS.map((q, i) => `${q.name}: ${q.say(values[i])}`), `[Antwort ${values.join("/")}${id ? " #" + id : ""}${name ? " " + name : ""}]`].join("\n");
}

// Findet alle Antworten in beliebigem Text, auch in ganzen Mailverläufen. Mailprogramme tauschen Striche, brechen Zeilen um und setzen > davor.
export function read(text) {
  const clean = String(text).replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, "").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\r?\n[>|\s]*/g, "\n");
  const good = [], seen = new Set(), found = [...clean.matchAll(/\[\s*Antwort\s+([+-]?\d[^[\]]*)\]/gi)];
  let bad = (clean.match(/\[\s*Antwort\s+[+-]?\d/gi) || []).length - found.length;
  for (const [, body] of found) {
    const m = body.match(/^((?:[+-]?\d+\s*\/\s*)*[+-]?\d+)(?:\s+#(\w+))?(?:\s+([^/]*))?$/), values = m ? m[1].split("/").map(Number) : [], name = cleanLabel(m?.[3]);
    if (values.length !== QUESTIONS.length || !values.every((v, i) => v >= QUESTIONS[i].min && v <= QUESTIONS[i].max)) { bad++; continue; }
    const key = [m[2], name, ...values].join("|");
    if (!seen.has(key)) { seen.add(key); good.push(m[2] ? { values, name, id: m[2] } : { values, name }); }
  }
  return { good, bad };
}
