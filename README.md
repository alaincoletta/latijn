# Latijn met Lupa

A free study and practice app for **Latin in the 2nd year of secondary school in Flanders (Belgium)**, for Dutch-speaking students. It follows the *Pegasus* course: Caput 1 *Oraculum*, Caput 2 *Troia* and Caput 3 *Itinera*.

**Live:** <https://alaincoletta.github.io/latijn/>

Done with Claude Opus 5-5, Fable 5-2, audited with Gemini Carbon 4

> Nederlandstalig: een gratis app om Latijn te studeren en te oefenen voor het 2de middelbaar, met Lupa de wolvenwelp. Geen account, geen reclame; je voortgang blijft in je eigen browser.

## Why this exists

A parent built this for his daughter's Latin exam. The aim is a tool that:

- teaches **correct Latin** that matches the course and the teacher's own terms and conventions;
- explains every mistake with the rule behind it, instead of only saying "wrong";
- is **friendly**: the mascot Lupa never looks angry or sad, also after a mistake;
- is **private and free**: no account, no ads, no tracking of persons, and the progress stays in the browser;
- also works **offline**: double-click a file and it runs.

## What is inside

| Part | What it does |
|---|---|
| **Home** | Explains what the app is (in 9 languages) and asks the student's name, or loads a progress file from another device. |
| **📖 Studeren** (study) | The word list per chapter (with "hide the Dutch / hide the Latin" self-test), the grammar summary in 8 chapters, the three step-by-step cards, the 12 typical mistakes, the four texts, and the culture as illustrated stories (26 public-domain artworks). Every section has **✓ Ik ken dit** and **? Ik heb een vraag**; questions collect in **Mijn vragen**, ready to copy for the teacher. |
| **⚔️ Oefenen** (practice) | Short lessons on a map (46 nodes), sentence analysis in six steps, 23 exercise types and 202 example sentences, the **Hydra** (mistakes come back), the **Arena** with a 20-minute practice exam that follows the weights of the real exam (seen text 20%, culture 10%, word list and grammar 50%, unseen text 20%), and boss fights. Every question has a **Weet ik niet** button: it gives the answer, the reason and a tip for next time. |
| **🃏 Overhoor** | Flashcards with spaced repetition: a right answer comes back after 1, 3, 5 days, 2 weeks, 1 month and longer; a wrong one comes back in the same session. |
| **👪 Voor ouders** | Progress for parents, in Dutch, French, English, Spanish, Arabic, Turkish, Polish, Romanian and Ukrainian (highlighted with 1-tap native-language chips and direct links `#/ouders/fr`, `#/ouders/ar`, …). The translations were made with AI. |
| **💾 Progress file** | Saves the progress to a file and loads it on another device. Before an older file replaces newer progress, the app warns. |
| **Print** | `woordenschat.html` (the whole word list, sortable, with flashcards), `Studieplan/samenvatting.pdf` (12-page summary) and `Studieplan/werkboek.pdf` (exam workbook with answer key). |

## Stack

- **Plain HTML, CSS and JavaScript.** No framework, no bundler, no build step in the browser. The app is a set of `<script src>` files; data files assign to `window.VL.*`.
- **Works from `file://`** and from any static host. Sounds load as script files, because `fetch` is not available on `file://`.
- **Hosting:** GitHub Pages, served from the `main` branch.
- **Storage:** one `localStorage` key (`vialatina`), with a versioned format. Nothing is stored on a server.
- **Statistics:** [Umami Cloud](https://umami.is), cookieless and anonymous, one page view per screen, **only on the live address**. Names, answers and progress are never sent. Each device can opt out under *Voor ouders*.
- **Tooling** (not needed to run the app):
  - **Node.js** scripts that generate the data (lexicon, cards, sounds) and validate the content. They include a morphology engine test with 650+ checks.
  - **Python + Playwright** browser checks that play every screen, exercise and sentence, at phone and laptop sizes.

## Repository layout

```text
index.html                    start address: opens the app (keeps a #part)
woordenschat.html             the whole word list as one page (print, sort, flashcards)
Woordenschat_Latijn_Overzicht.md   the word list as text: source of the app's lexicon
assets/                       looseleaf-lite.css + Kevin Sans font (the paper-and-ink look)
Studieplan/                   samenvatting.html/.pdf, werkboek.html/.pdf, build_samenvatting.py
ViaLatina/
  SPEC.md                     what the app must do, and its rules (Latin correctness, Lupa, offline)
  bronnen.md                  sources: texts, test questions, culture
  app/                        the app (index.html, css/, js/, js/data/, img/)
  tools/                      build scripts and checks (see ViaLatina/README.md)
Data/                         photos of the course and tests: NOT in git, never published
```

## Run it locally

Either double-click `ViaLatina/app/index.html` (or `index.html` at the top), or serve the folder:

```bash
python3 -m http.server 8765
# open http://localhost:8765/
```

Locally the app makes **no network requests**: the statistics script loads only on the live address.

## Deploy your own copy

1. **Fork** this repository on GitHub (or push a copy to a new repository).
2. In the repository, open **Settings → Pages** and choose **Deploy from a branch**, branch `main`, folder `/ (root)`. After a minute the site is at `https://<your-user>.github.io/<repository>/`.
3. **Statistics: use your own, or remove them.**
   - **Your own Umami:** create a website at [cloud.umami.is](https://cloud.umami.is) and copy its website ID. Then:
     - change `WEBSITE` and `HOST` in `ViaLatina/app/js/analytics.js`;
     - in the Umami tag of `woordenschat.html`, `Studieplan/samenvatting.html` and `Studieplan/werkboek.html`, change `data-website-id` and `data-domains`.
   - **No statistics:** delete `ViaLatina/app/js/analytics.js`, its `<script>` line in `ViaLatina/app/index.html`, and the Umami tag in the three pages.
4. **Course content.** The word list, sentences and texts follow one class and one teacher. To adapt them, see *Change the content* below.
5. Open the site and check that the home page loads. Progress lives in each visitor's browser, so there is nothing else to set up.

## Change the content

| You changed | Then run |
|---|---|
| A word in `Woordenschat_Latijn_Overzicht.md` (and `woordenschat.html`, `const DATA`) | `node ViaLatina/tools/build-lexicon.js`, `python3 Studieplan/build_samenvatting.py`, `uv run --with playwright python ViaLatina/tools/build-studie.py`, `node ViaLatina/tools/validate.js` |
| `Studieplan/werkboek.html` | `node ViaLatina/tools/build-seeds.js` (the cards in the app come from the workbook) |
| `Studieplan/samenvatting.html` | `uv run --with playwright python ViaLatina/tools/build-studie.py` (Studeren → Grammatica shows the same chapters) |
| `samenvatting.html` or `werkboek.html` | Print it to PDF again from the browser |
| The culture artworks | `python3 ViaLatina/tools/fetch-cultuur-images.py` (downloads only public-domain or CC0 files and writes their credits) |
| Lupa's drawing | `uv run --with playwright python ViaLatina/tools/build-icons.py` (favicon and home-screen icons) |

New sentences go in `ViaLatina/app/js/data/sentences-*.js` in a compact notation (see `ViaLatina/app/js/bank.js`). Write them only from the word list and the grammar of the course, and run `node ViaLatina/tools/validate.js` after every change.

## Checks

```bash
node ViaLatina/tools/morph.test.js      # morphology engine (650+ checks)
node ViaLatina/tools/flash.test.js      # spaced-repetition schedule
node ViaLatina/tools/validate.js        # content: sentences, curriculum, culture, translations
uv run --with playwright python ViaLatina/tools/qa_screens.py   # every screen, two sizes, no errors, no network
```

The full list of browser checks (lessons, sentences, sounds, navigation, studying, flashcards, parents' page, statistics) is in [`ViaLatina/README.md`](ViaLatina/README.md). Changes go through a branch and a pull request; `main` is what GitHub Pages serves.

## Privacy

- No account and no cookies. The name and the progress stay in the browser (`localStorage`) on that device.
- The 💾 file is a plain JSON file that the user saves and opens themselves.
- The live site counts anonymously which screens are viewed (Umami). The name, answers and progress are never sent, and each device can opt out.
- `Data/` holds photos of the student's course and tests. It is in `.gitignore` and is never published.

## Special thanks

- **Josh W. Comeau** ([@joshwcomeau](https://github.com/joshwcomeau)) for [button-sounds](https://github.com/joshwcomeau/button-sounds): every tap in the app clicks thanks to his lovely recorded sounds.
- **Kevin Ngo** ([@kevintngo](https://github.com/kevintngo)) for [Looseleaf](https://github.com/kevintngo/looseleaf) and the Kevin Sans font: the fun paper-and-ink look of the whole app comes from his work.

## Credits and licences

- Paper-and-ink look and the **Kevin Sans** font: [Looseleaf](https://github.com/kevintngo/looseleaf), MIT (`assets/fonts/LICENSE-looseleaf.txt`).
- Button sounds: [button-sounds](https://github.com/joshwcomeau/button-sounds) by Josh Comeau, MIT (`ViaLatina/app/js/data/sounds/LICENSE-button-sounds.txt`).
- Artworks: public domain, from [Wikimedia Commons](https://commons.wikimedia.org). Each picture shows its maker, year and source in the app (`ViaLatina/app/js/data/cultuur-img.js`).
- The content (word list, texts, test questions) follows the *Pegasus* Latin course and the class notes of one student. It is meant for personal study.
- Translations of the home page and the parents' page: made with AI (Claude), not checked by a translator.
- The project's own code is released under the **MIT licence** ([`LICENSE`](LICENSE)). The parts above keep their own licences.
