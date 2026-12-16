#!/usr/bin/env python3
"""
Pipeline de pré-agregação dos microdados oficiais e planilhas de Conceito do ENAMED (2025 & 2026).
Gera JSONs compactos em public/data/ e caminhos SVG do Brasil em src/data/brazilMapPaths.ts.
Usa exclusivamente a biblioteca padrão do Python 3.12.
"""

from __future__ import annotations

import csv
import json
import math
import os
import re
import statistics
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STAGING = Path(os.environ.get("ENAMED_STAGING_DIR", "/tmp/enamed_inspect"))

XLSX_2025 = STAGING / "conceito_2025.xlsx"
XLSX_2026 = STAGING / "conceito_2026.xlsx"
ARQ1_2025 = STAGING / "extracted_2025/microdados_enamed_2025/DADOS/Enade/microdados_enade_2025_arq1.txt"
ARQ3_2025 = STAGING / "extracted_2025/microdados_enamed_2025/DADOS/Enade/microdados_enade_2025_arq3.txt"
ARQ1_2026 = STAGING / "extracted_2026/microdados_enamed_2026/DADOS/Enade/MICRODADOS_ENADE_2026_ARQ1.txt"
ARQ3_2026 = STAGING / "extracted_2026/microdados_enamed_2026/DADOS/Enade/MICRODADOS_ENADE_2026_ARQ3.txt"
GEOJSON_BR = STAGING / "br_uf.geojson"

OUT_DATA_DIR = ROOT / "public/data"
OUT_MAP_TS = ROOT / "src/data/brazilMapPaths.ts"

UF_META = {
    "RO": ("Rondônia", "N", "11"),
    "AC": ("Acre", "N", "12"),
    "AM": ("Amazonas", "N", "13"),
    "RR": ("Roraima", "N", "14"),
    "PA": ("Pará", "N", "15"),
    "AP": ("Amapá", "N", "16"),
    "TO": ("Tocantins", "N", "17"),
    "MA": ("Maranhão", "NE", "21"),
    "PI": ("Piauí", "NE", "22"),
    "CE": ("Ceará", "NE", "23"),
    "RN": ("Rio Grande do Norte", "NE", "24"),
    "PB": ("Paraíba", "NE", "25"),
    "PE": ("Pernambuco", "NE", "26"),
    "AL": ("Alagoas", "NE", "27"),
    "SE": ("Sergipe", "NE", "28"),
    "BA": ("Bahia", "NE", "29"),
    "MG": ("Minas Gerais", "SE", "31"),
    "ES": ("Espírito Santo", "SE", "32"),
    "RJ": ("Rio de Janeiro", "SE", "33"),
    "SP": ("São Paulo", "SE", "35"),
    "PR": ("Paraná", "S", "41"),
    "SC": ("Santa Catarina", "S", "42"),
    "RS": ("Rio Grande do Sul", "S", "43"),
    "MS": ("Mato Grosso do Sul", "CO", "50"),
    "MT": ("Mato Grosso", "CO", "51"),
    "GO": ("Goiás", "CO", "52"),
    "DF": ("Distrito Federal", "CO", "53"),
}
CODAREA_TO_UF = {code: uf for uf, (_, _, code) in UF_META.items()}

CATEGORY_ORDER = [
    "Pública Federal",
    "Pública Estadual",
    "Pública Municipal",
    "Especial",
    "Comunitária/Confessional",
    "Privada sem fins lucrativos",
    "Privada com fins lucrativos",
]

AREAS_2025 = [
    ("Clínica Médica", 19),
    ("Pediatria", 18),
    ("Cirurgia Geral", 17),
    ("Ginecologia e Obstetrícia", 17),
    ("Med. Família / Saúde Coletiva", 19),
]

AREAS_2026 = [
    ("Clínica Médica", 16),
    ("Pediatria", 15),
    ("Cirurgia Geral", 14),
    ("Ginecologia e Obstetrícia", 16),
    ("Medicina de Família e Comunidade", 13),
    ("Saúde Coletiva", 10),
    ("Saúde Mental", 10),
]

SMALL_WORDS = {
    "de", "da", "do", "dos", "das", "e", "em", "na", "no", "nas", "nos",
    "para", "por", "com", "a", "o", "as", "os", "à", "ao",
}
UPPER_WORDS = {"UF", "IES", "MEC", "SUS", "UNB", "USP", "UNESP", "UNICAMP", "I", "II", "III", "IV", "V", "VI", "DF", "RJ", "SP", "MG"}


def title_case_pt(text: str) -> str:
    text = re.sub(r"\s+", " ", text.strip())
    if not text:
        return ""
    tokens = text.split(" ")
    out: list[str] = []
    for i, tok in enumerate(tokens):
        if "-" in tok and len(tok) > 1:
            parts = tok.split("-")
            out.append("-".join(title_case_pt(p) for p in parts))
            continue
        clean = tok.upper()
        if clean in UPPER_WORDS and len(clean) <= 4 and i > 0:
            out.append(clean)
            continue
        low = tok.lower()
        if i > 0 and low in SMALL_WORDS:
            out.append(low)
        else:
            # Handle leading punctuation like (UNINORTE)
            if low.startswith("(") and len(low) > 1:
                out.append("(" + low[1:].capitalize())
            else:
                out.append(low.capitalize())
    res = " ".join(out)
    # Fix subtle accents missed in raw INEP spreadsheets
    res = res.replace("Universitario", "Universitário").replace("Vitoria", "Vitória")
    res = res.replace("Brasilia", "Brasília").replace("Rondonopolis", "Rondonópolis")
    res = res.replace("Fundacão", "Fundação").replace("Sao ", "São ")
    return res


def fallback_sigla(nome_ies: str) -> str:
    """Gera uma sigla legível e curta quando Sigla da IES está ausente ou '-' na planilha."""
    clean = re.sub(r"\([^)]*\)", "", nome_ies).strip()
    # Look for short hyphenated/uppercase token in original string
    for part in re.split(r"[\s–-]+", clean):
        if part.isupper() and 3 <= len(part) <= 14 and part not in {"DO", "DA", "DE", "DOS", "DAS", "E", "EM"}:
            return part
    words = [w for w in re.split(r"[\s–-]+", clean) if w and w.lower() not in SMALL_WORDS]
    prefixes = {
        "CENTRO", "UNIVERSITÁRIO", "UNIVERSITARIO", "UNIVERSIDADE", "FACULDADE",
        "FACULDADES", "INSTITUTO", "ESCOLA", "FUNDAÇÃO", "FUNDACAO", "SUPERIOR",
        "DE", "ENSINO", "MEDICINA", "CIÊNCIAS", "MÉDICAS",
    }
    distinctive = [w for w in words if w.upper() not in prefixes]
    if distinctive:
        label = " ".join(distinctive[:2])
        label = title_case_pt(label)
        if len(label) <= 18:
            return label
        return title_case_pt(distinctive[0])[:18]
    return title_case_pt(" ".join(words[:2]))[:18]


def col_to_idx(ref: str) -> int:
    m = re.match(r"([A-Z]+)", ref)
    idx = 0
    for ch in m.group(1):
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def read_xlsx_sheet(path: Path, sheet_idx: int = 0) -> list[list[str]]:
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(path) as z:
        sst: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", ns):
                sst.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = {
            r.attrib["Id"]: r.attrib["Target"]
            for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        }
        sh = wb.findall(".//m:sheet", ns)[sheet_idx]
        rid = sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
        tgt = rels[rid].lstrip("/")
        if not tgt.startswith("xl/"):
            tgt = "xl/" + tgt
        rows: list[list[str]] = []
        for row in ET.fromstring(z.read(tgt)).findall(".//m:sheetData/m:row", ns):
            vals: dict[int, str] = {}
            max_c = 0
            for c in row.findall("m:c", ns):
                ci = col_to_idx(c.attrib["r"])
                if ci > max_c:
                    max_c = ci
                t = c.attrib.get("t")
                v = c.find("m:v", ns)
                if v is None:
                    is_el = c.find("m:is", ns)
                    vals[ci] = (
                        "".join(x.text or "" for x in is_el.findall(".//m:t", ns))
                        if is_el is not None
                        else ""
                    )
                elif t == "s":
                    vals[ci] = sst[int(v.text)]
                else:
                    vals[ci] = v.text or ""
            arr = [vals.get(i, "") for i in range(max_c + 1)]
            if any(arr):
                rows.append(arr)
        return rows


def normalize_categoria(raw: str) -> str:
    s = re.sub(r"\s+", " ", raw.strip())
    mapping = {
        "pública federal": "Pública Federal",
        "pública estadual": "Pública Estadual",
        "pública municipal": "Pública Municipal",
        "especial": "Especial",
        "comunitária/confessional": "Comunitária/Confessional",
        "privada sem fins lucrativos": "Privada sem fins lucrativos",
        "privada com fins lucrativos": "Privada com fins lucrativos",
    }
    return mapping.get(s.lower(), s)


def normalize_org(raw: str) -> str:
    s = re.sub(r"\s+", " ", raw.strip())
    if s.lower() in {"centro universitario", "centro universitário"}:
        return "Centro Universitário"
    if s.lower() == "universidade":
        return "Universidade"
    if s.lower() == "faculdade":
        return "Faculdade"
    return s


def wilson_lower_95(k: int, n: int) -> float:
    if n <= 0:
        return 0.0
    z = 1.959963984540054
    p = k / n
    denom = 1.0 + (z * z) / n
    center = p + (z * z) / (2.0 * n)
    margin = z * math.sqrt((p * (1.0 - p) + (z * z) / (4.0 * n)) / n)
    low = max(0.0, (center - margin) / denom)
    return round(low * 100.0, 1)


def quantile_linear(sorted_vals: list[float], q: float) -> float:
    n = len(sorted_vals)
    if n == 0:
        return 0.0
    if n == 1:
        return round(sorted_vals[0], 1)
    pos = q * (n - 1)
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    frac = pos - lo
    val = sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac
    return round(val, 1)


def make_hist20(vals: list[float]) -> list[int]:
    bins = [0] * 20
    for v in vals:
        idx = min(19, max(0, int(v // 5.0)))
        bins[idx] += 1
    return bins


def summarize_scores(
    nt_vals: list[float],
    tri_vals: list[float],
    area_sums: list[float],
    area_denoms: list[int],
    area_n: int,
) -> dict:
    s = sorted(nt_vals)
    n = len(s)
    p10 = quantile_linear(s, 0.10)
    p25 = quantile_linear(s, 0.25)
    p50 = quantile_linear(s, 0.50)
    p75 = quantile_linear(s, 0.75)
    p90 = quantile_linear(s, 0.90)
    media = round(sum(s) / n, 1)
    tri_media = round(sum(tri_vals) / len(tri_vals), 3) if tri_vals else 0.0
    pct60 = round(100.0 * sum(1 for v in s if v >= 60.0) / n, 1)
    areas_pct = (
        [round(100.0 * area_sums[i] / (area_n * area_denoms[i]), 1) for i in range(len(area_denoms))]
        if area_n > 0
        else []
    )
    return {
        "totalMicro": n,
        "pct60": pct60,
        "media": media,
        "p10": p10,
        "p25": p25,
        "p50": p50,
        "p75": p75,
        "p90": p90,
        "iqr": round(p75 - p25, 1),
        "triMedia": tri_media,
        "hist20": make_hist20(s),
        "areas": areas_pct,
        "areaN": area_n,
    }


def parse_xlsx_official(path: Path) -> dict[str, dict]:
    rows = read_xlsx_sheet(path, 0)
    hdr = rows[0]

    def find_col(pred) -> int:
        for i, h in enumerate(hdr):
            if pred(h):
                return i
        raise ValueError(f"Column not found in {path.name}: {hdr}")

    i_co = find_col(lambda h: "Código do Curso" in h)
    i_ies = find_col(lambda h: "Código da IES" in h)
    i_nome = find_col(lambda h: "Nome da IES" in h)
    i_sigla = find_col(lambda h: "Sigla da IES" in h)
    i_org = find_col(lambda h: "Organização Acadêmica" in h)
    i_cat = find_col(lambda h: "Categoria Administrativa" in h)
    i_mun = find_col(lambda h: "Município do Curso" in h)
    i_uf = find_col(lambda h: "Sigla da UF" in h)
    i_insc = find_col(lambda h: "Inscritos" in h)
    i_part = find_col(lambda h: "Participantes" in h)
    i_prof = find_col(lambda h: "Total" in h and "Padrão" in h)
    i_pct = find_col(lambda h: "Percentual" in h)
    i_conc = find_col(lambda h: "Conceito" in h)
    i_cebas = find_col(lambda h: "CEBAS" in h)

    out: dict[str, dict] = {}
    for r in rows[1:]:
        if len(r) <= i_co:
            continue
        co = r[i_co].strip()
        if not co.isdigit():
            continue

        def get(idx: int) -> str:
            return r[idx].strip() if idx < len(r) else ""

        conc_raw = get(i_conc)
        if conc_raw in {"1", "2", "3", "4", "5"}:
            conceito = int(conc_raw)
            status = "avaliado"
        elif conc_raw.upper() == "SC":
            conceito = None
            status = "SC"
        else:
            conceito = None
            status = "sub_judice"

        inscritos = int(float(get(i_insc))) if get(i_insc) else 0
        avaliados = int(float(get(i_part))) if get(i_part) else None
        proficientes = int(float(get(i_prof))) if get(i_prof) else None
        pct_raw = get(i_pct).replace(",", ".")
        pct_official = round(float(pct_raw) * 100.0, 1) if pct_raw else None
        if pct_official is None and avaliados and proficientes is not None:
            pct_official = round(100.0 * proficientes / avaliados, 1)

        sigla_raw = get(i_sigla)
        sigla_oficial = None if sigla_raw in {"", "-", "—"} else sigla_raw
        nome_clean = title_case_pt(get(i_nome))
        sigla_display = sigla_oficial if sigla_oficial else fallback_sigla(get(i_nome))

        uf = get(i_uf).upper()
        uf_nome, regiao, _ = UF_META[uf]

        taxa_part = (
            round(100.0 * avaliados / inscritos, 1)
            if inscritos > 0 and avaliados is not None
            else None
        )
        wilson = (
            wilson_lower_95(proficientes, avaliados)
            if avaliados and proficientes is not None and status == "avaliado"
            else None
        )

        out[co] = {
            "coCurso": co,
            "coIes": get(i_ies),
            "nomeIes": nome_clean,
            "siglaOficial": sigla_oficial,
            "sigla": sigla_display,
            "orgAcademica": normalize_org(get(i_org)),
            "categoria": normalize_categoria(get(i_cat)),
            "municipio": get(i_mun),
            "uf": uf,
            "ufNome": uf_nome,
            "regiao": regiao,
            "cebas": get(i_cebas).upper() in {"SIM", "S"},
            "inscritos": inscritos,
            "avaliados": avaliados,
            "proficientes": proficientes,
            "pctProficiencia": pct_official,
            "conceitoMec": conceito,
            "statusConceito": status,
            "taxaParticipacao": taxa_part,
            "wilsonLower95": wilson,
        }
    return out


def parse_microdados_2025() -> dict:
    course_nt: dict[str, list[float]] = defaultdict(list)
    course_tri: dict[str, list[float]] = defaultdict(list)
    course_areas: dict[str, list[float]] = defaultdict(lambda: [0.0] * 5)
    course_area_n: dict[str, int] = Counter()

    nat_nt: list[float] = []
    nat_tri: list[float] = []
    nat_areas = [0.0] * 5
    nat_area_n = 0

    with open(ARQ3_2025, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f, delimiter=";"):
            if r["TP_PRES"] != "555":
                continue
            nt_s = r["NT_GER"].replace(",", ".").strip()
            if nt_s in {"", "."}:
                continue
            nt = float(nt_s)
            tri_s = r["PROFICIENCIA"].replace(",", ".").strip()
            tri = float(tri_s) if tri_s not in {"", "."} else 0.0
            co = r["CO_CURSO"].strip()

            course_nt[co].append(nt)
            course_tri[co].append(tri)
            nat_nt.append(nt)
            nat_tri.append(tri)

            # All valid 2025 rows have 5 areas with NU_ITEM == 90
            area_vals = [r.get(f"QT_ACERTO_AREA_{i+1}", "").strip() for i in range(5)]
            if all(v.isdigit() for v in area_vals):
                course_area_n[co] += 1
                nat_area_n += 1
                for i, v in enumerate(area_vals):
                    iv = int(v)
                    course_areas[co][i] += iv
                    nat_areas[i] += iv

    return {
        "course_nt": course_nt,
        "course_tri": course_tri,
        "course_areas": course_areas,
        "course_area_n": course_area_n,
        "nat_nt": nat_nt,
        "nat_tri": nat_tri,
        "nat_areas": nat_areas,
        "nat_area_n": nat_area_n,
    }


def parse_microdados_2026() -> dict:
    arq1_counts: dict[str, dict[str, int]] = defaultdict(lambda: {"1": 0, "3": 0})
    arq1_meta: dict[str, dict] = {}
    with open(ARQ1_2026, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f, delimiter=";"):
            co = r["CO_CURSO"].strip()
            tp = r["TP_INSCRICAO"].strip()
            if tp in {"1", "3"}:
                arq1_counts[co][tp] += 1
            if co not in arq1_meta:
                arq1_meta[co] = {
                    "coCat": r["CO_CATEGAD"].strip(),
                }

    cat_map_arq1 = {
        "1": "Pública Federal",
        "2": "Pública Estadual",
        "3": "Pública Municipal",
        "4": "Privada com fins lucrativos",
        "5": "Privada sem fins lucrativos",
        "7": "Especial",
        "8": "Comunitária/Confessional",
    }

    cohorts = {
        "concluinte": {
            "nt": defaultdict(list),
            "tri": defaultdict(list),
            "areas": defaultdict(lambda: [0.0] * 7),
            "area_n": Counter(),
            "nat_nt": [],
            "nat_tri": [],
            "nat_areas": [0.0] * 7,
            "nat_area_n": 0,
            "by_cat_nt": defaultdict(list),
        },
        "quartanista": {
            "nt": defaultdict(list),
            "tri": defaultdict(list),
            "areas": defaultdict(lambda: [0.0] * 7),
            "area_n": Counter(),
            "nat_nt": [],
            "nat_tri": [],
            "nat_areas": [0.0] * 7,
            "nat_area_n": 0,
            "by_cat_nt": defaultdict(list),
        },
    }

    with open(ARQ3_2026, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f, delimiter=";"):
            if r["TP_PRES"] != "555":
                continue
            nt_s = r["NT_GER"].replace(",", ".").strip()
            if nt_s in {"", "."}:
                continue
            nt = float(nt_s)
            tri_s = r["PROFICIENCIA"].replace(",", ".").strip()
            tri = float(tri_s) if tri_s not in {"", "."} else 0.0
            co = r["CO_CURSO"].strip()
            yr_s = r.get("NU_ANO_CURSO", "").strip()
            yr_grad = int(yr_s) if yr_s.isdigit() else 9999
            grp_key = "concluinte" if yr_grad <= 2027 else "quartanista"
            g = cohorts[grp_key]

            g["nt"][co].append(nt)
            g["tri"][co].append(tri)
            g["nat_nt"].append(nt)
            g["nat_tri"].append(tri)

            cat_code = arq1_meta.get(co, {}).get("coCat", "")
            if cat_code in cat_map_arq1:
                g["by_cat_nt"][cat_map_arq1[cat_code]].append(nt)

            if r.get("IN_REAPLICACAO", "0").strip() == "0":
                area_vals = [r.get(f"QT_ACERTO_AREA_{i+1}", "").strip() for i in range(7)]
                if all(v.isdigit() for v in area_vals):
                    g["area_n"][co] += 1
                    g["nat_area_n"] += 1
                    for i, v in enumerate(area_vals):
                        iv = int(v)
                        g["areas"][co][i] += iv
                        g["nat_areas"][i] += iv

    return {"arq1_counts": arq1_counts, "cohorts": cohorts}


def douglas_peucker(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    if len(pts) < 3:
        return pts
    x1, y1 = pts[0]
    x2, y2 = pts[-1]
    dx = x2 - x1
    dy = y2 - y1
    denom = math.hypot(dx, dy)
    max_d = -1.0
    max_i = 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        if denom == 0.0:
            d = math.hypot(px - x1, py - y1)
        else:
            d = abs(dy * px - dx * py + x2 * y1 - y2 * x1) / denom
        if d > max_d:
            max_d = d
            max_i = i
    if max_d > eps:
        left = douglas_peucker(pts[: max_i + 1], eps)
        right = douglas_peucker(pts[max_i:], eps)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def polygon_area_centroid(ring: list[tuple[float, float]]) -> tuple[float, float, float]:
    area2 = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(len(ring) - 1):
        x0, y0 = ring[i]
        x1, y1 = ring[i + 1]
        cross = x0 * y1 - x1 * y0
        area2 += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    area = abs(area2) * 0.5
    if abs(area2) < 1e-6:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return area, sum(xs) / len(xs), sum(ys) / len(ys)
    return area, cx / (3.0 * area2), cy / (3.0 * area2)


def build_brazil_svg_map() -> None:
    gj = json.loads(GEOJSON_BR.read_text(encoding="utf-8"))
    cos_lat = math.cos(math.radians(-14.2))

    def project(lon: float, lat: float) -> tuple[float, float]:
        return lon * cos_lat, -lat

    # Compute bounding box across all features
    all_pts: list[tuple[float, float]] = []
    for feat in gj["features"]:
        geom = feat["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        for poly in polys:
            for ring in poly:
                for lon, lat in ring:
                    all_pts.append(project(lon, lat))

    min_x = min(p[0] for p in all_pts)
    max_x = max(p[0] for p in all_pts)
    min_y = min(p[1] for p in all_pts)
    max_y = max(p[1] for p in all_pts)

    w, h, pad = 600.0, 620.0, 18.0
    scale = min((w - 2 * pad) / (max_x - min_x), (h - 2 * pad) / (max_y - min_y))
    ox = (w - (max_x - min_x) * scale) / 2.0
    oy = (h - (max_y - min_y) * scale) / 2.0

    def to_svg(lon: float, lat: float) -> tuple[float, float]:
        px, py = project(lon, lat)
        sx = ox + (px - min_x) * scale
        sy = oy + (py - min_y) * scale
        return round(sx, 1), round(sy, 1)

    # Clean label offsets & leader lines for compact coastal/DF states
    manual_labels: dict[str, tuple[float, float, bool]] = {
        "DF": (455.0, 314.0, True),
        "RN": (572.0, 166.0, True),
        "PB": (576.0, 194.0, True),
        "PE": (574.0, 222.0, True),
        "AL": (568.0, 250.0, True),
        "SE": (556.0, 276.0, True),
        "ES": (526.0, 388.0, True),
        "RJ": (494.0, 444.0, True),
        "SC": (388.0, 504.0, False),
    }

    map_entries: dict[str, dict] = {}
    for feat in gj["features"]:
        cod = str(feat["properties"]["codarea"])
        uf = CODAREA_TO_UF[cod]
        uf_nome, regiao, _ = UF_META[uf]
        geom = feat["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]

        path_parts: list[str] = []
        best_area = -1.0
        best_centroid = (300.0, 300.0)

        for poly in polys:
            for r_idx, ring in enumerate(poly):
                svg_pts = [to_svg(lon, lat) for lon, lat in ring]
                area, cx, cy = polygon_area_centroid(svg_pts)
                if r_idx == 0 and area < 2.2:
                    # Drop tiny coastal micro-islands (< 2.2 px^2) for sharp editorial geometry
                    continue
                simp = douglas_peucker(svg_pts, 0.7)
                if len(simp) < 3:
                    continue
                if r_idx == 0 and area > best_area:
                    best_area = area
                    best_centroid = (round(cx, 1), round(cy, 1))
                cmds = [f"M{simp[0][0]:.1f} {simp[0][1]:.1f}"]
                for x, y in simp[1:-1]:
                    cmds.append(f"L{x:.1f} {y:.1f}")
                cmds.append("Z")
                path_parts.append("".join(cmds))

        cx, cy = best_centroid
        if uf in manual_labels:
            lx, ly, has_leader = manual_labels[uf]
            entry = {
                "uf": uf,
                "nome": uf_nome,
                "regiao": regiao,
                "d": " ".join(path_parts),
                "labelX": lx,
                "labelY": ly,
            }
            if has_leader:
                entry["leaderTo"] = [cx, cy]
        else:
            # Fine nudge for a few irregular shapes
            nudges = {
                "PA": (0.0, 8.0),
                "PI": (4.0, 10.0),
                "BA": (4.0, -4.0),
                "MG": (6.0, 4.0),
                "PR": (-4.0, 2.0),
                "RS": (4.0, -4.0),
                "AM": (-8.0, 4.0),
                "MT": (0.0, 6.0),
                "GO": (-8.0, 8.0),
            }
            dx, dy = nudges.get(uf, (0.0, 0.0))
            entry = {
                "uf": uf,
                "nome": uf_nome,
                "regiao": regiao,
                "d": " ".join(path_parts),
                "labelX": round(cx + dx, 1),
                "labelY": round(cy + dy, 1),
            }
        map_entries[uf] = entry

    OUT_MAP_TS.parent.mkdir(parents=True, exist_ok=True)
    ts_lines = [
        "// Gerado automaticamente a partir da malha oficial IBGE (27 UFs).",
        "import type { Region } from '../types/enamed';",
        "",
        "export interface UfMapShape {",
        "  uf: string;",
        "  nome: string;",
        "  regiao: Region;",
        "  d: string;",
        "  labelX: number;",
        "  labelY: number;",
        "  leaderTo?: [number, number];",
        "}",
        "",
        'export const MAP_VIEWBOX = "0 0 600 620";',
        "",
        "export const BRAZIL_UF_SHAPES: UfMapShape[] = "
        + json.dumps([map_entries[uf] for uf in sorted(map_entries)], ensure_ascii=False, indent=2)
        + ";",
        "",
    ]
    OUT_MAP_TS.write_text("\n".join(ts_lines), encoding="utf-8")


def main() -> None:
    print("1/5 Lendo planilhas oficiais INEP (2025 & 2026)...")
    off25 = parse_xlsx_official(XLSX_2025)
    off26 = parse_xlsx_official(XLSX_2026)

    print("2/5 Processando microdados 2025 (ARQ3)...")
    m25 = parse_microdados_2025()

    print("3/5 Processando microdados 2026 (ARQ1 + ARQ3 Concluintes & Quartanistas)...")
    m26 = parse_microdados_2026()

    all_codes = sorted(set(off25) | set(off26), key=lambda x: int(x))

    # Build national reference summaries first
    denoms25 = [d for _, d in AREAS_2025]
    denoms26 = [d for _, d in AREAS_2026]

    c26_conc = m26["cohorts"]["concluinte"]
    c26_quar = m26["cohorts"]["quartanista"]

    nat_micro_25 = summarize_scores(
        m25["nat_nt"], m25["nat_tri"], m25["nat_areas"], denoms25, m25["nat_area_n"]
    )
    nat_micro_26_conc = summarize_scores(
        c26_conc["nat_nt"],
        c26_conc["nat_tri"],
        c26_conc["nat_areas"],
        denoms26,
        c26_conc["nat_area_n"],
    )
    nat_micro_26_quar = summarize_scores(
        c26_quar["nat_nt"],
        c26_quar["nat_tri"],
        c26_quar["nat_areas"],
        denoms26,
        c26_quar["nat_area_n"],
    )

    # Assemble per-course summaries + details
    courses_map: dict[str, dict] = {}
    details_map: dict[str, dict] = {}
    ruido_coorte_count = 0

    for co in all_codes:
        r25 = off25.get(co)
        r26 = off26.get(co)
        base = r26 or r25
        assert base is not None

        edicoes: dict[str, dict] = {}
        detail_entry: dict = {}

        if r25 is not None:
            nts = m25["course_nt"].get(co, [])
            tris = m25["course_tri"].get(co, [])
            an = m25["course_area_n"].get(co, 0)
            asums = m25["course_areas"].get(co, [0.0] * 5)
            s25 = summarize_scores(nts, tris, asums, denoms25, an) if nts else None

            edicoes["2025"] = {
                "inscritos": r25["inscritos"],
                "avaliados": r25["avaliados"],
                "proficientes": r25["proficientes"],
                "pctProficiencia": r25["pctProficiencia"],
                "conceitoMec": r25["conceitoMec"],
                "statusConceito": r25["statusConceito"],
                "taxaParticipacao": r25["taxaParticipacao"],
                "wilsonLower95": r25["wilsonLower95"],
                "rankNacional": None,
                "rankUf": None,
                "notaMedia": s25["media"] if s25 else None,
                "notaMediana": s25["p50"] if s25 else None,
                "notaP25": s25["p25"] if s25 else None,
                "notaP75": s25["p75"] if s25 else None,
                "iqr": s25["iqr"] if s25 else None,
                "triMedia": s25["triMedia"] if s25 else None,
            }
            if s25:
                detail_entry["2025"] = s25

        coorte_ruido = False
        if r26 is not None:
            nts_c = c26_conc["nt"].get(co, [])
            tris_c = c26_conc["tri"].get(co, [])
            an_c = c26_conc["area_n"].get(co, 0)
            asums_c = c26_conc["areas"].get(co, [0.0] * 7)
            s26_c = summarize_scores(nts_c, tris_c, asums_c, denoms26, an_c) if nts_c else None

            nts_q = c26_quar["nt"].get(co, [])
            tris_q = c26_quar["tri"].get(co, [])
            an_q = c26_quar["area_n"].get(co, 0)
            asums_q = c26_quar["areas"].get(co, [0.0] * 7)
            s26_q = (
                summarize_scores(nts_q, tris_q, asums_q, denoms26, an_q)
                if len(nts_q) >= 5
                else None
            )

            off_av = r26["avaliados"]
            if off_av is not None and abs(len(nts_c) - off_av) > 3:
                coorte_ruido = True
                ruido_coorte_count += 1

            edicoes["2026"] = {
                "inscritos": r26["inscritos"],
                "avaliados": r26["avaliados"],
                "proficientes": r26["proficientes"],
                "pctProficiencia": r26["pctProficiencia"],
                "conceitoMec": r26["conceitoMec"],
                "statusConceito": r26["statusConceito"],
                "taxaParticipacao": r26["taxaParticipacao"],
                "wilsonLower95": r26["wilsonLower95"],
                "rankNacional": None,
                "rankUf": None,
                "notaMedia": s26_c["media"] if s26_c else None,
                "notaMediana": s26_c["p50"] if s26_c else None,
                "notaP25": s26_c["p25"] if s26_c else None,
                "notaP75": s26_c["p75"] if s26_c else None,
                "iqr": s26_c["iqr"] if s26_c else None,
                "triMedia": s26_c["triMedia"] if s26_c else None,
                "quartanistasN": len(nts_q) if nts_q else None,
                "quartanistasPct60": s26_q["pct60"] if s26_q else None,
            }
            arq1_c = m26["arq1_counts"].get(co, {"1": 0, "3": 0})
            d26: dict = {
                "arq1InscritosConcluintes": arq1_c["1"],
                "arq1InscritosQuartanistas": arq1_c["3"],
            }
            if s26_c:
                d26["concluintes"] = s26_c
            if s26_q:
                d26["quartanistas"] = s26_q
            detail_entry["2026"] = d26

        courses_map[co] = {
            "coCurso": co,
            "coIes": base["coIes"],
            "sigla": base["sigla"],
            "siglaOficial": base["siglaOficial"],
            "nomeIes": base["nomeIes"],
            "municipio": base["municipio"],
            "uf": base["uf"],
            "ufNome": base["ufNome"],
            "regiao": base["regiao"],
            "categoria": base["categoria"],
            "orgAcademica": base["orgAcademica"],
            "cebas": base["cebas"],
            "edicoes": edicoes,
            "coorteEstimadaRuido": coorte_ruido,
        }
        details_map[co] = detail_entry

    # Assign national & UF rankings per edition (evaluated courses only)
    for yr in ("2025", "2026"):
        eval_courses = [
            c
            for c in courses_map.values()
            if yr in c["edicoes"] and c["edicoes"][yr]["conceitoMec"] is not None
        ]
        eval_courses.sort(
            key=lambda c: (
                -(c["edicoes"][yr]["pctProficiencia"] or 0.0),
                -(c["edicoes"][yr]["avaliados"] or 0),
                -(c["edicoes"][yr]["notaMedia"] or 0.0),
                int(c["coCurso"]),
            )
        )
        uf_counters: dict[str, int] = Counter()
        for idx, c in enumerate(eval_courses, start=1):
            c["edicoes"][yr]["rankNacional"] = idx
            uf_counters[c["uf"]] += 1
            c["edicoes"][yr]["rankUf"] = uf_counters[c["uf"]]

    # Compute delta25to26
    for c in courses_map.values():
        e25 = c["edicoes"].get("2025")
        e26 = c["edicoes"].get("2026")
        has25 = e25 is not None and e25["conceitoMec"] is not None
        has26 = e26 is not None and e26["conceitoMec"] is not None

        if has25 and has26:
            pp = round((e26["pctProficiencia"] or 0.0) - (e25["pctProficiencia"] or 0.0), 1)
            rank_diff = (e25["rankNacional"] or 0) - (e26["rankNacional"] or 0)
            conc_diff = (e26["conceitoMec"] or 0) - (e25["conceitoMec"] or 0)
            n25 = e25["avaliados"] or 0
            n26 = e26["avaliados"] or 0
            n_diff = n26 - n25
            n_diff_pct = round(100.0 * n_diff / n25, 1) if n25 > 0 else None
            shrink_alert = bool(n_diff_pct is not None and n_diff_pct <= -35.0 and n25 >= 15)
            c["delta25to26"] = {
                "pp": pp,
                "rankDiff": rank_diff,
                "conceitoDiff": conc_diff,
                "nDiff": n_diff,
                "nDiffPct": n_diff_pct,
                "alertaEncolhimento": shrink_alert,
                "estreante2026": False,
            }
        else:
            c["delta25to26"] = {
                "pp": None,
                "rankDiff": None,
                "conceitoDiff": None,
                "nDiff": None,
                "nDiffPct": None,
                "alertaEncolhimento": False,
                "estreante2026": bool(has26 and not has25),
            }

    # Sort courses_summary cleanly: 2026 rank asc, then 2025 rank asc, then coCurso
    courses_list = sorted(
        courses_map.values(),
        key=lambda c: (
            c["edicoes"].get("2026", {}).get("rankNacional") or 9999,
            c["edicoes"].get("2025", {}).get("rankNacional") or 9999,
            int(c["coCurso"]),
        ),
    )

    # --- States Summary ---
    states_map: dict[str, dict] = {}
    for uf, (uf_nome, regiao, _) in sorted(UF_META.items()):
        s_entry: dict = {"uf": uf, "ufNome": uf_nome, "regiao": regiao}
        for yr in ("2025", "2026"):
            yr_all = [c for c in courses_list if c["uf"] == uf and yr in c["edicoes"]]
            yr_eval = [c for c in yr_all if c["edicoes"][yr]["conceitoMec"] is not None]
            yr_sc = [c for c in yr_all if c["edicoes"][yr]["conceitoMec"] is None]

            insc = sum(c["edicoes"][yr]["inscritos"] or 0 for c in yr_all)
            av = sum(c["edicoes"][yr]["avaliados"] or 0 for c in yr_eval)
            prof = sum(c["edicoes"][yr]["proficientes"] or 0 for c in yr_eval)
            pct_pond = round(100.0 * prof / av, 1) if av > 0 else None
            pct_simp = (
                round(
                    sum(c["edicoes"][yr]["pctProficiencia"] or 0.0 for c in yr_eval) / len(yr_eval),
                    1,
                )
                if yr_eval
                else None
            )
            # Weighted mean of NT_GER across evaluated courses
            w_nota_num = sum(
                (c["edicoes"][yr]["notaMedia"] or 0.0) * (c["edicoes"][yr]["avaliados"] or 0)
                for c in yr_eval
                if c["edicoes"][yr]["notaMedia"] is not None
            )
            w_nota_den = sum(
                c["edicoes"][yr]["avaliados"] or 0
                for c in yr_eval
                if c["edicoes"][yr]["notaMedia"] is not None
            )
            nota_pond = round(w_nota_num / w_nota_den, 1) if w_nota_den > 0 else None

            dist = {str(k): 0 for k in range(1, 6)}
            for c in yr_eval:
                dist[str(c["edicoes"][yr]["conceitoMec"])] += 1

            s_entry[yr] = {
                "cursosAvaliados": len(yr_eval),
                "cursosSc": len(yr_sc),
                "inscritos": insc,
                "avaliados": av,
                "proficientes": prof,
                "pctPonderada": pct_pond,
                "pctSimples": pct_simp,
                "notaMediaPonderada": nota_pond,
                "conceitosDist": dist,
                "rankPonderada": None,
                "rankSimples": None,
            }
        e25, e26 = s_entry["2025"], s_entry["2026"]
        s_entry["delta25to26"] = {
            "ppPonderada": (
                round(e26["pctPonderada"] - e25["pctPonderada"], 1)
                if e26["pctPonderada"] is not None and e25["pctPonderada"] is not None
                else None
            ),
            "ppSimples": (
                round(e26["pctSimples"] - e25["pctSimples"], 1)
                if e26["pctSimples"] is not None and e25["pctSimples"] is not None
                else None
            ),
            "nDiffPct": (
                round(100.0 * (e26["avaliados"] - e25["avaliados"]) / e25["avaliados"], 1)
                if e25["avaliados"] > 0
                else None
            ),
        }
        states_map[uf] = s_entry

    for yr in ("2025", "2026"):
        for metric_key, rank_key in [("pctPonderada", "rankPonderada"), ("pctSimples", "rankSimples")]:
            ranked = sorted(
                [s for s in states_map.values() if s[yr][metric_key] is not None],
                key=lambda s: (-(s[yr][metric_key] or 0.0), -s[yr]["avaliados"]),
            )
            for idx, s in enumerate(ranked, start=1):
                s[yr][rank_key] = idx

    states_list = sorted(
        states_map.values(),
        key=lambda s: (s["2026"]["rankPonderada"] or 99, s["uf"]),
    )

    # --- National KPIs & Categories ---
    national: dict[str, dict] = {}
    categories_out: dict[str, list[dict]] = {}

    for yr, nat_m in [("2025", nat_micro_25), ("2026", nat_micro_26_conc)]:
        yr_all = [c for c in courses_list if yr in c["edicoes"]]
        yr_eval = [c for c in yr_all if c["edicoes"][yr]["conceitoMec"] is not None]
        yr_sc = [c for c in yr_all if c["edicoes"][yr]["statusConceito"] == "SC"]
        yr_sj = [c for c in yr_all if c["edicoes"][yr]["statusConceito"] == "sub_judice"]

        insc = sum(c["edicoes"][yr]["inscritos"] or 0 for c in yr_all)
        av = sum(c["edicoes"][yr]["avaliados"] or 0 for c in yr_eval)
        prof = sum(c["edicoes"][yr]["proficientes"] or 0 for c in yr_eval)
        pct_pond = round(100.0 * prof / av, 1)
        pct_simp = round(
            sum(c["edicoes"][yr]["pctProficiencia"] or 0.0 for c in yr_eval) / len(yr_eval), 1
        )
        c_cnt = Counter(c["edicoes"][yr]["conceitoMec"] for c in yr_eval)
        c45 = c_cnt[4] + c_cnt[5]
        c12 = c_cnt[1] + c_cnt[2]
        n30 = sum(1 for c in yr_eval if (c["edicoes"][yr]["avaliados"] or 0) < 30)
        n50 = sum(1 for c in yr_eval if (c["edicoes"][yr]["avaliados"] or 0) < 50)

        h_tot = sum(nat_m["hist20"]) or 1
        hist_pct = [round(100.0 * x / h_tot, 2) for x in nat_m["hist20"]]

        national[yr] = {
            "cursosTotal": len(yr_all),
            "cursosAvaliados": len(yr_eval),
            "cursosSc": len(yr_sc),
            "cursosSubJudice": len(yr_sj),
            "inscritos": insc,
            "avaliados": av,
            "proficientes": prof,
            "pctPonderada": pct_pond,
            "pctSimples": pct_simp,
            "notaMedia": nat_m["media"],
            "notaMediana": nat_m["p50"],
            "notaP25": nat_m["p25"],
            "notaP75": nat_m["p75"],
            "iqr": nat_m["iqr"],
            "cursosC4C5": c45,
            "pctC4C5": round(100.0 * c45 / len(yr_eval), 1),
            "cursosC1C2": c12,
            "pctC1C2": round(100.0 * c12 / len(yr_eval), 1),
            "cursosSmallN30": n30,
            "cursosSmallN50": n50,
            "conceitosDist": [
                {
                    "conceito": k,
                    "count": c_cnt[k],
                    "pct": round(100.0 * c_cnt[k] / len(yr_eval), 1),
                }
                for k in range(1, 6)
            ],
            "hist20Pct": hist_pct,
        }

        cat_rows = []
        for cat in CATEGORY_ORDER:
            ce = [c for c in yr_eval if c["categoria"] == cat]
            if not ce:
                continue
            cav = sum(c["edicoes"][yr]["avaliados"] or 0 for c in ce)
            cpr = sum(c["edicoes"][yr]["proficientes"] or 0 for c in ce)
            cpct_p = round(100.0 * cpr / cav, 1) if cav > 0 else 0.0
            cpct_s = round(
                sum(c["edicoes"][yr]["pctProficiencia"] or 0.0 for c in ce) / len(ce), 1
            )
            wn_num = sum(
                (c["edicoes"][yr]["notaMedia"] or 0.0) * (c["edicoes"][yr]["avaliados"] or 0)
                for c in ce
                if c["edicoes"][yr]["notaMedia"] is not None
            )
            wn_den = sum(
                c["edicoes"][yr]["avaliados"] or 0
                for c in ce
                if c["edicoes"][yr]["notaMedia"] is not None
            )
            cat_rows.append(
                {
                    "categoria": cat,
                    "cursosAvaliados": len(ce),
                    "avaliados": cav,
                    "proficientes": cpr,
                    "pctPonderada": cpct_p,
                    "pctSimples": cpct_s,
                    "notaMedia": round(wn_num / wn_den, 1) if wn_den > 0 else None,
                }
            )
        cat_rows.sort(key=lambda r: -r["pctPonderada"])
        categories_out[yr] = cat_rows

    n25, n26 = national["2025"], national["2026"]
    national["delta25to26"] = {
        "avaliadosDiff": n26["avaliados"] - n25["avaliados"],
        "avaliadosDiffPct": round(100.0 * (n26["avaliados"] - n25["avaliados"]) / n25["avaliados"], 1),
        "proficientesDiff": n26["proficientes"] - n25["proficientes"],
        "proficientesDiffPct": round(
            100.0 * (n26["proficientes"] - n25["proficientes"]) / n25["proficientes"], 1
        ),
        "pctPonderadaPp": round(n26["pctPonderada"] - n25["pctPonderada"], 1),
        "pctSimplesPp": round(n26["pctSimples"] - n25["pctSimples"], 1),
        "cursosC4C5Diff": n26["cursosC4C5"] - n25["cursosC4C5"],
        "pctC4C5Pp": round(n26["pctC4C5"] - n25["pctC4C5"], 1),
        "cursosC1C2Diff": n26["cursosC1C2"] - n25["cursosC1C2"],
        "notaMediaDiff": round(n26["notaMedia"] - n25["notaMedia"], 1),
    }

    # --- 5x5 Transition Matrix (2025 -> 2026) ---
    matrix = [[0] * 5 for _ in range(5)]
    dir_deltas: dict[str, list[float]] = {"subiu": [], "manteve": [], "caiu": []}
    for c in courses_list:
        e25 = c["edicoes"].get("2025")
        e26 = c["edicoes"].get("2026")
        if e25 and e26 and e25["conceitoMec"] and e26["conceitoMec"]:
            c5 = e25["conceitoMec"]
            c6 = e26["conceitoMec"]
            matrix[c5 - 1][c6 - 1] += 1
            ndp = c["delta25to26"]["nDiffPct"]
            if ndp is not None:
                if c6 > c5:
                    dir_deltas["subiu"].append(ndp)
                elif c6 == c5:
                    dir_deltas["manteve"].append(ndp)
                else:
                    dir_deltas["caiu"].append(ndp)

    paired_total = sum(sum(row) for row in matrix)
    transition_summary = {}
    for k, vals in dir_deltas.items():
        transition_summary[k] = {
            "count": len(vals),
            "pct": round(100.0 * len(vals) / paired_total, 1) if paired_total else 0.0,
            "medianDeltaNPct": round(statistics.median(vals), 1) if vals else 0.0,
        }

    # --- Quartanistas vs Concluintes 2026 ---
    qh_tot = sum(nat_micro_26_quar["hist20"]) or 1
    ch_tot = sum(nat_micro_26_conc["hist20"]) or 1
    q_by_cat = []
    for cat in CATEGORY_ORDER:
        qv = c26_quar["by_cat_nt"].get(cat, [])
        cv = c26_conc["by_cat_nt"].get(cat, [])
        if not qv and not cv:
            continue
        q_by_cat.append(
            {
                "categoria": cat,
                "quartanistasN": len(qv),
                "quartanistasPct60": round(100.0 * sum(1 for x in qv if x >= 60.0) / len(qv), 1)
                if qv
                else None,
                "quartanistasMedia": round(sum(qv) / len(qv), 1) if qv else None,
                "concluintesN": len(cv),
                "concluintesPct60": round(100.0 * sum(1 for x in cv if x >= 60.0) / len(cv), 1)
                if cv
                else None,
                "concluintesMedia": round(sum(cv) / len(cv), 1) if cv else None,
            }
        )
    q_by_cat.sort(key=lambda x: -(x["concluintesMedia"] or 0.0))

    analytics_out = {
        "metadata": {
            "extractedAt": "2026-12-16",
            "sourceUrls": {
                "enamedPortal": "https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enamed/resultados",
                "microdados2025": "https://download.inep.gov.br/microdados/microdados_enamed_2025.zip",
                "microdados2026": "https://download.inep.gov.br/microdados/microdados_enamed_2026.zip",
                "conceito2025": "https://download.inep.gov.br/educacao_superior/indicadores/resultados/2025/conceito_enade_medicina_2025.xlsx",
                "conceito2026": "https://download.inep.gov.br/educacao_superior/indicadores/resultados/2026/conceito_enamed_2026.xlsx",
            },
            "ruidoCoorteCursos": ruido_coorte_count,
        },
        "national": national,
        "transitionMatrix": {
            "pairedTotal": paired_total,
            "matrix": matrix,
            "summary": transition_summary,
        },
        "categories": categories_out,
        "areas": {
            "areas2025": [
                {"label": lbl, "items": items, "pctAcerto": nat_micro_25["areas"][i]}
                for i, (lbl, items) in enumerate(AREAS_2025)
            ],
            "areas2026Concluintes": [
                {"label": lbl, "items": items, "pctAcerto": nat_micro_26_conc["areas"][i]}
                for i, (lbl, items) in enumerate(AREAS_2026)
            ],
            "areas2026Quartanistas": [
                {"label": lbl, "items": items, "pctAcerto": nat_micro_26_quar["areas"][i]}
                for i, (lbl, items) in enumerate(AREAS_2026)
            ],
        },
        "quartanistas2026": {
            "totalValid": nat_micro_26_quar["totalMicro"],
            "pct60": nat_micro_26_quar["pct60"],
            "notaMedia": nat_micro_26_quar["media"],
            "notaMediana": nat_micro_26_quar["p50"],
            "notaP25": nat_micro_26_quar["p25"],
            "notaP75": nat_micro_26_quar["p75"],
            "iqr": nat_micro_26_quar["iqr"],
            "triMedia": nat_micro_26_quar["triMedia"],
            "hist20Pct": [round(100.0 * x / qh_tot, 2) for x in nat_micro_26_quar["hist20"]],
            "concluintesHist20Pct": [
                round(100.0 * x / ch_tot, 2) for x in nat_micro_26_conc["hist20"]
            ],
            "byCategoria": q_by_cat,
        },
    }

    print("4/5 Gerando mapa SVG do Brasil (IBGE 27 UFs)...")
    build_brazil_svg_map()

    print("5/5 Gravando arquivos JSON em public/data/...")
    OUT_DATA_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DATA_DIR / "courses_summary.json").write_text(
        json.dumps(
            {
                "generatedAt": "2026-12-16",
                "totalCourses": len(courses_list),
                "courses": courses_list,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    (OUT_DATA_DIR / "states_summary.json").write_text(
        json.dumps(
            {"generatedAt": "2026-12-16", "states": states_list},
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    (OUT_DATA_DIR / "analytics_summary.json").write_text(
        json.dumps(analytics_out, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    (OUT_DATA_DIR / "course_details.json").write_text(
        json.dumps(details_map, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # Audit printout
    print("\n=== AUDITORIA FINAL DO ETL ===")
    print(
        f"2025: {n25['cursosAvaliados']} avaliados (+{n25['cursosSc']} SC, +{n25['cursosSubJudice']} sub judice), "
        f"n={n25['avaliados']}, prof={n25['proficientes']} ({n25['pctPonderada']}%), "
        f"conceitos={[d['count'] for d in n25['conceitosDist']]}"
    )
    print(
        f"2026: {n26['cursosAvaliados']} avaliados (+{n26['cursosSc']} SC), "
        f"n={n26['avaliados']}, prof={n26['proficientes']} ({n26['pctPonderada']}%), "
        f"conceitos={[d['count'] for d in n26['conceitosDist']]}"
    )
    print(
        f"2026 Quartanistas: valid={nat_micro_26_quar['totalMicro']}, "
        f">=60={nat_micro_26_quar['pct60']}%, media={nat_micro_26_quar['media']}"
    )
    print(f"Transition matrix (paired={paired_total}): {transition_summary}")
    print(f"Courses flagged coorteEstimadaRuido={ruido_coorte_count}")
    for fn in sorted(OUT_DATA_DIR.glob("*.json")):
        print(f"  {fn.name}: {fn.stat().st_size / 1024:.1f} KB")
    print(f"  {OUT_MAP_TS.name}: {OUT_MAP_TS.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
