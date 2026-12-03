<h1 align="center">AniCraft Corpus</h1>

<p align="center">
  <b>Animate documents for <a href="https://github.com/storytold/anicraft">AniCraft</a>'s import tests.</b>
</p>

<p align="center">
  Made in Adobe Animate by our own script, each with a record of what the script built.
  Pinned by commit and verified with sha256.
</p>

<p align="center">
  <img alt="License: MIT OR Apache-2.0" src="https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue">
</p>

**Contents:** [What this is](#what-this-is) · [Layout](#layout) · [Making the files](#making-the-files) ·
[How AniCraft uses them](#how-anicraft-uses-them) · [Adding a case](#adding-a-case) ·
[Provenance](#provenance) · [License](#license)

## What this is

AniCraft opens Animate documents (`.fla` and `.xfl`). Its own corpus (`crates/xfl/tests/corpus/`
in AniCraft) is written by hand from public descriptions of the format, and some parts of the
format have no public description precise enough to write by hand: motion tweens with their
property keys and eases are the first ([AniCraft #659](https://github.com/storytold/anicraft/issues/659)).

This repository holds documents that Animate itself saved, made from scratch by a committed
script, so AniCraft's importer can be checked against real files. The files live here, outside
AniCraft, so AniCraft's history stays small; AniCraft fetches them at a pinned commit and checks
every file against `SHA256SUMS`, so test results can't change without a reviewed pin bump.

## Layout

```text
animate/
  PROVENANCE.json           the Animate version and date of the last generation, cases made
  <case>/
    <case>.fla              the document, as Animate saved it
    <case>.expect.json      what the script built (its own inputs): stage, layers, symbols,
                            tween kinds, the values set at each key, eases; and the values
                            Animate reports back for each key, and the tween type it made
    frames/NNNN.png         Animate's export of the frames the case lists
tools/animate-jsfl/
  generate.jsfl             the generator: every case is a row of its CASES table
  README.md                 how to run it
SHA256SUMS                  every file under animate/, with its sha256
```

Cases are small: a 320 × 180 stage, a few layers, two seconds at most, no text, images or sound.

## Making the files

A person on the team runs `tools/animate-jsfl/generate.jsfl` in Adobe Animate with their own
licence ([its README](tools/animate-jsfl/README.md)), checks `animate/PROVENANCE.json` for
failed cases, regenerates the manifest and commits everything in one change:

```sh
find animate -type f | LC_ALL=C sort | xargs sha256sum > SHA256SUMS
```

**Agents never run the generator or operate Animate** (the Craft clean-room standard, §2 and
§4.3): they may write and review it, and AniCraft's code is written from the files and the
`expect.json` records, never from watching the app.

## How AniCraft uses them

AniCraft's tests import each `<case>.fla` and check the model against `<case>.expect.json`:
the layers, symbols and tween kinds it names, and the values at each key it set. They check
what the script built, which is our own input.

The `frames/` pictures are Animate's rendering. They are there for people to compare by eye.
Until craft-contrib decides how measurements from a proprietary app's output may be used (the
clean-room standard, §2.3), AniCraft's tests do not compare pixels with them or fit anything to
them.

## Adding a case

1. Add a row to `CASES` in `tools/animate-jsfl/generate.jsfl`: only shapes the script draws,
   no imported media, no text (or fonts by name only, never embedded).
2. A person on the team runs the generator for it (with `ONLY` set) and commits the output with
   the new `SHA256SUMS`.
3. Never rewrite `main`'s history: AniCraft pins old commits.

## Provenance

Everything here is original work by the AniCraft contributors. The documents are generated
from scratch by the script in `tools/`, with Adobe Animate used only as the authoring tool. Its
output is kept as saved; none of Animate's code, templates, presets, sample files or other
assets are included. `animate/PROVENANCE.json` records the Animate version that made the files.

## License

MIT OR Apache-2.0, at your option ([LICENSE-MIT](LICENSE-MIT), [LICENSE-APACHE](LICENSE-APACHE),
[NOTICE](NOTICE)).

Adobe and Adobe Animate are trademarks or registered trademarks of Adobe Inc. This project is
independent and is not affiliated with, sponsored by or endorsed by Adobe Inc.
