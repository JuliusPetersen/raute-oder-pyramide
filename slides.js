// Baut aus der Vorlage zwei bearbeitbare PowerPoint-Folien. Die Bibliothek liegt auf dieser Seite und lädt erst beim Klick.
const INK = "1D1842", INK2 = "58527C", VIOLET = "5B4FC0", LINE = "D5D1E6", WASH = "F2F0F9", MARK = "F0A01E", FONT = "Arial";
let loading = null;
const library = () => (loading ??= new Promise((ok, fail) => {
  const s = document.createElement("script");
  s.src = "vendor/pptxgen.bundle.js"; s.onload = () => ok(window.PptxGenJS); s.onerror = () => { loading = null; s.remove(); fail(new Error("Bibliothek fehlt")); };
  document.head.append(s);
}));

// Die Balken sind normale Formen. Ein eingebettetes Diagramm fehlte beim Test in Keynote und in der Vorschau am Mac.
function bars(x, slide, list, mark) {
  const left = 2.55, width = 3.9, top = 2.75, row = Math.min(0.62, 3.1 / list.length), high = Math.max(110, mark, ...list.map((b) => b.hi)), X = (v) => left + (v / high) * width;
  const small = { fontFace: FONT, margin: 0, valign: "middle" }, bottom = top + row * list.length;
  const line = (v, w, color) => slide.addShape(x.ShapeType.rect, { x: X(v) - w / 2, y: top - 0.05, w, h: bottom - top + 0.05, fill: { color }, line: { color, width: 0 } });
  for (const [v, text] of [[0, "0"], [50, "50"], [100, "100, heute"]]) { line(v, 0.014, LINE); slide.addText(text, { ...small, x: X(v) - 0.6, y: bottom + 0.04, w: 1.2, h: 0.25, fontSize: 10, color: INK2, align: "center" }); }
  list.forEach((b, i) => {
    const y = top + row * i, h = Math.min(0.28, row * 0.55), at = y + (row - h) / 2, w = Math.max(0.05, X(b.hi) - X(b.lo));
    slide.addText(b.label, { ...small, x: 0.6, y, w: 1.9, h: row, fontSize: 12, color: INK });
    slide.addShape(x.ShapeType.rect, { x: X(b.lo), y: at, w, h, fill: { color: VIOLET }, line: { color: VIOLET, width: 0 } });
    // Liegt der Strich für den Vorschlag dort, wo die Zahl stünde, rückt sie auf seine andere Seite.
    const right = X(b.lo) + w, free = (from) => X(mark) < from - 0.02 || X(mark) > from + 0.36;
    slide.addText(String(b.lo), { ...small, x: (free(X(b.lo) - 0.38) ? X(b.lo) : X(mark)) - 0.56, y: at, w: 0.5, h, fontSize: 11, bold: true, color: INK, align: "right" });
    if (b.hi !== b.lo) slide.addText(String(b.hi), { ...small, x: (free(right + 0.02) ? right : X(mark)) + 0.06, y: at, w: 0.5, h, fontSize: 11, bold: true, color: INK });
  });
  line(mark, 0.035, MARK);
  slide.addText(`Vorschlag ${mark}`, { ...small, x: X(mark) - 0.8, y: top - 0.33, w: 1.6, h: 0.25, fontSize: 11, bold: true, color: INK, align: "center" });
}

export async function buildDeck(d) {
  const x = new (await library())();
  x.layout = "LAYOUT_WIDE"; x.title = "Einstellungen 2027"; x.theme = { headFontFace: FONT, bodyFontFace: FONT };
  // Echte Titelfelder, damit Gliederung, Suche und Vorlesehilfen in PowerPoint die Überschrift finden.
  x.defineSlideMaster({ title: "VORLAGE", background: { color: "FFFFFF" }, objects: [{ placeholder: { options: { name: "titel", type: "title", x: 0.6, y: 0.45, w: 12.1, h: 0.85, fontSize: 26, bold: true, color: INK, fontFace: FONT, align: "left", valign: "top", margin: 0 }, text: "" } }] });
  const say = { fontFace: FONT, color: INK, valign: "top", margin: 0 };
  const frame = (title, notes) => {
    const s = x.addSlide({ masterName: "VORLAGE" });
    s.addText(title, { placeholder: "titel" });
    s.addText(d.source, { ...say, x: 0.6, y: 6.92, w: 12.1, h: 0.3, fontSize: 10, color: INK2 });
    s.addNotes(notes);
    return s;
  };
  const rule = (top) => [{ type: top ? "solid" : "none", color: LINE, pt: 1 }, { type: "none" }, { type: "solid", color: LINE, pt: 1 }, { type: "none" }];
  const cell = (text, options = {}) => ({ text, options: { fontFace: FONT, fontSize: 14, color: INK, valign: "middle", border: rule(false), margin: [0.05, 0.1, 0.05, 0.06], ...options } });
  const table = (s, { head, rows, hot = -1 }, box, { size = 14, right = [], height = 0.5 } = {}) => {
    const side = (i) => (right.includes(i) ? "right" : "left");
    s.addTable([head.map((t, i) => cell(t, { bold: true, fontSize: size - 2, color: INK2, fill: { color: WASH }, align: side(i) })), ...rows.map((r, k) => r.map((t, i) => cell(t, { fontSize: size, align: side(i), bold: k === hot || i === 0, ...(k === hot ? { fill: { color: "FDF0D8" } } : {}) })))], { ...box, rowH: [0.4, ...rows.map(() => height)] });
  };

  const one = frame(d.title, d.notes);
  one.addText(d.under, { ...say, x: 0.6, y: 1.0, w: 12.1, h: 0.35, fontSize: 15, color: INK2 });
  one.addText(d.was, { ...say, x: 0.6, y: 4.62, w: 6.6, h: 0.34, fontSize: 10, color: INK2 });
  table(one, d.options, { x: 0.6, y: 1.6, w: 6.6, colW: [2.75, 1.3, 1.05, 1.5] }, { size: 14, right: [1, 2, 3], height: 0.44 });
  one.addText(d.side.head, { ...say, x: 7.7, y: 1.62, w: 5, h: 0.35, fontSize: 14, bold: true });
  if (d.side.sum) {
    const last = d.side.sum.length - 1, plain = rule(false).map(() => ({ type: "none" }));
    one.addTable(d.side.sum.map(([t, n], i) => [cell(t, { fontSize: 14, bold: i === last, border: i === last ? rule(true) : plain }), cell(n, { fontSize: i === last ? 18 : 14, bold: i === last, align: "right", border: i === last ? rule(true) : plain })]), { x: 7.7, y: 1.98, w: 5, colW: [3.8, 1.2], rowH: [0.3, 0.3, 0.3, 0.42] });
    if (d.side.text) one.addText(d.side.text, { ...say, x: 7.7, y: 3.34, w: 5, h: 0.3, fontSize: 12, color: INK2, fit: "shrink" });
  } else one.addText(d.side.text, { ...say, x: 7.7, y: 1.98, w: 5, h: 1.3, fontSize: 13, fit: "shrink" });
  if (d.scenes) table(one, d.scenes, { x: 7.7, y: d.side.sum ? (d.side.text ? 3.68 : 3.58) : 3.36, w: 5, colW: [3.0, 0.85, 1.15] }, { size: 12, right: [1, 2], height: 0.3 });
  one.addShape(x.ShapeType.rect, { x: 0.6, y: 5.0, w: 12.1, h: 1.8, fill: { color: WASH }, line: { color: WASH, width: 0 } });
  one.addText("Beschluss", { ...say, x: 0.85, y: 5.1, w: 11.6, h: 0.3, fontSize: 14, bold: true });
  d.decide.forEach((text, i) => [[`${i + 1}.`, 0.85, 0.3], [text, 1.2, 11.3]].forEach(([t, at, w]) => one.addText(t, { ...say, x: at, y: 5.43 + i * 0.33, w, h: 0.31, fontSize: 14 })));

  const two = frame(d.table.title, d.table.notes);
  two.addText(d.barTitle, { ...say, x: 0.6, y: 1.5, w: 6, h: 0.55, fontSize: 13, bold: true });
  if (d.barNote) two.addText(d.barNote, { ...say, x: 0.6, y: 2.0, w: 6, h: 0.4, fontSize: 10, color: INK2 });
  bars(x, two, d.bars, d.mark);
  table(two, d.table, { x: 6.95, y: 1.45, w: 5.75, colW: d.table.widths }, { size: 12, height: 0.6 });
  if (d.table.close) two.addText(d.table.close, { ...say, x: 0.6, y: 6.2, w: 12.1, h: 0.6, fontSize: 14, fit: "shrink" });
  return x;
}
