import { QUESTIONS, write } from "./answers.js";
const $ = (id) => document.getElementById(id), touched = new Set(), mark = Math.random().toString(36).slice(2, 6);
for (const q of QUESTIONS) {
  const box = document.createElement("div"), id = "q-" + q.key;
  box.className = "question";
  const label = Object.assign(document.createElement("label"), { htmlFor: id, textContent: q.ask });
  const hint = Object.assign(document.createElement("p"), { className: "note", id: id + "-h", textContent: q.hint });
  const out = Object.assign(document.createElement("output"), { id: id + "-v", textContent: "noch offen, bitte auf die Linie klicken" });
  const input = Object.assign(document.createElement("input"), { type: "range", id, min: q.min, max: q.max, step: q.step, value: q.mid });
  const ends = document.createElement("p");
  ends.className = "ends"; ends.setAttribute("aria-hidden", "true");
  ends.append(Object.assign(document.createElement("span"), { textContent: q.say(q.min) }), Object.assign(document.createElement("span"), { textContent: q.say(q.max) }));
  out.htmlFor = id; input.setAttribute("aria-describedby", id + "-h"); input.setAttribute("aria-valuetext", "noch offen");
  const set = () => {
    // Was 2027 wegfällt, ist 2031 immer noch weg. Der andere Regler zieht mit.
    const now = $("q-ai27"), later = $("q-ai31");
    if (q.key === "ai27" && +later.value < +now.value) show(later, Math.ceil(now.value / 5) * 5);
    if (q.key === "ai31" && +now.value > +later.value) show(now, +later.value);
    touched.add(q.key); out.textContent = q.say(+input.value); out.className = "set"; input.className = "set"; input.setAttribute("aria-valuetext", q.say(+input.value)); draw();
  };
  // Auch wer den Regler in der Mitte lassen will, muss ihn einmal anfassen.
  input.addEventListener("input", set); input.addEventListener("click", set);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); set(); } });
  box.append(label, hint, out, input, ends); $("form").append(box);
}
function show(input, value) {
  const q = QUESTIONS.find((x) => input.id === "q-" + x.key);
  input.value = value;
  if (touched.has(q.key)) { $(input.id + "-v").textContent = q.say(value); input.setAttribute("aria-valuetext", q.say(value)); }
}
$("form").addEventListener("submit", (e) => e.preventDefault());
const text = () => write(QUESTIONS.map((q) => +$("q-" + q.key).value), $("label").value, mark);
function draw() {
  const open = QUESTIONS.length - touched.size;
  $("state").textContent = open ? `${open === 1 ? "Eine Frage ist" : open + " Fragen sind"} noch offen.` : "Kopieren und zurück an das CEO Office schicken.";
  $("out").hidden = open > 0; $("copy").disabled = open > 0; $("send").hidden = open > 0 || !navigator.share;
  if (!open) $("out").textContent = text();
}
$("label").addEventListener("input", draw);
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(text()); $("copy").textContent = "Kopiert"; }
  catch { getSelection().selectAllChildren($("out")); $("copy").textContent = "Markiert, jetzt kopieren"; }
  setTimeout(() => ($("copy").textContent = "Antwort kopieren"), 2500);
});
$("send").addEventListener("click", () => navigator.share({ text: text() }).catch(() => {}));
draw();
