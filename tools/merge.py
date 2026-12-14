#!/usr/bin/env python3
"""Merge Sauti Yetu contribution zips into one dataset.

  python tools/merge.py contributions/ -o dataset/            # merge every .zip in the folder
  python tools/merge.py contributions/ -o dataset/ --remove <contributor-id>   # drop someone's data

Checks each row (known columns, allowed licence, audio file present, something was contributed),
keeps the newest entry per (contributor, language, phrase), and writes
dataset/metadata.csv, dataset/audio/*, dataset/stats.json. Standard library only.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import shutil
import sys
import zipfile
from collections import Counter
from pathlib import Path

REQUIRED = ["id", "contributor_id", "language", "prompt_id", "english", "translation", "audio_file", "license", "created_at"]
COLUMNS = ["id", "contributor_id", "language", "dialect", "prompt_id", "english", "translation", "audio_file", "duration_s", "age_group", "gender", "county", "license", "created_at"]
LICENSES = {"CC0-1.0", "CC-BY-4.0"}


def read_zip(path: Path):
    """Yield (row, audio_bytes_or_None, problem_or_None) for every row of one contribution zip."""
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        if "metadata.csv" not in names:
            yield None, None, f"{path.name}: no metadata.csv"
            return
        text = z.read("metadata.csv").decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        missing = [c for c in REQUIRED if c not in (reader.fieldnames or [])]
        if missing:
            yield None, None, f"{path.name}: metadata.csv is missing columns {missing}"
            return
        for row in reader:
            audio = None
            af = (row.get("audio_file") or "").strip()
            if af:
                if ".." in af or af.startswith("/") or af not in names:
                    yield row, None, f"{path.name}: audio file '{af}' not found for {row.get('id')}"
                    continue
                audio = z.read(af)
            if not (row.get("translation") or "").strip() and audio is None:
                yield row, None, f"{path.name}: {row.get('id')} has neither text nor audio"
                continue
            if row.get("license") not in LICENSES:
                yield row, None, f"{path.name}: {row.get('id')} has an unknown licence '{row.get('license')}'"
                continue
            yield row, audio, None


def merge(src: Path, out: Path, remove: set[str]) -> dict:
    best: dict[tuple, tuple] = {}
    problems: list[str] = []
    for zp in sorted(src.glob("*.zip")):
        try:
            for row, audio, problem in read_zip(zp):
                if problem:
                    problems.append(problem)
                    continue
                if row["contributor_id"] in remove:
                    continue
                key = (row["contributor_id"], row["language"], row["prompt_id"])
                if key not in best or row["created_at"] > best[key][0]["created_at"]:
                    best[key] = (row, audio)
        except zipfile.BadZipFile:
            problems.append(f"{zp.name}: not a valid zip")

    if out.exists():
        shutil.rmtree(out)
    (out / "audio").mkdir(parents=True)
    rows = []
    for row, audio in best.values():
        if audio is not None:
            name = Path(row["audio_file"]).name
            (out / "audio" / name).write_bytes(audio)
            row["audio_file"] = "audio/" + name
        rows.append({c: row.get(c, "") for c in COLUMNS})
    rows.sort(key=lambda r: (r["language"], r["prompt_id"], r["contributor_id"]))
    with (out / "metadata.csv").open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNS)
        w.writeheader()
        w.writerows(rows)
    stats = {
        "rows": len(rows),
        "with_audio": sum(1 for r in rows if r["audio_file"]),
        "contributors": len({r["contributor_id"] for r in rows}),
        "by_language": dict(Counter(r["language"] for r in rows)),
        "problems": problems,
    }
    (out / "stats.json").write_text(json.dumps(stats, indent=2, ensure_ascii=False), encoding="utf-8")
    return stats


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder", type=Path, help="folder containing contribution .zip files")
    ap.add_argument("-o", "--out", type=Path, default=Path("dataset"))
    ap.add_argument("--remove", action="append", default=[], metavar="CONTRIBUTOR_ID", help="exclude a contributor (repeatable)")
    a = ap.parse_args(argv)
    if not a.folder.is_dir():
        print(f"{a.folder} is not a folder", file=sys.stderr)
        return 2
    s = merge(a.folder, a.out, set(a.remove))
    print(f"{s['rows']} phrases ({s['with_audio']} with audio) from {s['contributors']} contributors -> {a.out}")
    for p in s["problems"]:
        print("  skipped:", p)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
