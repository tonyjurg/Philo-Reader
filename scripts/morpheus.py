"""Optional enrichment of a single philo2tf parsed build, using a local cruncher."""

import json
import os
import subprocess
import sys
from functools import cache
from pathlib import Path

import beta_code
import morphkit
import regex
from tf.fabric import Fabric


@cache
def lookup(form, home):
    # Preserve accents. Try lower case only after a failed capitalized lookup.
    for variant in dict.fromkeys((form, form.lower())):
        code = beta_code.greek_to_beta_code(variant.replace("’", "'"))
        if not regex.fullmatch(r"[a-zA-Z/\\=*+|()']{1,60}", code):
            continue
        result = subprocess.run(
            [str(home / "bin/cruncher"), "-d"],
            cwd=home,
            input=code + "\n",
            text=True,
            capture_output=True,
            check=True,
            env=dict(os.environ, MORPHLIB=str(home / "stemlib")),
            timeout=10,
        )
        analyses = []
        for block in morphkit.split_into_raw_blocks(result.stdout):
            _, parses = morphkit.parse_word_block(block)
            for item in parses:
                item["pos"] = morphkit.analyse_pos(item)
                item["morph"] = morphkit.analyse_morph_tag(item)
                analyses.append(item)
        if analyses:
            return analyses
    return []


def enrich(build, home):
    folder = build / "tf"
    out = folder / "mkAnalyses.tf"
    if out.exists():
        raise FileExistsError("Use a fresh build without mkAnalyses.tf")
    F = Fabric(locations=str(folder), silent="deep").load("form", silent="deep").F
    lines = [
        "@node",
        "@source=Morpheus cruncher -d / Morphkit 1.0.0",
        "@valueType=str",
        "",
    ]
    hits = 0
    for slot in range(1, F.otype.maxSlot + 1):
        form = F.form.v(slot)
        if regex.search(r"\p{Greek}", form):
            choices = lookup(form, home)
            hits += bool(choices)
            raw = json.dumps(choices, ensure_ascii=False, sort_keys=True)
            lines.append(str(slot) + "\t" + raw.replace("\\", "\\\\"))
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(hits, "slots with analyses", lookup.cache_info())


if __name__ == "__main__":
    enrich(*(Path(arg).resolve() for arg in sys.argv[1:]))
