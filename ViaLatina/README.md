# Via Latina

Latin trainer for a second-year student (see `SPEC.md`). Open `app/index.html` by double-clicking it, or serve
`app/` from any static host. No network, no build step in the browser.

## Layout

- `app/` – the app: `index.html`, `css/app.css`, `js/` (modules), `js/data/` (lexicon, names,
  rules, werkboek seeds, sentence bank, texts, curriculum, `sounds/`).
- `tools/` – Node and Playwright tools (not needed to run the app).
- `qa/` – screenshots of every screen at 390×844 and 1280×800 (`qa/slice2-4/` hold earlier checks).

## Tools

| Command | What it does |
|---|---|
| `node tools/build-lexicon.js` | Rebuilds `app/js/data/lexicon.js` from `../Woordenschat_Latijn_Overzicht.md` plus the extras in the script |
| `node tools/build-seeds.js` | Rebuilds `app/js/data/seeds.js` from `../Studieplan/werkboek.html` |
| `node tools/morph.test.js` | Engine check: cards 1-3, keys of A, B, D, E1, E2, F2, school splits |
| `node tools/validate.js` | Validator (SPEC §6) plus the content targets of slice 5 and the make-up of the Proefexamen (4 + 2 + 10 + 4 questions); `--no-targets` skips them |
| `node tools/report.js` | Sentence and item counts per rule and per Caput |
| `uv run --with playwright python tools/qa_ontleding.py` | Three modes at both sizes, with deliberate mistakes |
| `uv run --with playwright python tools/qa_bank.py [stap\|snel\|meester]` | Plays every sentence of the bank |
| `uv run --with playwright python tools/qa_types.py [runs]` | T2-T22: wrong answers name a rule or a card line |
| `uv run --with playwright python tools/qa_pass.py [runs]` | "Weet ik niet": in every type and every ontleding step it gives the answer, the reason and a tip, waits for "Verder", counts as a mistake, and fits a 360 px phone |
| `uv run --with playwright python tools/qa_flow.py` | Fresh profile, lesson, reopen, export and import |
| `uv run --with playwright python tools/qa_screens.py` | All screens, both sizes, Proefexamen, boss, no errors, no network |
| `node tools/build-sounds.js /path/to/button-sounds` | Rebuilds `app/js/data/sounds/` from a clone of button-sounds (see Geluid) |
| `uv run --with playwright python tools/qa_sound.py` | Click sounds on `file://`: lazy loading, one click per role, silent with Geluid off |
| `uv run --with playwright python tools/qa_sync.py` | 💾 menu: save a file, load a newer one; an older file warns before it replaces progress |
| `uv run --with playwright python tools/qa_nav.py` | Home, Studeren / Oefenen and the top bar; old progress and old addresses keep working |
| `uv run --with playwright python tools/qa_studie.py` | Studeren: word sections, samenvatting chapters, ✓ / ? marks, Mijn vragen, back-up |
| `uv run --with playwright python tools/qa_ouders.py` | Voor ouders in 9 languages (nl, fr, en, es, ar, tr, pl, ro, uk; Arabic right-to-left) |
| `uv run --with playwright python tools/qa_umami.py` | Anonymous statistics: one page view per screen on the live address only, no name; opt-out; nothing on file:// |
| `uv run --with playwright python tools/build-studie.py` | Rebuilds `js/data/studie.js` from `Studieplan/samenvatting.html` |
| `python3 tools/fetch-cultuur-images.py` | Downloads the Cultuur artworks (Wikimedia Commons, public domain only) into `app/img/cultuur/` and writes their credits to `js/data/cultuur-img.js` |
| `uv run --with playwright python tools/build-icons.py` | Favicon and home-screen icons with Lupa (`app/img/lupa-icon.svg`, `icon-32/180/192/512.png`) |
| `uv run --with playwright python tools/build-og.py` | 1200×630 Open Graph preview card (`app/img/og-image.png`) with Lupa and the 9-language parent banner |
| `uv run --with playwright python tools/qa_a11y.py` | Radix UI colour & WCAG 2.1 AA contrast check across all 4 skins (`looseleaf`, `classic`, `marmer`, `nacht`) and the 3 standalone pages |
| `uv run --with playwright python tools/qa_overhoor.py` | Overhoor: tab fits on a 360 px phone, wrong cards return in the session, right cards come back later, back-up carries the memory |
| `node tools/flash.test.js` | Flashcard memory: 1, 3, 5, 14, 30, 60, 120 days; a wrong answer starts again |
| `uv run --with playwright python tools/qa_refs.py` | Hint references: every generated hint line opens its passage with a highlight; panel behaviour and routes |

Run `node tools/validate.js` after every change to the lexicon or the sentence bank.

## Sentence notation

Sentences are written in a compact notation (see the header of `app/js/bank.js`) and expanded
at load time into the sentence objects of SPEC §6. The app and the validator use the same code.

## Geluid

Two kinds of sound, through one WebAudio context in `app/js/sound.js`, both muted by the setting
"Geluid" in Instellingen:

- **Tones** for answers (`good`, `bad`, `combo`, `win`, `level`): synthesised, `VL.sound.play(name)`.
- **Clicks** for buttons: recordings from [button-sounds](https://github.com/joshwcomeau/button-sounds)
  by Josh Comeau, MIT licence (`app/js/data/sounds/LICENSE-button-sounds.txt`). Each sound is an MP3
  sprite with 4 to 8 pairs of samples ("down" at k×1000 ms for 190 ms, "up" at k×1000+200 ms for
  790 ms). A press plays the down sample of a random pair, its release the up sample of the same
  pair, with ±4% pitch, so repeated clicks never sound identical. Keyboard clicks play down and up
  90 ms apart.

The sprites are base64 script files in `app/js/data/sounds/<name>.js` (`fetch` fails on
`file://`). They load only after the first tap and are decoded then; a press before that is
silent. One delegated `pointerdown` listener on `document` picks the role of the pressed element
(the first matching role wins; disabled elements and `[data-nosound]` stay silent).

| Role | Elements | Sound | Volume |
|---|---|---|---|
| primary | `.btn` that is not `.ghost`, `.lessonbtn` (including Controleer / Verder) | `hi75-space` | 0.40 |
| option | `.opt`, `.seg button`, `.btn.ghost`, `.chip`, `.flag` | `uhk-soft` | 0.35 |
| tile | `.tile`, `.cut`, Latin words in the ontleding and in text passages, sort buckets | `sd-clicky` | 0.30 |
| nav | `.tabbar a`, map nodes, `.iconbtn`, rule links in the Arena | `mx-master-3` | 0.30 |
| toggle | checkboxes (on / off) | `tonal-on` / `tonal-off` | 0.35 |
| saved | event: back-up saved, back-up imported | `lock-closed` | 0.45 |

The table lives in `ROLES` at the top of `sound.js`. The debug screen (`#/debug`, "Geluid testen")
plays each role.

**Swap a sound:** change its name in `ROLES` (`sound.js`) and in `SOUNDS` (`tools/build-sounds.js`),
then rebuild. **Rebuild:** clone button-sounds outside this repository and run
`node tools/build-sounds.js /path/to/button-sounds`. The script reads the number of pairs from
`package/src/core/sprite-data.ts`, copies the licence, and stops when the seven files pass
1.3 MB.

## Verwijzingen in hints

A hint names its source in fixed wording: `Kaart 1: … → 2e klasse; -is = …`, `Kaart 1, stap 2: genitief = …`,
`Kaart 2: imperfectum …`, `Kaart 3 …`, `Woordenlijst #49` or `Woordenlijst kader 3.3`, `Tekst '…', r. 5`,
`Cultuur (…)`, `Onthoud`, and the rule chip. `app/js/refs.js` recognises these with one table of
patterns (`PATTERNS`) and derives the target from the words of the hint: the card, step, ending and
klasse, case, tense, pronoun form, lexicon number, text and line. The helpers that build the lines
(`teach.js`, `lexLine`) stay plain strings; `VL.ui.feedback` renders the line through `VL.refs.render`.

Each reference becomes a button (`.refbtn`, `aria-expanded`) that opens one panel under the hint
(a labelled region, at most 45% of the screen, scrolled clear of the Controleer / Verder bar; Escape,
a second tap or the next question closes it). The panel shows an excerpt with the target highlighted
(`.hl`, `.hl-strong`: background and border), and ends with a link to the Kaarten screen at the same
place: `#/kaarten/k1/hl/<token>`, `#/kaarten/woorden/49`, `#/kaarten/regels/R5`,
`#/kaarten/teksten/t4/hl/23.24`, `#/kaarten/cultuur/hl/<topic>~<n>`, `#/kaarten/paren/hl/<n>`. The
cards are parsed from `VL.seeds.cards` and their tables marked (`data-part`) by `VL.refs.cardDom`, so
the excerpt and the whole card share one highlight function. On the second miss on the same question
the most specific reference opens by itself. Opening a panel changes no score.

**Add a reference:** add a pattern to `PATTERNS`, resolve it in `resolve()`, and give the new kind a
panel (`setPanel`), a title and a route. `tools/qa_refs.py` builds every kind of hint line the app
produces and fails when one has no reference or its panel has no highlight.
