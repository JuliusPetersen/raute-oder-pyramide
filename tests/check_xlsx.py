"""Rechnet die Excel-Datei mit geänderten Eingaben neu und vergleicht sie mit public/model.js. Aufruf: check_xlsx.py basis|flaute|ki"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import formulas
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DATEI = ROOT / "public/downloads/raute-oder-pyramide.xlsx"
NODE = shutil.which("node") or os.path.expanduser("~/.local/node/bin/node")
M = json.loads(subprocess.check_output([NODE, str(ROOT / "scripts/export_defaults.mjs")]))
name = sys.argv[1]
fall = M["cases"][name]
ZEILE = {"growth": 5, "leave": 6, "ai27": 7, "ai31": 8, "hireable": 9, "juniorPrice": 10, "fixedPrice": 11, "passOn": 12, "offshore": 13, "firstYear": 14}

wb = openpyxl.load_workbook(DATEI)
for key, wert in fall["over"].items():
    assert abs(wb["Annahmen"][f"B{ZEILE[key]}"].value - M["defaults"][key]) < 1e-9, key
    wb["Annahmen"][f"B{ZEILE[key]}"] = wert
wb["Ergebnis"]["B3"] = 0.82
with tempfile.TemporaryDirectory() as d:
    pfad = Path(d) / "fall.xlsx"
    wb.save(pfad)
    modell = formulas.ExcelModel().loads(str(pfad)).finish().calculate()
wert = lambda blatt, zelle: float(modell[f"'[fall.xlsx]{blatt.upper()}'!{zelle}"].value[0, 0])
paare = [(wert("Ergebnis", f"B{10 + i}"), x / 1000) for i, x in enumerate(fall["variants"])]
zeilen = {wb["Rechnung"].cell(r, 1).value: r for r in range(1, wb["Rechnung"].max_row + 1)}
for t, jahr in enumerate(fall["rows"]):
    s = openpyxl.utils.get_column_letter(2 + t)
    paare += [(wert("Rechnung", f"{s}{zeilen['Einstieg, Jahr 1']}"), jahr["graduates"]), (wert("Rechnung", f"{s}{zeilen['Deckungsbeitrag in Tsd. €']}"), jahr["margin"]), (wert("Rechnung", f"{s}{zeilen['Ohne Projekt']}"), jahr["bench"])]
falsch = [p for p in paare if abs(p[0] - p[1]) > 1e-6 * max(1, abs(p[1]))]
print(name, len(paare), "Werte verglichen,", len(falsch), "abweichend", falsch[:3])
if name == "basis":
    alt = openpyxl.load_workbook(DATEI, data_only=True)
    leer = [(ws.title, z.coordinate) for ws in wb for zeile in ws.iter_rows() for z in zeile if isinstance(z.value, str) and z.value.startswith("=") and alt[ws.title][z.coordinate].value is None]
    print("Formeln ohne gespeicherten Wert:", len(leer)); falsch += leer
sys.exit(bool(falsch))
