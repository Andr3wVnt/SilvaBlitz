#!/usr/bin/env python3

import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
OUT = HERE.parent / "out"
OUT.mkdir(exist_ok=True)
CACHE = DATA / "cache.pkl"

CRONOLOGIE = ("VEH-012712", "2026-06-03")


def load_day(path: Path) -> pd.DataFrame:
    d = json.loads(path.read_text(encoding="utf-8"))
    day = pd.DataFrame(d["randuri"], columns=d["coloane"])
    day["zi"] = d["zi"]
    return day


def load_all() -> pd.DataFrame:
    if CACHE.exists():
        return pd.read_pickle(CACHE)
    df = pd.concat(
        [load_day(p) for p in sorted(DATA.glob("*.json"))], ignore_index=True
    )
    df["data_emitere"] = pd.to_datetime(df["data_emitere"])
    df["ora"] = df["data_emitere"].dt.hour
    df.to_pickle(CACHE)
    return df


def title(text: str) -> None:
    print(f"\n{'=' * 8} {text} {'=' * 8}")


def prezentare(df: pd.DataFrame) -> None:
    title("Prezentare")
    print(df.shape)
    print(df.isna().sum()[lambda s: s > 0].to_string())
    for col in ["prefix_cod", "tip_provenienta", "mijloc", "categorie", "status"]:
        print("\n" + df[col].value_counts(dropna=False).to_string())


def volum(df: pd.DataFrame) -> None:
    title("Volum pe mijloc de transport")
    pct = [0.5, 0.9, 0.95, 0.99, 0.999]
    print(
        df.groupby("mijloc")["volum_mc"].describe(percentiles=pct).round(1).to_string()
    )

    auto = df.loc[df["mijloc"] == "auto"]
    print("\nauto: cele mai mari 30 de volume")
    print(auto["volum_mc"].nlargest(30).round(1).tolist())
    print(
        pd.cut(auto["volum_mc"], [55, 58, 60, 62, 64, 66, 68, 70, 80, 200])
        .value_counts()
        .sort_index()
    )
    for lo in [60, 70, 75, 80, 100]:
        print(f"auto > {lo} m3:", int((auto["volum_mc"] > lo).sum()))

    atelaj = df.loc[df["mijloc"] == "atelaj"]
    print("atelaj > 5 m3:", int((atelaj["volum_mc"] > 5).sum()))

    fig, ax = plt.subplots(figsize=(8, 4))
    df.boxplot(column="volum_mc", by="mijloc", ax=ax)
    ax.set_yscale("log")
    fig.savefig(OUT / "volum_pe_mijloc.png", dpi=120)


def ore(df: pd.DataFrame) -> None:
    title("Avize pe oră (media pe zi)")
    per_ora = pd.DataFrame(df.groupby(["zi", "ora"]).size().unstack(fill_value=0))
    print(per_ora.mean().round(0).to_string())
    fig, ax = plt.subplots(figsize=(8, 4))
    per_ora.T.plot(ax=ax, legend=False)
    ax.set_xlabel("ora")
    ax.set_ylabel("avize")
    fig.savefig(OUT / "avize_pe_ora.png", dpi=120)


def duplicate(df: pd.DataFrame) -> None:
    title("Coduri de aviz repetate")
    dup = df.loc[df.duplicated("aviz_id", keep=False)].sort_values(
        by=["aviz_id", "data_emitere"]
    )
    print("rânduri:", len(dup), "| coduri distincte:", dup["aviz_id"].nunique())
    print(
        "repetate în aceeași zi:",
        int(dup.duplicated(["zi", "aviz_id"], keep=False).sum()),
    )
    cols = ["aviz_id", "data_emitere", "vehicul_id", "operator_id", "volum_mc"]
    print(dup[cols].to_string())


def vehicule(df: pd.DataFrame) -> None:
    title("Avize pe vehicul și zi, operatori distincți")
    d = df.dropna(subset=["vehicul_id"])
    g = d.groupby(["zi", "vehicul_id"]).agg(
        n=("aviz_id", "size"),
        ops=("operator_id", "nunique"),
        mijloc=("mijloc", "first"),
    )
    print(g.loc[g["n"] >= 20].sort_values(by="n", ascending=False).head(30).to_string())
    print("\noperatori distincți pe vehicul-zi (vehicule cu >=2 avize):")
    print(
        g.loc[g["n"] >= 2].groupby("mijloc")["ops"].value_counts().head(20).to_string()
    )

    ops_total = d.groupby("vehicul_id")["operator_id"].nunique()
    print("\nvehicule cu >=8 operatori distincți în total (coduri comune?):")
    print(ops_total[ops_total >= 8].sort_values(ascending=False).head(20).to_string())

    print("\noperatori: avize pe zi")
    print(df[["zi", "operator_id"]].value_counts().head(10).to_string())


def burst(df: pd.DataFrame) -> None:
    title("Serii: >=3 avize în 10 min pe același vehicul")
    d = df.dropna(subset=["vehicul_id"])
    ops_total = d.groupby("vehicul_id")["operator_id"].nunique()
    comune = set(ops_total[ops_total >= 8].index)
    print("vehicule excluse (coduri comune):", len(comune))

    a = (
        d.loc[~d["vehicul_id"].isin(comune)]
        .sort_values(by=["vehicul_id", "data_emitere"])
        .copy()
    )
    a["urm2"] = a.groupby(["zi", "vehicul_id"])["data_emitere"].shift(-2)
    a["in_serie"] = (a["urm2"] - a["data_emitere"]).dt.total_seconds() <= 600

    for m in ["auto", "atelaj"]:
        s = a.loc[(a["mijloc"] == m) & a["in_serie"]]
        print(
            f"{m}: {len(s)} avize încep o serie, pe {s.groupby(['zi', 'vehicul_id']).ngroups} vehicule-zile"
        )
    print(
        a.loc[a["in_serie"]]
        .groupby(["zi", "vehicul_id"])
        .size()
        .sort_values(ascending=False)
        .head(25)
        .to_string()
    )


def noapte(df: pd.DataFrame) -> None:
    title("Noapte (00:00-05:00)")
    n = df.loc[df["ora"] < 5]
    per_op = n[["zi", "operator_id"]].value_counts()
    print("operator-nopți cu >=10 avize:", int((per_op >= 10).sum()))
    print(per_op.head(15).to_string())
    print("\nvehicule:")
    print(n[["zi", "vehicul_id"]].value_counts().head(15).to_string())


def repetat(df: pd.DataFrame) -> None:
    title("Același volum repetat pe vehicul și zi (>=5 ori)")
    r = (
        df.dropna(subset=["vehicul_id"])
        .groupby(["zi", "vehicul_id", "volum_mc"])
        .size()
    )
    r = r[r >= 5].sort_values(ascending=False)
    print(len(r), "combinații")
    print(r.head(25).to_string())


def xx(df: pd.DataFrame) -> None:
    title("Prefix XX și status editat")
    x = df.loc[df["prefix_cod"] == "XX"]
    print(x.head(10).to_string())
    print("\neditat:", int((df["status"] == "editat").sum()))
    cols = [
        "vehicul_id",
        "operator_id",
        "provenienta_id",
        "volum_mc",
        "aviz_id",
        "data_emitere",
    ]
    ed = df.loc[df["status"] == "editat", cols]
    m = x[cols].merge(
        ed,
        on=["vehicul_id", "operator_id", "provenienta_id", "volum_mc"],
        suffixes=("_xx", "_ed"),
    )
    print(
        f"\n{len(m)} perechi XX-editat cu volum identic ({m['aviz_id_xx'].nunique()} din {len(x)} XX)"
    )
    print(m.head(20).to_string())


def cronologie(df: pd.DataFrame) -> None:
    veh, zi = CRONOLOGIE
    title(f"Cronologie {veh}, {zi}")
    x = df.loc[(df["vehicul_id"] == veh) & (df["zi"] == zi)].sort_values(
        by="data_emitere"
    )
    cols = [
        "data_emitere",
        "aviz_id",
        "operator_id",
        "provenienta_id",
        "mijloc",
        "status",
        "volum_mc",
    ]
    print(x[cols].to_string())


def serii(df: pd.DataFrame) -> None:
    title("Serii pe vehicul (lanț: pauză <= 10 min), distribuții")
    d = df.dropna(subset=["vehicul_id"])
    ops_total = d.groupby("vehicul_id")["operator_id"].nunique()
    print("vehicule:", len(ops_total))
    print("operatori distincți pe vehicul, toate zilele:")
    print(ops_total.value_counts().sort_index().head(30).to_string())

    d = d.sort_values(by=["vehicul_id", "data_emitere"]).copy()
    gap = d.groupby(["zi", "vehicul_id"])["data_emitere"].diff().dt.total_seconds() / 60
    d["run"] = (gap.isna() | (gap > 10)).cumsum()
    runs = d.groupby("run").agg(
        zi=("zi", "first"),
        vehicul=("vehicul_id", "first"),
        mijloc=("mijloc", "first"),
        n=("aviz_id", "size"),
        ops=("operator_id", "nunique"),
        start=("data_emitere", "min"),
        end=("data_emitere", "max"),
    )
    runs["minute"] = (runs["end"] - runs["start"]).dt.total_seconds() / 60
    runs["comun"] = runs["vehicul"].map(ops_total) >= 8
    runs = runs.loc[runs["n"] >= 3]

    print("\nserii cu >=3 avize:", len(runs))
    print("lungimea seriilor:")
    print(runs["n"].value_counts().sort_index().to_string())
    print("\ndin care la vehicule 'comune' (>=8 operatori):", int(runs["comun"].sum()))
    print(runs.groupby(["mijloc", "comun"]).size().to_string())

    print("\nserii cu >=6 avize, cele mai dense primele:")
    top = runs.loc[runs["n"] >= 6].copy()
    top["avize_pe_min"] = (top["n"] / top["minute"].clip(lower=1)).round(2)
    cols = ["zi", "vehicul", "mijloc", "n", "ops", "minute", "avize_pe_min", "comun"]
    print(
        top.sort_values(by="avize_pe_min", ascending=False)[cols].head(40).to_string()
    )


SECTIUNI = {
    "prezentare": prezentare,
    "volum": volum,
    "ore": ore,
    "duplicate": duplicate,
    "vehicule": vehicule,
    "burst": burst,
    "serii": serii,
    "noapte": noapte,
    "repetat": repetat,
    "xx": xx,
    "cronologie": cronologie,
}

if __name__ == "__main__":
    alese = sys.argv[1:] or list(SECTIUNI)
    necunoscute = [s for s in alese if s not in SECTIUNI]
    if necunoscute:
        sys.exit(f"Secțiuni necunoscute: {necunoscute}. Disponibile: {list(SECTIUNI)}")
    data = load_all()
    for nume in alese:
        SECTIUNI[nume](data)
