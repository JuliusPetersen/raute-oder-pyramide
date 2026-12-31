"""Schreibt public/downloads/raute-oder-pyramide.xlsx mit lebenden Formeln.

Gleiche Rechnung wie public/model.js. Die Datei wird zweimal geschrieben: erst ohne Werte,
dann rechnet `formulas` sie durch, dann mit den gespeicherten Ergebnissen, damit Vorschauen Zahlen zeigen.
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import formulas
import xlsxwriter
from xlsxwriter.utility import xl_col_to_name, xl_rowcol_to_cell

ROOT = Path(__file__).resolve().parent.parent
ZIEL = ROOT / "public/downloads/raute-oder-pyramide.xlsx"
NODE = shutil.which("node") or os.path.expanduser("~/.local/node/bin/node")
M = json.loads(subprocess.check_output([NODE, str(ROOT / "scripts/export_defaults.mjs")]))
D, STUFEN, VARIANTEN = M["defaults"], M["levels"], M["variants"]
JAHRE, STAY = D["years"], D["stay"]

# Annahmen: Schlüssel, Text, Format, Herkunft
SKALAR = [
    ("growth", "Nachfrage, Wachstum der Projektarbeit pro Jahr", "pct", "Gerundet nach dem Wachstum von Capgemini in der Region Rest of Europe, 2,8 % in den ersten neun Monaten 2026."),
    ("leave", "Fluktuation ab 2027 gegenüber heute", "pct", "Annahme. 2023 lag sie im Konzern in den unteren Stufen rund 15 % höher als 2025."),
    ("ai27", "KI, Einstiegsarbeit, die schon 2027 wegfällt", "pct", "Annahme."),
    ("ai31", "KI, Einstiegsarbeit, die bis 2031 wegfällt", "pct", "Annahme, angelehnt an die Studie der Hochschule München von 2026."),
    ("hireable", "Lücken ab Senior Consultant, die am Markt zu füllen sind", "pct", "Annahme."),
    ("juniorPrice", "Tagessatz für Einstiegsarbeit gegenüber heute", "pct", "Annahme."),
    ("fixedPrice", "Festpreise, Anteil am Umsatz", "pct", "Konzernwert. Rund 35 % wurden 2025 nach Zeit abgerechnet, sagt der Capgemini-Chef."),
    ("passOn", "Rabatt, Anteil der Ersparnis für Kunden bei Festpreisen", "pct", "Annahme."),
    ("offshore", "Einstiegsarbeit, die ab 2027 zusätzlich an Near- und Offshore-Teams geht", "pct", "Eigene Entscheidung."),
    ("firstYear", "Anteil des ersten Jahres, den neue Absolventen schon arbeiten", "pct", "Annahme. 100 % heißt Start im Januar."),
    ("aiSenior", "Wirkung von KI bei Senior Consultants gegenüber dem Einstieg", "pct", "Annahme."),
    ("ramp", "Jahre von 2027 bis zum vollen Wegfall", "int", "Annahme."),
    ("startGrowth", "Bisheriges Wachstum der Einheit pro Jahr", "pct", "Annahme. Daraus ergibt sich die heutige Form."),
    ("total", "Größe der Einheit in Personen", "int", "Rechengröße."),
    ("payroll", "Arbeitgeberanteile als Faktor", "fak", "Annahme."),
    ("overhead", "Arbeitsplatz je Kopf in Tsd. €", "int", "Annahme."),
    ("days", "Arbeitstage im Jahr", "int", "Annahme."),
    ("searchFee", "Personalberatung, Anteil am Zieleinkommen", "pct1", "BDU, Honorar 2024."),
    ("lateralPremium", "Gehaltsaufschlag für Erfahrene vom Markt", "pct", "Annahme."),
    ("vacancy", "Anteil des ersten Jahres, in dem die Stelle leer bleibt", "pct", "Annahme."),
    ("graduateCost", "Auswahl und Einarbeitung je Einsteiger in Tsd. €", "int", "Annahme."),
    ("managerStretch", "Mehrarbeit, die die Führung auffängt", "pct", "Annahme."),
]
TABELLE = [("attrition", "Fluktuation pro Jahr", "pct1"), ("pay", "Vergütung in Tsd. €", "int"), ("rate", "Tagessatz in €", "int"), ("utilisation", "Auslastung", "pct")]


class Mappe:
    """Sammelt Zellen, damit dieselbe Mappe mit und ohne gespeicherte Werte geschrieben werden kann."""

    def __init__(self):
        self.zellen, self.breiten = {}, {}

    def blatt(self, name, breiten):
        self.zellen[name], self.breiten[name] = {}, breiten

    def setze(self, name, r, c, wert, fmt="text"):
        self.zellen[name][(r, c)] = (wert, fmt)

    def schreibe(self, pfad, werte=None):
        wb = xlsxwriter.Workbook(str(pfad))
        wb.set_properties({"title": "Raute oder Pyramide", "author": "Julius Petersen"})
        grund = {"font_name": "Arial", "font_size": 10, "valign": "top"}
        F = {k: wb.add_format({**grund, **v}) for k, v in {
            "text": {"text_wrap": True}, "klein": {"text_wrap": True, "font_color": "#58527C"}, "titel": {"bold": True, "font_size": 14}, "kopf": {"bold": True, "bottom": 1, "text_wrap": True}, "fett": {"bold": True},
            "zahl": {"num_format": "#,##0"}, "zahl1": {"num_format": "#,##0.0"}, "proz": {"num_format": "0%"}, "proz1": {"num_format": "0.0%"}, "jahr": {"bold": True, "bottom": 1, "num_format": "0"}, "dez": {"num_format": "0.000"}, "summe": {"num_format": "#,##0", "bold": True},
            **{f"ein_{k}": {"num_format": n, "bg_color": "#FDF0D8", "border": 1, "border_color": "#D9C08E"} for k, n in {"pct": "0%", "pct1": "0.0%", "int": "#,##0", "fak": "0.00"}.items()},
        }.items()}
        for name, zellen in self.zellen.items():
            ws = wb.add_worksheet(name)
            ws.hide_gridlines(2)
            for (a, b, w) in self.breiten[name]:
                ws.set_column(a, b, w)
            if name in ("Rechnung", "Varianten"):
                ws.freeze_panes(0, 1)
            for (r, c), (wert, fmt) in zellen.items():
                if isinstance(wert, str) and wert.startswith("="):
                    ws.write_formula(r, c, wert, F[fmt], (werte or {}).get((name, r, c), 0))
                else:
                    ws.write(r, c, wert, F[fmt])
            if name == "Ergebnis":
                ch = wb.add_chart({"type": "column"})
                n = len(VARIANTEN)
                ch.add_series({"name": "Deckungsbeitrag bis 2034", "categories": ["Ergebnis", 9, 0, 8 + n, 0], "values": ["Ergebnis", 9, 1, 8 + n, 1], "fill": {"color": "#5B4FC0"}, "gap": 60})
                ch.set_title({"name": "Deckungsbeitrag 2027 bis 2034 in Mio. €", "name_font": {"size": 11}})
                ch.set_x_axis({"name": "Einstellungen gemessen an heute"}); ch.set_y_axis({"major_gridlines": {"visible": True, "line": {"color": "#E3E0F0"}}, "num_format": "#,##0"})
                ch.set_legend({"none": True}); ch.set_size({"width": 560, "height": 300})
                ws.insert_chart(1, 5, ch)
        wb.close()


m = Mappe()
A = {}
m.blatt("Ergebnis", [(0, 0, 44), (1, 3, 20), (4, 4, 4)])
m.blatt("Kurzrechnung", [(0, 0, 58), (1, 1, 14), (2, 2, 70)])
m.blatt("Annahmen", [(0, 0, 58), (1, 5, 15), (6, 6, 60)])
m.blatt("Rechnung", [(0, 0, 46), (1, JAHRE, 11)])
m.blatt("Varianten", [(0, 0, 46), (1, JAHRE, 11)])

# Annahmen
m.setze("Annahmen", 0, 0, "Annahmen", "titel")
m.setze("Annahmen", 1, 0, "Gelbe Felder sind Eingaben. Alles andere rechnet sich daraus neu.", "klein")
for c, t in ((0, "Größe"), (1, "Wert"), (6, "Herkunft")):
    m.setze("Annahmen", 3, c, t, "kopf")
for i, (key, text, fmt, quelle) in enumerate(SKALAR, 4):
    m.setze("Annahmen", i, 0, text); m.setze("Annahmen", i, 1, D[key], "ein_" + fmt); m.setze("Annahmen", i, 6, quelle, "klein")
    A[key] = f"Annahmen!$B${i + 1}"
r = 4 + len(SKALAR) + 1
m.setze("Annahmen", r, 0, "Je Stufe", "kopf")
for l, s in enumerate(STUFEN):
    m.setze("Annahmen", r, 1 + l, s, "kopf")
for i, (key, text, fmt) in enumerate(TABELLE, r + 1):
    m.setze("Annahmen", i, 0, text)
    for l in range(5):
        m.setze("Annahmen", i, 1 + l, D[key][l], "ein_" + fmt)
        A[key, l] = f"Annahmen!${xl_col_to_name(1 + l)}${i + 1}"
i = r + 1 + len(TABELLE)
m.setze("Annahmen", i, 0, "Fluktuation ab 2027")
for l in range(5):
    m.setze("Annahmen", i, 1 + l, f"=MIN(1,{A['attrition', l]}*{A['leave']})", "proz1")
    A["geht", l] = f"Annahmen!${xl_col_to_name(1 + l)}${i + 1}"
i += 1
m.setze("Annahmen", i, 0, "Umsatz je voll beschäftigter Person in Tsd. €")
for l in range(5):
    preis = f"*{A['juniorPrice']}" if l == 0 else ""
    m.setze("Annahmen", i, 1 + l, f"={A['rate', l]}{preis}*{A['days']}*{A['utilisation', l]}/1000", "zahl")
    A["kopf", l] = f"Annahmen!${xl_col_to_name(1 + l)}${i + 1}"
r = i + 2
m.setze("Annahmen", r, 0, "Heutige Form, Personen je Stufe und Jahr auf der Stufe", "kopf")
m.setze("Annahmen", r, 1, "Anteil", "kopf"); m.setze("Annahmen", r, 2, "Personen", "kopf")
m.setze("Annahmen", r, 6, "Verweildauer fest mit 3, 3, 3 und 4 Jahren. Auf der Seite sind auch eigene Köpfe je Stufe möglich.", "klein")
zellen = [(l, k) for l in range(4) for k in range(STAY[l])] + [(4, 0)]
erste, letzte = r + 2, r + 1 + len(zellen)
for j, (l, k) in enumerate(zellen):
    z = r + 1 + j
    m.setze("Annahmen", z, 0, f"{STUFEN[l]}, Jahr {k + 1}" if l < 4 else STUFEN[4])
    vor = zellen[j - 1][0] if j else 0
    if j == 0:
        f = 1
    elif l == 4:
        f = f"=B{z}*(1-{A['attrition', 3]})/(1+{A['startGrowth']})/(1-(1-{A['attrition', 4]})/(1+{A['startGrowth']}))"
    else:
        f = f"=B{z}*(1-{A['attrition', vor]})/(1+{A['startGrowth']})"
    m.setze("Annahmen", z, 1, f, "dez")
    m.setze("Annahmen", z, 2, f"=B{z + 1}/SUM(B${erste}:B${letzte})*{A['total']}", "zahl1")
    A["start", l, k] = f"Annahmen!$C${z + 1}"


def block(blatt, start, hire, titel):
    """Ein vollständiger Lauf 2027 bis 2034 für eine Einstellungszahl. Gibt die Zeilen der Ergebnisse zurück."""
    z, zeile = {}, start
    m.setze(blatt, zeile, 0, titel, "fett"); m.setze(blatt, zeile, 1, hire, "proz")
    hz = xl_rowcol_to_cell(zeile, 1, True, True)
    zeile += 1
    m.setze(blatt, zeile, 0, "Jahr", "kopf")
    for t in range(JAHRE):
        m.setze(blatt, zeile, 1 + t, 2027 + t, "jahr")
    namen = [("vol", "Projektarbeit gegenüber heute", "dez"), ("ki", "Wegfall der Einstiegsarbeit", "dez")]
    namen += [(("vor", l), f"Bedarf ohne KI, {s}", "zahl1") for l, s in enumerate(STUFEN)] + [(("bed", l), f"Bedarf, {s}", "zahl1") for l, s in enumerate(STUFEN)]
    namen += [(("n", l, k), f"{STUFEN[l]}, Jahr {k + 1}" if l < 4 else STUFEN[4], "zahl1") for l, k in zellen]
    namen += [(("hat", l), f"Personen im Jahresschnitt, {s}", "zahl1") for l, s in enumerate(STUFEN)] + [(("nutz", l), f"Beschäftigt, {STUFEN[l]}", "zahl1") for l in (4, 3, 2, 1, 0)]
    namen += [("bank", "Ohne Projekt", "zahl1")] + [(("lat", l), f"Vom Markt, {STUFEN[l]}", "zahl1") for l in (1, 2, 3, 4)]
    namen += [("fuehr", "Anteil der Projekte mit genug Führung", "dez"), ("zeit", "Umsatz nach Zeit, wenn alles so abgerechnet würde", "zahl"), ("fest", "Umsatz zum alten Festpreis", "zahl"), ("um", "Umsatz in Tsd. €", "zahl"), ("ko", "Kosten in Tsd. €", "zahl"), ("db", "Deckungsbeitrag in Tsd. €", "summe")]
    for n, text, _ in namen:
        zeile += 1; z[n] = zeile; m.setze(blatt, zeile, 0, text)
    fmt = {n: f for n, _, f in namen}
    for t in range(JAHRE):
        c = 1 + t
        R = lambda n, cc=c: xl_rowcol_to_cell(z[n], cc)
        S = lambda n, f: m.setze(blatt, z[n], c, "=" + f, fmt[n])
        S("vol", f"(1+{A['growth']})^{t + 1}")
        S("ki", f"{A['ai27']}+(MAX({A['ai27']},{A['ai31']})-{A['ai27']})*MIN(1,{t}/{A['ramp']})")
        for l in range(5):
            heute = "+".join(A["start", l, k] for ll, k in zellen if ll == l)
            if l == 0:
                heute += f"-(1-{A['firstYear']})*{A['start', 0, 0]}"
            S(("vor", l), f"({heute})*{R('vol')}" + (f"*(1-{A['offshore']})" if l == 0 else ""))
            S(("bed", l), R(("vor", l)) + (f"*(1-{R('ki')})" if l == 0 else f"*(1-{R('ki')}*{A['aiSenior']})" if l == 1 else ""))
        for l, k in zellen:
            p = c - 1
            # Vor 2027 steht die heutige Form. Danach zählen auch die im Vorjahr am Markt Gesuchten mit.
            vorher = lambda ll, kk: A["start", ll, kk] if t == 0 else f"({R(('n', ll, kk), p)}+{R(('lat', ll), p)})" if kk == 0 and ll > 0 else R(("n", ll, kk), p)
            if (l, k) == (0, 0):
                eigene = "+".join(R(("n", 0, kk)) for kk in range(1, STAY[0]))
                oben = "+".join(R(("hat", x)) for x in (1, 2, 3, 4)) + "".join(f"-{R(('nutz', x))}" for x in (1, 2, 3, 4))
                S(("n", 0, 0), f"{hz}*{A['start', 0, 0]}" if t == 0 else f"MAX(0,{R(('bed', 0))}-({eigene})-({oben}))/{A['firstYear']}")
            elif l == 4:
                S(("n", 4, 0), f"{vorher(4, 0)}*(1-{A['geht', 4]})+{vorher(3, STAY[3] - 1)}*(1-{A['geht', 3]})")
            elif k == 0:
                S(("n", l, 0), f"{vorher(l - 1, STAY[l - 1] - 1)}*(1-{A['geht', l - 1]})")
            else:
                S(("n", l, k), f"{vorher(l, k - 1)}*(1-{A['geht', l]})")
        for l in range(5):
            S(("hat", l), "+".join(R(("n", ll, k)) + (f"*{A['firstYear']}" if (ll, k) == (0, 0) else "") for ll, k in zellen if ll == l))
        # Wer oben übrig ist, hilft eine Stufe tiefer. Übrig = Summe der Personen minus Summe der Beschäftigten darüber.
        for l in (4, 3, 2, 1, 0):
            da = "+".join([R(("hat", x)) for x in range(l, 5)]) + "".join(f"-{R(('nutz', x))}" for x in range(l + 1, 5))
            S(("nutz", l), f"MIN({da},{R(('bed', l))})")
        S("bank", "+".join(R(("hat", x)) for x in range(5)) + "".join(f"-{R(('nutz', x))}" for x in range(5)))
        for l in (1, 2, 3, 4):
            S(("lat", l), f"({R(('bed', l))}-{R(('nutz', l))})*{A['hireable']}")
        arbeit = lambda l: f"({R(('nutz', l))}+{R(('lat', l))}*(1-{A['vacancy']}))" if l else R(("nutz", 0))
        S("fuehr", "MIN(1," + ",".join(f"{arbeit(l)}*(1+{A['managerStretch']})/{R(('bed', l))}" for l in (2, 3, 4)) + ")")
        fertig = lambda l: f"IF({R(('bed', l))}>0,MIN(1,{arbeit(l)}/{R(('bed', l))}),1)*{R('fuehr')}" if l < 2 else R("fuehr")
        S("zeit", "+".join(f"{R(('bed', l))}*{A['kopf', l]}*{fertig(l)}" for l in range(5)))
        S("fest", "+".join(f"{R(('vor', l))}*{A['kopf', l]}*{fertig(l)}" for l in range(5)))
        S("um", f"(1-{A['fixedPrice']})*{R('zeit')}+{A['fixedPrice']}*({R('fest')}-{A['passOn']}*({R('fest')}-{R('zeit')}))")
        eigene = "+".join(f"{R(('hat', l))}*({A['pay', l]}*{A['payroll']}+{A['overhead']})" for l in range(5))
        markt = "+".join(f"{R(('lat', l))}*((1-{A['vacancy']})*({A['pay', l]}*(1+{A['lateralPremium']})*{A['payroll']}+{A['overhead']})+{A['searchFee']}*{A['pay', l]})" for l in (1, 2, 3, 4))
        S("ko", f"{R(('n', 0, 0))}*{A['graduateCost']}+{eigene}+{markt}")
        S("db", f"{R('um')}-{R('ko')}")
    summe = f"{blatt}!{xl_rowcol_to_cell(z['db'], 1)}:{xl_rowcol_to_cell(z['db'], JAHRE)}"
    return z, summe, zeile


# Ergebnis
m.setze("Ergebnis", 0, 0, "Wie viele Absolventen soll eine Strategieberatung 2027 einstellen?", "titel")
m.setze("Ergebnis", 2, 0, "Einstellungen 2027, gemessen am heutigen Jahrgang", "fett")
m.setze("Ergebnis", 2, 1, M["best"]["hire"], "ein_pct")
z, summe, _ = block("Rechnung", 0, "=Ergebnis!$B$3", "Lauf für die gewählte Zahl")
m.setze("Ergebnis", 3, 0, "Einsteiger 2027"); m.setze("Ergebnis", 3, 1, f"=Rechnung!{xl_rowcol_to_cell(z['n', 0, 0], 1)}", "zahl")
m.setze("Ergebnis", 4, 0, "Einsteiger im heutigen Jahrgang"); m.setze("Ergebnis", 4, 1, f"={A['start', 0, 0]}", "zahl")
m.setze("Ergebnis", 6, 0, "Einsteiger, die 2028 nötig wären"); m.setze("Ergebnis", 6, 1, f"=Rechnung!{xl_rowcol_to_cell(z['n', 0, 0], 2)}", "zahl")
m.setze("Ergebnis", 5, 0, "Deckungsbeitrag 2027 bis 2034 in Mio. €"); m.setze("Ergebnis", 5, 1, f"=SUM({summe})/1000", "summe")
# Kurzrechnung, dieselben vier Zahlen wie oben auf der Seite
R27 = lambda n: "Rechnung!" + xl_rowcol_to_cell(z[n], 1)
kurz = [
    ("Stellen im Einstieg heute", "=" + "+".join(A["start", 0, k] for k in range(STAY[0])) + f"-(1-{A['firstYear']})*{A['start', 0, 0]}", "zahl", "Aus dem Blatt Annahmen, heutige Form"),
    ("Stellen im Einstieg 2027", "=" + R27(("bed", 0)), "zahl", "Nach Wachstum, KI im Jahr 2027 und Near- und Offshore"),
    ("Einsteiger, die bleiben", "=" + "+".join(R27(("n", 0, k)) for k in range(1, STAY[0])), "zahl", "Wer kündigt oder aufsteigt, ist schon abgezogen"),
    ("Erfahrene, die aushelfen", "=MIN(MAX(0,B4-B5)," + "+".join(R27(("hat", l)) for l in (1, 2, 3, 4)) + "".join("-" + R27(("nutz", l)) for l in (1, 2, 3, 4)) + ")", "zahl", "Wer weiter oben gerade kein Projekt hat"),
    ("Es fehlen", "=MAX(0,B4-B5-B6)", "summe", "KI bis 2031 kommt in dieser Rechnung nicht vor"),
    ("Gemessen an den Einstellungen heute", f"=B7/{A['firstYear']}/{A['start', 0, 0]}", "proz", "Bis 2034 gerechnet kann eine andere Zahl besser sein. Das zeigt das Blatt Ergebnis."),
]
m.setze("Kurzrechnung", 0, 0, "Wie viele Absolventen fehlen 2027?", "titel")
for i, (text, formel, fmt, notiz) in enumerate(kurz, 2):
    m.setze("Kurzrechnung", i, 0, text, "fett" if fmt == "summe" else "text"); m.setze("Kurzrechnung", i, 1, formel, fmt); m.setze("Kurzrechnung", i, 2, notiz, "klein")
for c, t in enumerate(["Zum Vergleich, Einstellungen", "Deckungsbeitrag in Mio. €", "Abstand zur besten Zeile"]):
    m.setze("Ergebnis", 8, c, t, "kopf")
oben = 0
for i, h in enumerate(VARIANTEN):
    r = 9 + i
    m.setze("Ergebnis", r, 0, h, "ein_pct")
    _, s, ende = block("Varianten", oben, f"=Ergebnis!$A${r + 1}", "Lauf für")
    m.setze("Ergebnis", r, 1, f"=SUM({s})/1000", "zahl")
    m.setze("Ergebnis", r, 2, f"=B{r + 1}-MAX(B$10:B${9 + len(VARIANTEN)})", "zahl")
    oben = ende + 3
r = 10 + len(VARIANTEN)
m.setze("Ergebnis", r, 0, "Ab 2028 stellt die Einheit so viele Einsteiger ein, wie Arbeit da ist. Die Prozentwerte in der Tabelle lassen sich ändern. Die Seite sucht die beste Zahl auf ein Prozent genau, hier hilft Ausprobieren.", "klein")
m.setze("Ergebnis", r + 1, 0, "Unabhängige Arbeitsprobe von Julius Petersen. Keine internen Daten von Capgemini. Stand 31. Dezember 2026.", "klein")

ZIEL.parent.mkdir(parents=True, exist_ok=True)
m.schreibe(ZIEL)
modell = formulas.ExcelModel().loads(str(ZIEL)).finish().calculate()
werte = {}
for name, cells in m.zellen.items():
    for (r, c), (w, _) in cells.items():
        if isinstance(w, str) and w.startswith("="):
            werte[name, r, c] = float(modell[f"'[{ZIEL.name}]{name.upper()}'!{xl_rowcol_to_cell(r, c)}"].value[0, 0])
m.schreibe(ZIEL, werte)
print(len(werte), "Formeln geschrieben")
soll = [x / 1000 for x in M["cases"]["basis"]["variants"]]
ist = [werte["Ergebnis", 9 + i, 1] for i in range(len(VARIANTEN))]
print([round(x, 3) for x in ist]); print([round(x, 3) for x in soll])
sys.exit(any(abs(a - b) > 1e-6 for a, b in zip(ist, soll)))
