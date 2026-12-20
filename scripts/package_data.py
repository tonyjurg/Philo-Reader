"""Pack only the public Opif. files and rebuild the browser export together."""

import argparse
import hashlib
import json
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from export import OUT, export, require


def package(build):
    data = export(build)
    require(len(list((build / "xml").glob("*.xml"))) == 2, "Include both source files")
    report = json.loads((build / "report.json").read_text(encoding="utf-8"))
    require(
        report["stats"]["works"] == 1, "Use a one-work directory for the public archive"
    )
    files = [
        build / name
        for name in (
            "README.md",
            "report.json",
            "sources.json",
            "check.py",
            "explore.py",
            "alignment.tsv",
            "philo.conllu",
        )
    ]
    if (build / "enrichment.json").exists():
        files.append(build / "enrichment.json")
    for folder, pattern in [("tf", "*.tf"), ("xml", "*.xml"), ("headers", "*.xml")]:
        files.extend(p for p in (build / folder).glob(pattern) if p.is_file())
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "opif-corpus.zip"
        manifest = []
        with ZipFile(path, "w") as archive:
            for file in sorted(files):
                name = file.relative_to(build).as_posix()
                raw = file.read_bytes()
                manifest.append(hashlib.sha256(raw).hexdigest() + "  " + name)
                archive.writestr(
                    ZipInfo("opif/" + name), raw, compress_type=ZIP_DEFLATED
                )
            archive.writestr(ZipInfo("opif/SHA256SUMS"), "\n".join(manifest) + "\n")
        OUT.parent.mkdir(exist_ok=True, parents=True)
        OUT.with_name(path.name).write_bytes(path.read_bytes())
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        OUT.write_bytes(("window.OPIF=" + payload + ";\n").encode())
    print("Packed", len(files), "files with", len(data["sections"]), "sections")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("build", type=Path)
    package(cli.parse_args().build)
