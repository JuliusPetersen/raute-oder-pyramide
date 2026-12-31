// Baut aus der Vorlage zwei bearbeitbare PowerPoint-Folien. Die Bibliothek liegt auf dieser Seite und lädt erst beim Klick.
const INK = "1D1842", INK2 = "58527C", VIOLET = "5B4FC0", LINE = "D5D1E6", WASH = "F2F0F9", FONT = "Arial";
let loading = null;
const library = () => (loading ??= new Promise((ok, fail) => {
  const s = document.createElement("script");
  s.src = "vendor/pptxgen.bundle.js"; s.onload = () => ok(window.PptxGenJS); s.onerror = () => { loading = null; s.remove(); fail(new Error("Bibliothek fehlt")); };
  document.head.append(s);
}));

// Die Balken sind normale Formen. Ein eingebettetes Diagramm fehlte beim Test in Keynote und in der Vorschau am Mac.
function bars(x, slide, list) {
  const left = 2.75, width = 4.5, top = 2.65, row = Math.min(0.72, 3.7 / list.length), high = Math.max(110, ...list.map((b) => b.hi)), X = (v) => left + (v / high) * width;
  const small = { fontFace: FONT, margin: 0, valign: "middle" }, bottom = top + row * list.length;
  for (const [v, text] of [[0, "0"], [50, "50"], [100, "100, heute"]]) {
    slide.addShape(x.ShapeType.rect, { x: X(v) - 0.007, y: top - 0.05, w: 0.014, h: bottom - top + 0.05, fill: { color: LINE }, line: { color: LINE, width: 0 } });
    slide.addText(text, { ...small, x: X(v) - 0.6, y: bottom + 0.04, w: 1.2, h: 0.25, fontSize: 10, color: INK2, align: "center" });
  }
  list.forEach((b, i) => {
    const y = top + row * i, h = Math.min(0.3, row * 0.55), at = y + (row - h) / 2, w = Math.max(0.05, X(b.hi) - X(b.lo));
    slide.addText(b.label, { ...small, x: 0.6, y, w: 2.05, h: row, fontSize: 12, color: INK });
    slide.addShape(x.ShapeType.rect, { x: X(b.lo), y: at, w, h, fill: { color: VIOLET }, line: { color: VIOLET, width: 0 } });
    slide.addText(String(b.lo), { ...small, x: X(b.lo) - 0.56, y: at, w: 0.5, h, fontSize: 11, bold: true, color: INK, align: "right" });
    if (b.hi !== b.lo) slide.addText(String(b.hi), { ...small, x: X(b.lo) + w + 0.06, y: at, w: 0.5, h, fontSize: 11, bold: true, color: INK });
  });
}

export async function buildDeck(d) {
  const x = new (await library())();
  x.layout = "LAYOUT_WIDE"; x.title = "Einstellungen 2027"; x.theme = { headFontFace: FONT, bodyFontFace: FONT };
  // Echte Titelfelder, damit Gliederung, Suche und Vorlesehilfen in PowerPoint die Überschrift finden.
  x.defineSlideMaster({ title: "VORLAGE", background: { color: "FFFFFF" }, objects: [{ placeholder: { options: { name: "titel", type: "title", x: 0.6, y: 0.45, w: 12.1, h: 1, fontSize: 26, bold: true, color: INK, fontFace: FONT, align: "left", valign: "top", margin: 0 }, text: "" } }] });
  const frame = (title, notes) => {
    const s = x.addSlide({ masterName: "VORLAGE" });
    s.addText(title, { placeholder: "titel" });
    s.addText(d.source, { x: 0.6, y: 6.92, w: 12.1, h: 0.3, fontSize: 10, color: INK2, fontFace: FONT, margin: 0 });
    s.addNotes(notes);
    return s;
  };

  const one = frame(d.title, d.notes);
  one.addText(d.barTitle, { x: 0.6, y: 1.6, w: 6.8, h: 0.5, valign: "top", fontSize: 13, bold: true, color: INK, fontFace: FONT, margin: 0 });
  bars(x, one, d.bars);
  one.addText(d.points.flatMap(([head, body]) => [
    { text: head, options: { bold: true, color: INK, fontSize: 17, breakLine: true, paraSpaceBefore: 10 } },
    { text: body, options: { color: INK, fontSize: 15, breakLine: true, paraSpaceAfter: 10 } }
  ]), { x: 8, y: 1.5, w: 4.7, h: 5.2, fontFace: FONT, valign: "top", margin: 0, fit: "shrink" });

  const two = frame(d.table.title, d.table.notes);
  const cell = (text, options = {}) => ({ text, options: { fontFace: FONT, fontSize: 16, color: INK, valign: "middle", border: [{ type: "solid", color: LINE, pt: 1 }, { type: "none" }, { type: "solid", color: LINE, pt: 1 }, { type: "none" }], margin: [0.08, 0.12, 0.08, 0.06], ...options } });
  two.addTable([d.table.head.map((t) => cell(t, { bold: true, fontSize: 13, color: INK2, fill: { color: WASH } })), ...d.table.rows.map((r) => r.map((t, i) => cell(t, { bold: i === 0 })))], { x: 0.6, y: 1.45, w: 12.1, colW: d.table.widths, rowH: [0.45, ...d.table.rows.map(() => 0.85)] });
  if (d.table.close) two.addText(d.table.close, { x: 0.6, y: 5.75, w: 12.1, h: 0.9, fontSize: 16, color: INK, fontFace: FONT, valign: "top", margin: 0, fit: "shrink" });
  return x;
}
