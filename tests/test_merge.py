import csv
import io
import json
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import merge  # noqa: E402

COLS = merge.COLUMNS


def make_zip(path, rows, audio=None):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLS)
    w.writeheader()
    for r in rows:
        w.writerow({c: r.get(c, "") for c in COLS})
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("metadata.csv", "﻿" + buf.getvalue())
        for name, data in (audio or {}).items():
            z.writestr(name, data)


def row(cid, pid="gre01", **kw):
    base = dict(id=f"Kikuyu__{pid}", contributor_id=cid, language="Kikuyu", prompt_id=pid, english="Hello", translation="Wĩ mwega?",
                license="CC0-1.0", created_at="2026-12-14T10:00:00Z")
    base.update(kw)
    return base


def test_merge_keeps_newest_validates_and_removes(tmp_path):
    src = tmp_path / "in"; src.mkdir()
    make_zip(src / "a.zip", [row("A", translation="old", created_at="2026-12-01T00:00:00Z"), row("A", pid="gre02", audio_file="audio/a.webm")], {"audio/a.webm": b"x" * 800})
    make_zip(src / "b.zip", [row("A", translation="new", created_at="2026-12-10T00:00:00Z"), row("B", pid="gre03", translation=""), row("B", pid="gre04", license="ALL-RIGHTS"),
                              row("B", pid="gre05", audio_file="audio/missing.webm"), row("C")])
    (src / "bad.zip").write_bytes(b"not a zip")
    out = tmp_path / "out"
    s = merge.merge(src, out, remove={"C"})
    assert s["rows"] == 2 and s["with_audio"] == 1 and s["contributors"] == 1
    assert len(s["problems"]) == 4  # empty row, bad licence, missing audio, bad zip
    rows = list(csv.DictReader((out / "metadata.csv").open(encoding="utf-8")))
    assert {r["translation"] for r in rows if r["prompt_id"] == "gre01"} == {"new"}
    assert (out / "audio" / "a.webm").read_bytes() == b"x" * 800
    assert json.loads((out / "stats.json").read_text(encoding="utf-8"))["by_language"] == {"Kikuyu": 2}


def test_path_traversal_in_audio_name_is_rejected(tmp_path):
    src = tmp_path / "in"; src.mkdir()
    make_zip(src / "evil.zip", [row("E", audio_file="../../evil.webm")])
    s = merge.merge(src, tmp_path / "out", set())
    assert s["rows"] == 0 and s["problems"]
