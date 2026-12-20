"""Check the exact public payload against the archived TF build and both TEI files."""

import hashlib
import json
import sys
import tempfile
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

import regex

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from export import OUT, export


def plain(el):
    tag = el.tag.rsplit("}", 1)[-1]
    if tag in {"note", "head", "pb", "lb", "milestone"}:
        return ""
    content = (el.text or "") + "".join(plain(c) + (c.tail or "") for c in el)
    return content + (" " if tag in {"p", "l", "ab"} else "")


def verify():
    data = json.loads(
        OUT.read_text(encoding="utf-8").removeprefix("window.OPIF=").removesuffix(";\n")
    )
    with tempfile.TemporaryDirectory() as tmp:
        with ZipFile(OUT.with_name("opif-corpus.zip")) as z:
            assert z.testzip() is None
            z.extractall(tmp)
        folder = Path(tmp) / "opif"
        for line in (folder / "SHA256SUMS").read_text().splitlines():
            sha, name = line.split("  ", 1)
            assert hashlib.sha256((folder / name).read_bytes()).hexdigest() == sha
        assert export(folder) == data, "TF export differs from the shipped file"
        sources = json.loads((folder / "sources.json").read_text(encoding="utf8"))
        ((path, meta),) = sources["files"].items()
        for key, name, sha in [
            ("gr", path, meta["sha256"]),
            ("en", meta["english"], meta["en_sha256"]),
        ]:
            xml = (folder / "xml" / Path(name).name).read_bytes()
            assert hashlib.sha256(xml).hexdigest() == sha
            tei = ET.fromstring(xml).find(".//{*}body/{*}div")
            pairs = tei.findall('.//{*}div[@subtype="section"]')
            for section, node in zip(data["sections"], pairs, strict=True):
                assert section[key] == tei.get("n") + ":" + node.get("n")
                text = (
                    section["english"]
                    if key == "en"
                    else "".join(t["form"] + t["after"] for t in section["tokens"])
                )
                assert text == unicodedata.normalize(
                    "NFC", " ".join(plain(node).split())
                ), section[key]
        tokens = [t for s in data["sections"] for t in s["tokens"]]
        stats = json.loads((folder / "report.json").read_text())["stats"]
        assert len(tokens) == stats["slots"]
        assert sum(t["head"] == 0 for t in tokens) == stats["sentences"]
        assert (
            sum(
                bool(t["gloss"])
                for t in tokens
                if regex.search(r"\p{Greek}", t["form"])
            )
            == stats["glossed"]
        )
        if (folder / "enrichment.json").exists():
            enrichment = json.loads((folder / "enrichment.json").read_text())
            assert (
                sum(bool(data["analyses"].get(t["form"])) for t in tokens)
                == enrichment["tokens_with_candidates"]
            )
        print(
            "Verified both TEI sources, all TF sections, heads, archive hashes and browser data.",
            stats,
        )


if __name__ == "__main__":
    verify()
