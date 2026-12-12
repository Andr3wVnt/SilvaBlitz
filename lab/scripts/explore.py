#!/usr/bin/env python3

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

HERE = Path(__file__).resolve().parent if "__file__" in globals() else Path.cwd()
DATA = HERE.parent / "data"
OUT = HERE.parent / "out"
OUT.mkdir(exist_ok=True)


def load_day(path):
    d = json.loads(path.read_text(encoding="utf-8"))
    df = pd.DataFrame(d["randuri"], columns=d["coloane"])
    df["zi"] = d["zi"]
    return df


df = pd.concat([load_day(p) for p in sorted(DATA.glob("*.json"))], ignore_index=True)
df["data_emitere"] = pd.to_datetime(df["data_emitere"])
df["ora"] = df["data_emitere"].dt.hour
print(df.shape)

print(df.dtypes, "\n")
print(df.isna().sum(), "\n")
for col in [
    "prefix_cod",
    "tip_provenienta",
    "tip_operator",
    "mijloc",
    "categorie",
    "status",
]:
    print(df[col].value_counts(dropna=False), "\n")

pct = [0.5, 0.9, 0.95, 0.99, 0.999]
print(df.groupby("mijloc")["volum_mc"].describe(percentiles=pct).round(1).to_string())

fig, ax = plt.subplots(figsize=(8, 4))
df.boxplot(column="volum_mc", by="mijloc", ax=ax)
ax.set_yscale("log")
fig.savefig(OUT / "volum_pe_mijloc.png", dpi=120)

per_ora = pd.DataFrame(df.groupby(["zi", "ora"]).size().unstack(fill_value=0))
print(per_ora.mean().round(0).to_string())

fig, ax = plt.subplots(figsize=(8, 4))
per_ora.T.plot(ax=ax)
ax.set_xlabel("ora")
ax.set_ylabel("avize")
fig.savefig(OUT / "avize_pe_ora.png", dpi=120)

# %% Coduri de aviz duplicate
dup = df[df.duplicated("aviz_id", keep=False)].sort_values(["aviz_id", "data_emitere"])
print(
    "rânduri cu cod repetat:", len(dup), "| coduri distincte:", dup["aviz_id"].nunique()
)
print(dup.head(20).to_string())

df = df.sort_values(["vehicul_id", "data_emitere"])
df["pauza_min"] = (
    df.groupby("vehicul_id")["data_emitere"].diff().dt.total_seconds() / 60
)
print(df["pauza_min"].describe(percentiles=[0.01, 0.05, 0.25, 0.5]).round(1))
print("pauze sub 10 min:", (df["pauza_min"] < 10).sum())

print(df.groupby(["zi", "vehicul_id"]).size().sort_values(ascending=False).head(15))

print(df.groupby(["zi", "operator_id"]).size().sort_values(ascending=False).head(15))

auto = df.loc[df["mijloc"] == "auto"]
print(auto["volum_mc"].describe(percentiles=[0.99, 0.995, 0.999, 0.9999]).round(1))
for lo in [45, 50, 55, 60, 70, 80, 100]:
    print(f"auto > {lo} m3:", int((auto["volum_mc"] > lo).sum()))
print("atelaj > 5 m3:", int(((df["mijloc"] == "atelaj") & (df["volum_mc"] > 5)).sum()))

d = (
    df.dropna(subset=["vehicul_id"])
    .sort_values(by=["vehicul_id", "data_emitere"])
    .copy()
)
d["pauza_min"] = (
    d.groupby(["zi", "vehicul_id"])["data_emitere"].diff().dt.total_seconds() / 60
)
print(d["pauza_min"].describe(percentiles=[0.01, 0.05, 0.25, 0.5]).round(1))
for m in [2, 5, 10, 30, 60]:
    print(f"pauze < {m} min:", int((d["pauza_min"] < m).sum()))

n_zi = d.groupby(["zi", "vehicul_id"]).size()
print(n_zi.value_counts().sort_index().to_string())

noapte = df.loc[df["ora"] < 5]
print(noapte[["zi", "operator_id"]].value_counts().head(15))
print(noapte[["zi", "vehicul_id"]].value_counts().head(15))

df["aviz_num"] = df["aviz_id"].str[3:].astype(int)
print(df["aviz_num"].describe())
dup2 = df.loc[df.duplicated("aviz_id", keep=False)]
print(
    "duplicate în aceeași zi:",
    int(dup2.duplicated(["zi", "aviz_id"], keep=False).sum()),
)

print(df.loc[df["prefix_cod"] == "XX"].head(10).to_string())
print(df.loc[df["vehicul_id"].isna()]["mijloc"].value_counts())
print(df.loc[df["status"] == "editat"].head(10).to_string())

x = df.loc[(df["vehicul_id"] == "VEH-098518") & (df["zi"] == "2026-07-15")]
print(
    x[["data_emitere", "provenienta_id", "operator_id", "mijloc", "status", "volum_mc"]]
    .sort_values(by="data_emitere")
    .to_string()
)

print(
    pd.cut(auto["volum_mc"], [55, 58, 60, 62, 64, 66, 68, 70, 80, 200])
    .value_counts()
    .sort_index()
)
print(auto["volum_mc"].nlargest(30).round(1).tolist())

for m in ["auto", "atelaj"]:
    s = d.loc[d["mijloc"] == m, "pauza_min"]
    print(m, len(s), {t: int((s < t).sum()) for t in [2, 5, 10, 30]})

g = d.groupby(["zi", "vehicul_id"]).agg(
    n=("aviz_id", "size"), ops=("operator_id", "nunique"), mijloc=("mijloc", "first")
)
print(g.loc[g["n"] >= 10].sort_values(by="n", ascending=False).head(30))
print(g.loc[g["n"] >= 2].groupby("mijloc")["ops"].value_counts().head(20))

x = df.loc[
    (df["operator_id"] == "OP-00050") & (df["zi"] == "2026-06-03") & (df["ora"] < 5)
]
print(
    x.sort_values(by="data_emitere")[
        ["data_emitere", "vehicul_id", "mijloc", "provenienta_id", "volum_mc", "status"]
    ].to_string()
)

xx = df.loc[df["prefix_cod"] == "XX"]
key = ["vehicul_id", "operator_id", "provenienta_id"]
m = xx.merge(df.loc[df["prefix_cod"] != "XX"], on=key, suffixes=("_xx", "_alt"))
print(len(m), "perechi,", m["aviz_id_xx"].nunique(), "din", len(xx), "XX au pereche")
print(
    m[
        [
            "aviz_id_xx",
            "data_emitere_xx",
            "volum_mc_xx",
            "aviz_id_alt",
            "prefix_cod_alt",
            "status_alt",
            "data_emitere_alt",
            "volum_mc_alt",
        ]
    ]
    .head(20)
    .to_string()
)
