# Editions, processing and reuse

## Texts

Philo Judaeus, *De opificio mundi*, in Leopold Cohn, ed., *Philonis Alexandri Opera quae supersunt*, vol. 1 (Berlin, Reimer, 1896). [Greek TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/7e515cb79f2a3cab7ee9789c27ba7bd08ebb7888/data/tlg0018/tlg001/tlg0018.tlg001.1st1K-grc1.xml).

Philo Judaeus, *On the Creation of the World*, translated by Charles Duke Yonge, *The Works of Philo Judaeus, the Contemporary of Josephus*, vol. 1 (London, Henry G. Bohn, 1854). [English TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/7e515cb79f2a3cab7ee9789c27ba7bd08ebb7888/data/tlg0018/tlg001/tlg0018.tlg001.1st1K-eng1.xml).

Digital editions from the University of Leipzig and Open Greek and Latin First1KGreek. Credit Gregory Crane, Digital Divide Data, Jouve and the contributors listed in the archived headers. The TEI files and the adapted texts are [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The philo2tf build normalized whitespace and Unicode, omitted notes and headings from the reading text, segmented the Greek and joined by section number. This repository adds surface analyses, a browser export, presentation and boundary notes. The original XML files remain unmodified.

Section number agreement was checked for all pairs. The discussion of seven as three plus four begins in Greek §105 and runs into English §106. The analogy with parents caring for their children ends Greek §171 and opens English §172. The interface preserves these boundaries. No exhaustive semantic review is implied.

## Annotations

- The parsed philo2tf build uses [Stanford Stanza](https://stanfordnlp.github.io/stanza/) with [UD Ancient Greek Perseus](https://universaldependencies.org/treebanks/grc_perseus/). Consult the original project for its training data and model terms.
- [Perseids Morpheus](https://github.com/perseids-tools/morpheus/tree/ab6898ffed335fc6169fa02c9940657a9b5a78e0) and [Tony Jurg’s Morphkit](https://github.com/tonyjurg/morphkit) supply isolated-form candidates. No parser weights, lexicon binaries or engine executables are distributed.
- Short definitions credited to Perseus and Logeion, from [Helma Dik's shortdefs](https://github.com/helmadik/shortdefs/tree/53d50e3f304cf78dc1d5ef890e4fa50d58d3d747). Only the glosses attached to the supplied TF data are included. The source requests attribution. No additional dictionary licence is asserted here.

## Presentation

The header is a decorative SVG harbour scene, with no claim to archaeological accuracy. [Gentium Plus](https://github.com/google/fonts/tree/main/ofl/gentiumplus), [Source Sans 3](https://github.com/google/fonts/tree/main/ofl/sourcesans3) and [Source Serif 4](https://github.com/google/fonts/tree/main/ofl/sourceserif4) are served locally. The font licence files are included in docs/assets under the SIL Open Font License 1.1.

The content and font licences apply to their respective materials. No repository-wide software licence has been selected.
