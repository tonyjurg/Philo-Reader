[![Project Status: WIP – Initial development is in progress, but there has not yet been a stable, usable release suitable for the public.](https://www.repostatus.org/badges/latest/wip.svg)](https://www.repostatus.org/#wip) 

# Philo of Alexandria · Bilingual reading desk

Read *De opificio mundi* in Greek and English, section by section. Inspect a Greek word, compare possible analyses, follow a predicted dependency and copy the edition-specific citation. This release covers one treatise.

**Try it locally.** Extract the repository ZIP and open [docs/index.html](docs/index.html) in a browser. Keep the docs folder together. The reader includes its fonts and data. No installation, build, account or API key is needed. Alternatively, serve the folder with `python -m http.server 8000 --directory docs` and open [localhost](http://localhost:8000/).

**Publish on GitHub Pages.** Commit the contents of this folder at the repository root, including the docs directory and hidden files. In **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/docs**, and save. Use your actual default branch if different. See [GitHub's instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). The workflow in this repository runs checks only. It does not publish the site.

## First reading

In §1, open **Possible analyses** under **νομισθέντα**. Compare the passive participle in **τὰ νομισθέντα** with Yonge’s “what they considered”. Stanza predicts accusative neuter plural here. Morpheus also returns a masculine singular reading for the isolated form. The article gives you a grammatical reason to examine those possibilities. The English pane highlights the complete section.

- Select a section by number or use the arrow keys. The address fragment `#opif-31` opens §31. Copy link uses the current hosted address. Local files offer just the fragment to avoid sharing a device path.
- Hover over a Greek word or focus it with Tab to preview its lemma, dictionary gloss, morphological analysis and dependency. The gloss comes from Perseus and Logeion. Stanza supplies the automatic parse and contextual lemma. A preview leaves your selected word and the English text unchanged. Esc dismisses the preview.
- Click or tap a Greek word to inspect it. Open **Sentence parse** to go straight to **Stanza output**, or **Possible analyses** to see Morpheus and Morphkit readings above it. Esc closes the inspector when the preview is hidden.
- Under **Stanza output**, expand any sentence in the section. **Tree** nests dependents under their heads. **Word order** lists the same tokens in sequence. Numbers are sentence-local positions, and arrows lead from a dependent to its head. The root has no governor. Select a blue Greek form to inspect it. The selected word is highlighted in both views.
- Sentence splitting and dependency parsing are automatic. The reader retains punctuation and unusual segments so they can be checked against the corpus. For example, §129 has a second segment consisting of `5).` alone. No English words or sentences are linked to these parses.
- Use either edition label for both CTS URNs, links to the source TEI and a copyable citation. Sources & data also offers the complete research download.
- Bookmarks and reading settings use browser storage when available. They stay on that device and browser. The layout stacks the texts on smaller screens.

## What the evidence supports

| Layer | Contents | Limits |
| --- | --- | --- |
| Greek | Leopold Cohn, ed., vol. 1, Berlin, 1896 | Normalized First1KGreek text. See XML for editorial markup. |
| English | Charles Duke Yonge, trans., vol. 1, London, 1854 | Corrected digital text. The English TEI header describes numbering based on the Scholer edition. |
| Parallel display | 172 shared section numbers | No sentence or word links. Boundary notes at §§105–106 and 171–172 are examples. Other differences may remain. |
| Stanza | 289 automatically segmented sentences, 15,079 slots including punctuation, 13,309 Greek tokens | One prediction per slot. The displayed tense uses Greek XPOS where available. Other features use UD. An attachment can be implausible or even point to punctuation. |
| Morpheus via Morphkit | 4,641 distinct Greek forms queried, 13,272 tokens with one or more candidates | Form-level possibilities. Rows can group genders or cases. Coverage says nothing about accuracy. |
| Dictionary | 12,043 Greek tokens with a gloss from Perseus and Logeion | Exact normalized lemma lookup. A gloss can be wrong in context. Missing entries remain empty. |

The browser displays only Greek-script slots as inspectable words. Raw TF predictions for other slots, including stray glosses on punctuation, are preserved for audit. The original XML, TSV, CoNLL-U, TF features, checksums and a small query example are in [opif-corpus.zip](docs/data/opif-corpus.zip). Extract it and read the enclosed README for Python usage.

## Regenerate and verify the release

The following commands run from the repository root with Python 3.12. The reader itself does not run Python.

```sh
python -m pip install -r requirements.txt
python -m zipfile -e docs/data/opif-corpus.zip work
python work/opif/check.py work/opif
python work/opif/explore.py work/opif λόγος
python scripts/export.py work/opif
python tests/check_release.py
```

The exporter also accepts a parsed philo2tf build directory containing tf/, report.json and alignment.tsv. For example, run `python scripts/export.py ../philo2tf/build-pilot --out work/preview.js`. It selects tlg001, requires the pinned editions and validates all 172 pairs, surface text, sentence roots, governor targets and cycles. Optional gloss and mkAnalyses features are supported. The shipped data uses the local enrichment described below.

**Rebuild the download and browser file together** with `python scripts/package_data.py work/opif`. Use a self-contained one-work directory laid out like the bundled archive. Review its provenance, code, metadata and report for publication first. When swapping in another build, update enrichment.json or remove it if no longer applicable. The packaging script includes the public XML files, TF features and specific supplemental files. Run the release check afterwards. It reopens the ZIP, checks hashes and compares the entire exported object with the archived TF data and both normalized TEI texts.

**Optional enrichment.** The original philo2tf demo includes Stanza and glosses. The added mkAnalyses feature was built locally from [this Morpheus revision](https://github.com/perseids-tools/morpheus/tree/ab6898ffed335fc6169fa02c9940657a9b5a78e0). Compile its cruncher following that project's Linux instructions. Start with a fresh parsed build without mkAnalyses.tf.

```sh
python -m pip install morphkit==1.0.0 beta-code==1.1.1
python scripts/morpheus.py ../philo2tf/build-pilot ../morpheus
```

The script calls the local cruncher with the bundled Greek stem library, processes its detailed output with Morphkit, caches by surface form and writes a new TF feature. It preserves accents, changes the curly apostrophe to ASCII and retries lowercase only after a failed lookup. The archive's original report.json records the earlier Stanza run. See enrichment.json for the separate analysis pass.

**Browser checks** use Playwright. Set the CHROMIUM environment variable to a local Chromium executable to use that instead of the Playwright download.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

## Repository map

- docs/index.html, style.css and reader.js implement the static interface. Relative URLs work under a project subdirectory.
- docs/data/opif.js assigns one JSON-compatible object to window.OPIF. A classic script permits local use without a fetch request. Each section carries both edition URNs, an English string and Greek slots. The browser head references a TF slot, with zero for a root. The form index stores deduplicated candidate rows. The complete raw records remain in TF.
- scripts/ holds the exporter, corpus packager and optional morphology step. tests/ contains the source and browser checks.
- [SOURCES.md](SOURCES.md) records attribution and reuse information.

There is no full-corpus search, chat service or automatic translation matching in this release.
