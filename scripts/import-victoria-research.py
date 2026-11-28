"""Create a lossless, local-only application seed from the two research workbooks.

The application consumes JSON/SQLite after this one-time import. It never needs Excel.
"""
import argparse
import hashlib
import json
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}

def workbook(path):
    with zipfile.ZipFile(path) as archive:
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            shared = ["".join(n.itertext()) for n in ET.fromstring(archive.read("xl/sharedStrings.xml"))]
        rels = {r.attrib["Id"]: r.attrib["Target"] for r in ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))}
        sheets = []
        for sheet in ET.fromstring(archive.read("xl/workbook.xml")).findall("m:sheets/m:sheet", NS):
            target = rels[sheet.attrib[f"{{{NS['r']}}}id"]]
            target = target.lstrip("/") if target.startswith("/") else "xl/" + target
            cells = []
            for cell in ET.fromstring(archive.read(target)).findall(".//m:sheetData/m:row/m:c", NS):
                kind = cell.attrib.get("t", "n")
                raw = cell.find("m:v", NS)
                text = raw.text if raw is not None else None
                if kind == "inlineStr":
                    value = "".join(cell.find("m:is", NS).itertext())
                elif kind == "s":
                    value = shared[int(text)] if text is not None else None
                elif kind == "b":
                    value = text == "1"
                elif kind in ("str", "e", "d"):
                    value = text
                else:
                    value = float(text) if text is not None else None
                    if isinstance(value, float) and value.is_integer(): value = int(value)
                formula = cell.find("m:f", NS)
                if value is not None or formula is not None:
                    cells.append({"address": cell.attrib["r"], "value": value,
                                  "formula": formula.text if formula is not None else None})
            sheets.append({"name": sheet.attrib["name"], "cells": cells})
        return {"name": path.name, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "sheets": sheets}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--research-json", type=Path, required=True)
    parser.add_argument("--current-workbook", type=Path, required=True)
    parser.add_argument("--previous-workbook", type=Path, required=True)
    parser.add_argument("--execution-plan", type=Path, required=True)
    parser.add_argument("--outreach-title", action="append", default=[])
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    source = json.loads(args.research_json.read_text())
    current = workbook(args.current_workbook)
    previous = workbook(args.previous_workbook)
    cells = {c["address"]: c["value"] for s in current["sheets"] if s["name"] == "Assumptions" for c in s["cells"]}
    controls = [{"label": cells[f"A{r}"], "value": cells.get(f"B{r}"), "meaning": cells.get(f"C{r}", "")} for r in range(7, 27) if r != 8]
    scenarios = [{"label": cells[f"A{r}"], "values": [cells[f"{c}{r}"] for c in "CDE"]} for r in range(31, 53)]
    costs = [{"label": cells[f"A{r}"], "quantity": cells.get(f"B{r}"), "rate": cells.get(f"C{r}"), "unit": cells.get(f"E{r}", "")} for r in range(60, 65)]
    plan = args.execution_plan.read_text()
    templates = []
    for index, title in enumerate(args.outreach_title, start=1):
        match = re.search(r"^### " + re.escape(title) + r"\n([\s\S]*?)(?=^### |^## |\Z)", plan, re.M)
        if match is None:
            parser.error(f"Outreach section not found: {title}")
        templates.append({"id": f"outreach-{index}", "title": title, "content": match.group(1).strip()})
    payload = {"schema_version": "0.1.0", "campaign_id": "victoria-bc", "name": "Victoria and BC", "as_of": source["asOf"],
               "companies": source["records"], "controls": controls, "scenarios": scenarios, "costs": costs,
               "source_workbooks": [current, previous], "plan": plan, "outreach": templates, "corrections": []}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.parent.chmod(0o700)
    args.output.write_text(json.dumps(payload, ensure_ascii=False, indent=2))
    args.output.chmod(0o600)
    print(json.dumps({"companies": len(payload["companies"]), "workbooks": len(payload["source_workbooks"]),
                      "sheets": sum(len(w["sheets"]) for w in payload["source_workbooks"]),
                      "cells": sum(len(s["cells"]) for w in payload["source_workbooks"] for s in w["sheets"]), "output": str(args.output)}))

if __name__ == "__main__": main()
