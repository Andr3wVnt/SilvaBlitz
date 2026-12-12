#!/usr/bin/env python3

import json
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from explore import load_all

DEFAULT_OUT = HERE.parent.parent / "baselines.json"


def prag_auto(df: pd.DataFrame) -> int:
    top = df.loc[df["mijloc"] == "auto", "volum_mc"].nlargest(60).to_numpy()
    gaps = top[:-1] - top[1:]
    i = int(gaps.argmax())
    mijloc = (top[i] + top[i + 1]) / 2
    print(
        f"auto: cel mai mare gol e între {top[i + 1]:.1f} și {top[i]:.1f} -> mijloc {mijloc:.1f}"
    )
    return int(mijloc // 5 * 5)


def prag_atelaj(df: pd.DataFrame) -> float:
    return round(float(df.loc[df["mijloc"] == "atelaj", "volum_mc"].quantile(0.99)), 1)


def coduri_duplicate(df: pd.DataFrame) -> dict:
    cols = [
        "aviz_id",
        "zi",
        "data_emitere",
        "vehicul_id",
        "operator_id",
        "provenienta_id",
        "mijloc",
        "volum_mc",
    ]
    d = (
        df.loc[df.duplicated("aviz_id", keep=False), cols]
        .sort_values(by=["aviz_id", "data_emitere"])
        .copy()
    )
    d["data_emitere"] = d["data_emitere"].dt.strftime("%Y-%m-%dT%H:%M:%S")
    d = d.astype(object).where(d.notna(), None)
    return {
        k: g.drop(columns="aviz_id").to_dict("records") for k, g in d.groupby("aviz_id")
    }


if __name__ == "__main__":
    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUT
    df = load_all()

    out = {
        "meta": {"zile": int(df["zi"].nunique()), "avize": int(len(df))},
        "volum_max_mc": {"atelaj": prag_atelaj(df), "auto": prag_auto(df)},
        "noapte": {"ora_start": 0, "ora_end": 5, "min_avize_operator": 10},
        "serie_vehicul": {
            "pauza_max_min": 10,
            "grav": {"min_avize": 8, "durata_max_min": 15},
            "mediu": {"min_avize": 6, "min_avize_pe_min": 0.4},
            "un_singur_operator": True,
        },
        "coduri_duplicate": coduri_duplicate(df),
    }
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"scris {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")
    print(
        "praguri:",
        out["volum_max_mc"],
        "| coduri duplicate:",
        len(out["coduri_duplicate"]),
    )
