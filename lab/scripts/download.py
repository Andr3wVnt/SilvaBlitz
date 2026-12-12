#!/usr/bin/env python3

import os
import sys
from pathlib import Path

import requests

BASE = "https://zebrahack.iqnox.tech/api/v1"
KEY = os.environ.get("ZEBRAHACK_KEY")
DATA = Path(__file__).resolve().parent.parent / "data"
DATA.mkdir(exist_ok=True)

if not KEY:
    sys.exit("Lipsește variabila de mediu ZEBRAHACK_KEY")

HEADERS = {"X-App-Key": KEY}


def get_meta():
    r = requests.get(f"{BASE}/meta", headers=HEADERS, timeout=30)
    r.raise_for_status()
    return r.json()


def download_day(day: str):
    out = DATA / f"{day}.json"
    if out.exists():
        print(f"{day}: există deja")
        return
    r = requests.get(
        f"{BASE}/avize/export",
        params={"zi": day},
        headers=HEADERS,
        timeout=120,
    )
    r.raise_for_status()
    out.write_bytes(r.content)
    print(f"{day}: {len(r.content) / 1e6:.1f} MB")


if __name__ == "__main__":
    meta = get_meta()
    days = sys.argv[1:]
    if days == ["all"]:
        days = meta["avize"]["zile"]
    for d in days:
        download_day(d)
