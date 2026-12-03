# Via Latina

Latin trainer for a second-year student (see `SPEC.md`). Open `app/index.html` by double-clicking it, or serve
`app/` from any static host. No network, no build step in the browser.

## Layout

- `app/` – the app: `index.html`, `css/app.css`, `js/` (modules), `js/data/` (lexicon, names,
  rules, werkboek seeds, sentence bank, texts, curriculum).
- `tools/` – Node and Playwright tools (not needed to run the app).
- `qa/` – screenshots of every screen at 390×844 and 1280×800 (`qa/slice2-4/` hold earlier checks).

## Tools

| Command | What it does |
|---|---|
| `node tools/build-lexicon.js` | Rebuilds `app/js/data/lexicon.js` from `../Woordenschat_Latijn_Overzicht.md` plus the extras in the script |
| `node tools/build-seeds.js` | Rebuilds `app/js/data/seeds.js` from `../Studieplan/werkboek.html` |
| `node tools/morph.test.js` | Engine check: cards 1-3, keys of A, B, D, E1, E2, F2, school splits |
| `node tools/validate.js` | Validator (SPEC §6) plus the content targets of slice 5; `--no-targets` skips them |
| `node tools/report.js` | Sentence and item counts per rule and per Caput |
| `uv run --with playwright python tools/qa_ontleding.py` | Three modes at both sizes, with deliberate mistakes |
| `uv run --with playwright python tools/qa_bank.py [stap\|snel\|meester]` | Plays every sentence of the bank |
| `uv run --with playwright python tools/qa_types.py [runs]` | T2-T22: wrong answers name a rule or a card line |
| `uv run --with playwright python tools/qa_flow.py` | Fresh profile, lesson, reopen, export and import |
| `uv run --with playwright python tools/qa_screens.py` | All screens, both sizes, Proefexamen, boss, no errors, no network |

Run `node tools/validate.js` after every change to the lexicon or the sentence bank.

## Sentence notation

Sentences are written in a compact notation (see the header of `app/js/bank.js`) and expanded
at load time into the sentence objects of SPEC §6. The app and the validator use the same code.
