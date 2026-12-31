import { QUESTIONS, write } from "./answers.js";
const $ = (id) => document.getElementById(id), mark = Math.random().toString(36).slice(2, 6);
const make = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const state = new Map(QUESTIONS.map((q) => [q.key, { value: null, skip: false, sure: false }]));

for (const q of QUESTIONS) {
  const id = "q-" + q.key, s = state.get(q.key);
  const input = make("input", { type: "range", id, min: q.min, max: q.max, step: q.step, value: q.mid });
  const out = make("output", { id: id + "-v" }); out.htmlFor = id;
  const ends = make("p", { className: "ends" }, make("span", { textContent: q.say(q.min) }), make("span", { textContent: q.say(q.max) })); ends.setAttribute("aria-hidden", "true");
  const sure = make("input", { type: "checkbox", id: id + "-n" }), skip = make("input", { type: "checkbox", id: id + "-x" });
  input.setAttribute("aria-describedby", id + "-h");
  const set = () => {
    s.value = +input.value; s.skip = false;
    // Was 2027 wegfällt, ist 2031 immer noch weg. Der andere Regler zieht mit.
    const now = state.get("ai27"), later = state.get("ai31");
    if (now.value !== null && later.value !== null && now.value > later.value) q.key === "ai27" ? (later.value = Math.ceil(now.value / 5) * 5) : (now.value = later.value);
    draw();
  };
  // Auch wer den Regler in der Mitte lassen will, muss ihn einmal anfassen.
  input.addEventListener("input", set); input.addEventListener("click", set);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); set(); } });
  sure.addEventListener("change", () => { s.sure = sure.checked; draw(); });
  skip.addEventListener("change", () => { s.skip = skip.checked; draw(); });
  $("form").append(make("div", { className: "question" }, make("label", { htmlFor: id, textContent: q.ask }), make("p", { className: "note", id: id + "-h", textContent: q.hint }), out, input, ends,
    make("p", { className: "ticks" }, make("label", {}, sure, " Dafür habe ich Zahlen"), make("label", {}, skip, " Das weiß ich nicht"))));
}
const done = (s) => s.skip || s.value !== null, given = (s) => !s.skip && s.value !== null;
const text = () => {
  const all = [...state.values()];
  return write({ values: all.map((s) => (given(s) ? s.value : null)), sure: all.flatMap((s, i) => (given(s) && s.sure ? [i] : [])) }, $("label").value, mark);
};
function draw() {
  for (const q of QUESTIONS) {
    const s = state.get(q.key), id = "q-" + q.key, says = s.skip ? "weiß ich nicht" : s.value === null ? "noch offen" : q.say(s.value);
    $(id + "-v").textContent = says; $(id + "-v").className = given(s) ? "set" : "";
    if (s.value !== null) $(id).value = s.value;
    $(id).className = given(s) ? "set" : ""; $(id).setAttribute("aria-valuetext", says);
    $(id + "-x").checked = s.skip; $(id + "-n").disabled = s.skip;
  }
  const all = [...state.values()], open = all.filter((s) => !done(s)).length, empty = !open && !all.some(given), stop = open > 0 || empty;
  $("state").textContent = open ? `${open === 1 ? "Eine Frage ist" : open + " Fragen sind"} noch offen.` : empty ? "Bitte mindestens eine Frage beantworten." : "Kopieren und zurück an das CEO Office schicken.";
  $("out").hidden = $("copy").disabled = stop; $("send").hidden = stop || !navigator.share;
  if (!stop) $("out").textContent = text();
}
$("form").addEventListener("submit", (e) => e.preventDefault());
$("label").addEventListener("input", draw);
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(text()); $("copy").textContent = "Kopiert"; }
  catch { getSelection().selectAllChildren($("out")); $("copy").textContent = "Markiert, jetzt kopieren"; }
  setTimeout(() => ($("copy").textContent = "Antwort kopieren"), 2500);
});
$("send").addEventListener("click", () => navigator.share({ text: text() }).catch(() => {}));
draw();
