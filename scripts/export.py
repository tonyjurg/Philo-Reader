"""Export philo2tf's parsed tlg001 to one offline-capable classic script."""

import argparse
import csv
import json
from pathlib import Path

from tf.fabric import Fabric

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/data/opif.js"
EDITION = "urn:cts:greekLit:tlg0018.tlg001.1st1K-"
COMMIT = "7e515cb79f2a3cab7ee9789c27ba7bd08ebb7888"
FIELDS = [
    "lem_full_uc",
    "lem_base_uc",
    "pos",
    "tense",
    "voice",
    "mood",
    "person",
    "number",
    "gender",
    "case",
    "degree",
    "dialects",
    "morph",
]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def candidates(raw):
    result = []
    for item in json.loads(raw or "[]"):
        entry = {k: item[k] for k in FIELDS if item.get(k)}
        if entry and entry not in result:
            result.append(entry)
    return result


def export(build):
    folder = (build / "tf").resolve()
    report = json.loads((build / "report.json").read_text(encoding="utf-8"))
    require(
        report["commit"] == COMMIT,
        "Review edition metadata before changing the pinned source.",
    )
    require(not report["options"]["base"], "Use a parsed philo2tf build.")
    features = {p.stem for p in folder.glob("*.tf") if p.is_file()} - {
        "otext",
        "otype",
        "oslots",
    }
    api = Fabric(locations=str(folder), silent="deep").load(
        " ".join(sorted(features)), silent="deep"
    )
    F, E, L, T = api.F, api.E, api.L, api.T
    get = lambda key, node: getattr(F, key).v(node) if key in features else None
    (work,) = F.work.s("tlg001")
    require(F.edition.v(work) == EDITION + "grc1", "Unexpected Greek edition")
    with (build / "alignment.tsv").open(encoding="utf8") as f:
        rows = [
            r
            for r in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE)
            if r["work"] == "tlg001"
        ]
    result = {"commit": COMMIT, "sections": [], "analyses": {}}
    for sec, row in zip(L.d(work, otype="section"), rows, strict=True):
        ref = F.ref.v(sec)
        require(
            ref == row["ref"] == str(len(result["sections"]) + 1),
            "Out of order reference",
        )
        require(F.alignment.v(sec) == row["status"] == "same_ref", ref)
        require(F.urn.v(sec) == EDITION + "grc1:" + ref, ref)
        require(F.enUrn.v(sec) == EDITION + "eng1:" + ref, ref)
        require(F.english.v(sec) == row["English"] and row["English"], ref)
        tokens = []
        for sentence in L.d(sec, otype="sentence"):
            words = L.d(sentence, otype="word")
            heads = [F.head.v(w) for w in words]
            require(heads.count(0) == 1, f"Root count in {ref}")
            for i, w in enumerate(words, 1):
                h = heads[i - 1]
                seen = {i}
                while h:
                    require(
                        1 <= h <= len(words) and h not in seen, f"Invalid tree in {ref}"
                    )
                    seen.add(h)
                    h = heads[h - 1]
                h = heads[i - 1]
                gov = words[h - 1] if h else 0
                require(E.governor.f(w) == ((gov,) if gov else ()), f"Invalid edge {w}")
                require(
                    i == F.position.v(w) and (h == 0) == (F.deprel.v(w) == "root"), w
                )
                form = F.form.v(w)
                tokens.append(
                    {
                        "id": w,
                        "form": form,
                        "after": F.after.v(w) or "",
                        "lemma": F.lemma.v(w),
                        "pos": F.upos.v(w),
                        "tag": F.xpos.v(w),
                        "feats": get("feats", w),
                        "rel": F.deprel.v(w),
                        "head": gov,
                        "sent": F.sentNo.v(sentence),
                        "posn": i,
                        "gloss": get("gloss", w),
                    }
                )
                raw = get("mkAnalyses", w)
                if raw and form not in result["analyses"]:
                    result["analyses"][form] = candidates(raw)
        text = "".join(t["form"] + t["after"] for t in tokens)
        require(text == T.text(sec) == row["Greek"], f"Greek text mismatch in {ref}")
        result["sections"].append(
            {
                "ref": ref,
                "gr": F.urn.v(sec),
                "en": F.enUrn.v(sec),
                "english": row["English"],
                "tokens": tokens,
            }
        )
    require(len(result["sections"]) == 172, "Incomplete treatise")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("build", type=Path)
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()
    data = export(args.build)
    encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(("window.OPIF=" + encoded + ";\n").encode())
    print(len(data["sections"]), "sections exported to", args.out)


if __name__ == "__main__":
    main()
