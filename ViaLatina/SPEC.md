# Via Latina: build spec

A gamified Latin trainer ("Duolingo on steroids") for a 13-year-old student in the second year of Latin at a Flemish school. You build it; this file is the whole brief.

## 1. Goal

The student recites grammar theory perfectly (16/16 on the functions of the cases) but applies it at about 30% (4/12 on case + function in a text). She translates by word order and by guessing, where Latin needs her to read endings. Her exam is in December.

The app turns theory into habit through one core mechanic, the **ontleding**: a six-step dissection of a Latin sentence. Every other exercise trains a sub-skill that the ontleding needs.

The six steps, as she learned them:

1. Find the verb; its ending gives person, number and tense.
2. Find the nominative that fits it; if there is none, the subject is "hij/zij".
3. The accusative is the object.
4. Translate the rest by case (genitive "van", dative "aan/voor", ablative "met/door/in") and by preposition.
5. Join each adjective to the noun with the same ending.
6. Tick off every Latin word, and check singular/plural and tense.

## 2. Hard constraints

- **Language:** all UI, feedback and explanations in Dutch, `je`-form, short sentences a 13-year-old reads at a glance. Code, comments and file names in English.
- **Static and offline:** the app lives in `ViaLatina/app/` and runs by double-clicking `index.html` (`file://`) or from any static host. Use plain `<script src>` files, vanilla JS and CSS. Data files assign to a global (`window.VL.lexicon = [...]`), because `fetch` and ES modules fail on `file://`.
- **Zero network:** no CDN, no fonts or libraries from the web, no analytics.
- **Touch first:** iPad and phone from 360 px wide, plus laptop. Keyboard: `1`–`4` choose an option, `Enter` checks and continues.
- **Persistence:** one versioned `localStorage` key. Export and import progress as a JSON file.
- **Latin text:** shown without macrons by default, as on her tests; a setting shows them. Compare typed answers macron-insensitive, case-insensitive, trimmed.
- **Sound and motion:** WebAudio beeps with a mute toggle; CSS animations that honour `prefers-reduced-motion`.

## 3. Sources

| Path | Content | Use |
|---|---|---|
| `Woordenschat_Latijn_Overzicht.md` | All 358 numbered words plus the box words: genitive, gender, stamtijden, derivations, section (1.0 to 3.3), confusable pairs | Build the lexicon from it |
| `Data/IMG_9219.HEIC` to `IMG_9234.HEIC` | Photos of the textbook word list | Ground truth when a lexicon entry looks wrong (`sips -s format jpeg`) |
| `Studieplan/werkboek.html` | Content already checked: JS constants `A` (stamtijden), `B` (genitives), `Cstudy`/`C` (confusables), `D` (case + function), `E1`/`E2` (verbs), `F1`/`F2` (pronouns), `G` (sentences with translations and notes); static sections with the 12 rules and three reference cards | Seed items and Dutch wording |
| `ViaLatina/bronnen.md` | Class and test texts with glosses, culture facts | Text nodes, boss fights, culture quiz |

Paths are relative to the repository root. The course theory pages are not available: grammar scope comes from section 4 of this file.

## 4. School conventions

Use these labels exactly; they are what her teacher writes.

**Declensions** (the school counts three classes):

| School name | Models | Classical name |
|---|---|---|
| substantieven 1e klasse | avus, rosa, donum | 1st and 2nd declension |
| substantieven 2e klasse | dux, mater, corpus | 3rd declension |
| substantieven 3e klasse | fructus, res | 4th and 5th declension |
| adjectieven 1e klasse | bonus, -a, -um; pulcher; miser | |
| adjectieven 2e klasse | fortis, -e; atrox; celer | |

**Verbs:** models amare, monere, tegere, audire, capere. Stamtijden: 1e = `amo`, 2e = `amavi`, 3e = `amatum`.

**Determination format:** `actief ind. praes. 3de p. enk. (monere)`. Tense labels: `praes.`, `imperf.`, `F.S.` (futurum simplex), `perf.`. Voice: `actief`, `passief`.

**Splitting** (stam, bindklinker, kenletter, uitgang), as in the textbook pages in `Data/Grammar/`:

- `ama-t`, `am-or`, `mone-ba-t`, `clama-b-i-tur`, `ama-b-or`, `mane-b-u-nt`
- `teg-i-t`, `teg-or`, `duc-u-ntur`, `viv-e-t` (the `e` is the kenletter of F.S.), `dormi-a-m`, `audi-u-nt`, `capi-t`, `capi-u-ntur`
- Imperfectum of tegere, audire, capere: kenletters `-eba-` in one part: `teg-eba-t`, `rapi-eba-tis`
- Perfect: `amav-it`. Forms of esse and posse are not split.

**Functions:** `O`, `NWD`, `LV`, `MV`, `BVB bij <kern>`, `BWB van plaats | richting | tijdstip | tijdsduur | middel | wijze | oorzaak | begeleiding | verwijdering`, `BWB van handelend persoon`, `aanspreking`.

**Translation:**

| Latin | Dutch |
|---|---|
| imperfectum | OVT |
| futurum simplex | "zal …" |
| perfectum, verhalend | OVT (`clamavit` = hij riep) |
| perfectum, mededelend | VTT (`redierunt` = zij zijn teruggekeerd) |
| `dum` + praesens in a story | OVT |
| `postquam` + perfectum | VVT |
| no nominative | "hij" (accept "zij", "het") |
| `suus` | zijn / haar / hun (eigen) |

Outside the exercise that teaches the two perfects, accept both OVT and VTT for a perfect.

**Grammar whitelist for every sentence you write:** the five noun models and two adjective classes; indicative praesens, imperfectum and futurum simplex, active and passive; perfectum active only; infinitive praesens after posse, velle, nolle, malle, debere, audere, solere, iubere, vetare; prepositions from the lexicon; conjunctions `et, -que, ac/atque, sed, at, aut, nam, enim, autem, nec/neque, quia, quod, quamquam, dum, cum, ubi, si, postquam, sive`; pronouns `ego, tu, se, is, nos, vos, meus, tuus, suus, noster, vester, hic, iste, ille, idem, ipse, nemo, nihil`. Anything else (imperative, relative pronoun, comparative) appears only in the transcribed texts and carries a gloss.

## 5. The 12 rules

These are her real mistakes. They are the skill tags of the whole app: every item lists the rules it trains, every wrong option names the rule it breaks, and every explanation quotes the rule. Dutch wording and her original mistakes: section "Jouw 12 klassieke fouten" in `werkboek.html`.

| Id | Rule | Short name |
|---|---|---|
| R1 | The first word is not always the subject; `-am, -em, -um, -os, -as` is usually LV | eerste woord |
| R2 | An adjective belongs to the noun with the same case, number and gender | congruentie |
| R3 | `-nt` is plural, `-t` is singular | getal |
| R4 | No nominative means the subject is "hij/zij" | verborgen onderwerp |
| R5 | `in` + acc. is richting, `in` + abl. is plaats | richting of plaats |
| R6 | `-e` on a 2e-klasse word is ablative, not vocative | ablatief op -e |
| R7 | Ablative without preposition is BWB: middel, wijze, oorzaak, tijdstip | losse ablatief |
| R8 | `a/ab` + abl. with a passive verb is handelend persoon | door wie |
| R9 | A perfect is translated with a past tense | perfectum |
| R10 | `-am, -es, -et` on tegere/audire/capere is F.S.; forms of esse and posse | futurum en esse |
| R11 | `se` and `suus` point to the subject; `eius, eum, eos` to someone else | reflexief |
| R12 | Small words count: `haec, quia, est, non` | kleine woorden |

## 6. Content model

**Lexicon entry** (one per numbered word and box word):

```js
{ nr: 53, sec: "1.0", la: "litus", mac: "lītus", pos: "subst", klasse: 2,
  gen: "litoris", genus: "o", nl: ["de kust"], afl: "Fr. littoral" }
{ nr: 208, sec: "2.0", la: "ferre", pos: "ww", model: "onregelmatig",
  p1: "fero", perf: "tuli", sup: "latum", nl: ["dragen", "brengen"] }
{ nr: 176, sec: "1.5", la: "in", pos: "voorz", regeert: ["acc", "abl"],
  nl: { acc: ["naar", "tegen"], abl: ["in", "op"] } }
```

Proper names (Paris, Priamus, Hecuba, Helena, Venus, Iuno, Minerva, Iuppiter, Ulixes, Troia, Graeci, Troiani) go in a small names lexicon with their declension.

**Sentence** (the unit the ontleding runs on):

```js
{ id: "s017", la: "Milites arcem regis hastis defendebant.",
  unlock: 317,                       // highest lexicon nr used
  tokens: [
    { t: "Milites", lemma: "miles", pos: "subst", cas: "nom", num: "mv", fn: "O" },
    { t: "arcem", lemma: "arx", pos: "subst", cas: "acc", num: "enk", fn: "LV" },
    { t: "regis", lemma: "rex", pos: "subst", cas: "gen", num: "enk", fn: "BVB", bij: 1 },
    { t: "hastis", lemma: "hasta", pos: "subst", cas: "abl", num: "mv", fn: "BWB", rol: "middel" },
    { t: "defendebant", lemma: "defendere", pos: "ww", pv: true,
      pers: 3, num: "mv", tijd: "imperf", vox: "actief" } ],
  nl: [                              // translation chunks in Dutch order
    { w: "De soldaten", src: [0], alt: [{ w: "De soldaat", err: "R3" }] },
    { w: "verdedigden", src: [4], alt: [{ w: "verdedigen", err: "R9" }] },
    { w: "de burcht", src: [1] },
    { w: "van de koning", src: [2] },
    { w: "met lansen", src: [3], alt: [{ w: "lange", err: "R7" }] } ],
  orders: [[0, 1, 2, 3, 4], [0, 1, 4, 2, 3]],   // accepted chunk orders
  rules: ["R7", "R9"] }
```

Adjectives carry `bij: <token index>` of their noun. A noun after a preposition carries `prep: <token index>`. Words outside the lexicon carry `gloss: "…"`.

`alt` entries are the wrong tiles. Write the ones the student would actually pick: wrong number, wrong tense, object as subject, adjective read as noun or adverb, a confusable word.

**Validator** (`tools/validate.js`, run with Node, loads the same data files as the app). It fails on:

- a token whose form the morphology engine cannot produce from its lemma and tags;
- an adjective that disagrees with its `bij` noun in case, number or gender;
- a PV that disagrees with the `O` token in number;
- a noun whose case does not match its preposition's `regeert`;
- a lemma missing from the lexicon and without `gloss`, or with `nr` above `unlock`;
- a token index absent from every `nl[].src` (step 6 must be able to tick off every word);
- an `alt` without `err`, or an `err` that is not R1 to R12;
- a lexicon number from 1 to 358 that no exercise can reach.

The validator proves forms and agreement. It cannot prove meaning, so every Dutch translation is yours to get right: translate from the tags, then reread the Latin.

## 7. Morphology engine

One pure module, `morph.js`, used by the app, the generators and the validator.

- `decline(lemmaEntry)` returns all forms by case and number; adjectives also by gender.
- `conjugate(lemmaEntry, tijd, vox)` returns six forms with their split points.
- `analyse(form)` returns every reading of a form across the lexicon (`rosae` gives gen. enk., dat. enk., nom. mv.).
- Irregulars by table: esse, posse, ire and compounds (redire, prodesse), velle, nolle, malle, ferre and referre, deus, vis, vir, domus, nemo, nihil, the pronouns.

The engine makes the drills endless and keeps their answers consistent. Completion check: it reproduces every table on cards 1 to 3 of `werkboek.html`, and `analyse` returns `fructus` as nom. enk., gen. enk., nom. mv. and acc. mv.

## 8. The ontleding

One sentence, six steps, each step a small tap interaction on the sentence itself. The sentence stays on screen for the whole exercise and collects coloured labels as she goes.

| Step | She does | App checks | Wrong answer points to |
|---|---|---|---|
| 1 Werkwoord | Taps the PV, then picks person, number, tense (and voice when passive is in play) | `pv`, `pers`, `num`, `tijd`, `vox` | R3, R9, R10 |
| 2 Onderwerp | Taps the nominative that fits the PV, or the button "Geen: hij/zij" | token with `fn: "O"` | R1, R4 |
| 3 Lijdend voorwerp | Taps the accusative without preposition, or "Geen LV" | `fn: "LV"` | R1 |
| 4 De rest | For each remaining noun or prepositional group: picks case, then function; the app shows the Dutch key word (van, aan, met, door, in, naar) | `cas`, `fn`, `rol` | R5, R6, R7, R8 |
| 5 Adjectieven | Taps an adjective, then its noun; a line joins them | `bij` | R2 |
| 6 Vertaling | Builds the translation from tiles (correct chunks plus `alt` tiles). Each Latin word gets a tick when its chunk is placed. "Controleer" stays disabled until every word is ticked | chunk order against `orders` | rule of the chosen `alt`; R12 for an unticked word |

Behaviour:

- A wrong tap shakes, shows the one-line rule in Dutch, and lets her try again. The first answer counts for scoring and mastery.
- After step 6 the app shows the full labelled sentence and the translation side by side for three seconds of review.
- Pronouns in the sentence add a mini-question after step 5: "Naar wie verwijst *eius*?" (R11).
- **Weet ik niet** (pass): every step has this button next to the hint. The step solves itself, so the answer appears on the sentence, and a box gives the answer in words, the reason (rule and card line) and one tip for next time (`VL.teach.TIPS`). The step goes on when she taps "Verder". A pass counts as a mistake on that step; a pass on step 6 counts for every rule of the sentence.

**Scaffold fading**, three modes of the same exercise:

| Mode | Shown as | What changes |
|---|---|---|
| Stap voor stap | 🐣 | All six steps, hint button on each |
| Snel | 🏃 | Steps 1 to 3 on one screen (she drags the labels PV, O, LV onto words), then step 6 |
| Meester | 👑 | Step 6 only. A wrong translation drops her into Stap voor stap on the same sentence, starting at the step that matches the rule she broke |

A sentence reaches Snel after two clean Stap-voor-stap runs on sentences with the same rules, and Meester after three clean Snel runs.

## 9. Exercise types

Each of her test formats has a matching type. Every item carries `rules` and `topics` tags.

| Id | Name (Dutch UI) | Interaction | Source of items |
|---|---|---|---|
| T1 | Ontleding | Section 8 | Sentence bank |
| T2 | Woordkaart | Latin to Dutch and Dutch to Latin, choice first, typed later; follow-up asks the rest of the line (genitive, gender, or stamtijden) | Lexicon |
| T3 | Stamtijd terug | `tuli` or `latum`: give infinitive and meaning | Lexicon verbs |
| T4 | Genitief en genus | Type the genitive, tap m./v./o. | Lexicon nouns |
| T5 | Grondwoord | Inflected form (`hostes`, `atroces`): give the dictionary form | Engine |
| T6 | Uitgangenradar | A form: select all readings (multi-select); then the same form in a sentence: pick the one that fits | Engine + sentence bank |
| T7 | Verbuigingstabel | Fill the empty cells for a noun, or an adjective + noun pair | Engine |
| T8 | Determineer | Pick voice, tense, person, number; type the infinitive | Engine |
| T9 | Splits | Tap between letters to cut the form | Engine split points |
| T10 | Kies of maak de vorm | Dutch given, four Latin forms; later she types the form | Engine |
| T11 | Tijden sorteren | Drag the verbs of a passage into praesens, imperfectum, F.S., perfectum; non-verbs such as `post` are decoys | Texts |
| T12 | Naamval en functie | Bold word in a sentence or passage: case + number, then function | Sentence bank, texts |
| T13 | Functies per naamval | Match functions to cases | Fixed table, card 1 |
| T14 | Voorzetsels | Which case; and for `in`/`sub`: richting or plaats, from a sentence | Lexicon, sentence bank |
| T15 | Voornaamwoorden | Who does it point to; reflexief or niet-reflexief; determine a form of is/ea/id | Sentence bank, texts |
| T16 | Verwarringsparen | Timed round of look-alikes | `Cstudy` and `C`, lexicon section 4D |
| T17 | Woordgroep | Translate a phrase (`inter nuptias`, `sine iudicio`, `ob fraudem`) with tiles | Generated from prepositions + nouns |
| T18 | Signaalwoorden | Meaning and type of `quia, nam, quamquam, tamen, tum…`; choose the Dutch clause with correct word order | Lexicon |
| T19 | Tekstbegrip | Questions on a passage with line numbers: "Welk Latijns woord toont dat…", multiple choice, and ontleding of chosen lines | `bronnen.md` |
| T20 | Cultuur | Quiz | `bronnen.md` |
| T21 | Afleiding en stamverwant | Modern derivation or Latin relative of a word | Lexicon `afl` |
| T22 | Verhalend of mededelend | Classify a perfect in context and choose its translation | Texts, sentence bank |
| T23 | Genus | Six nouns: pick m., v. or o. for each | Lexicon |

**Weet ik niet** (pass). Every question of every type has the button "🤷 Weet ik niet". It shows the answer in place (the right option turns green, the field or table fills in), and a box with: the answer in words, why (the rule and the line of the card, word list, text or culture page, with the same references as a hint), and "Zo lukt het volgende keer": one study habit for that kind of question. The explanation stays until she taps "Verder". A pass is a mistake with the rule of the explanation: no point in the Proefexamen, the item goes to the Hydra, and nothing else is lost. `tools/qa_pass.py` checks it for every type and every step.

## 10. Curriculum map

A journey map with four regions. Every node is open from day one, because the exam is days away; the map suggests an order and shows mastery, it never locks.

| Region | Nodes |
|---|---|
| **Castra** (basis) | 1e klasse · 2e klasse · 3e klasse · adjectieven en congruentie · functies van de naamvallen · voorzetsels |
| **Oraculum** (Caput 1) | Woorden 1.0, 1.2, 1.4, 1.5, 1.6, 1.7 · voornaamwoorden (woorden 70 to 89) · bijwoorden en voegwoorden (98 to 135) · praesens · imperfectum · futurum simplex · passief · esse en posse · tekst *De Paride* · cultuur: voorspellen · boss |
| **Troia** (Caput 2) | Woorden 2.0, 2.1, 2.2, 2.3, 2.4, 2.7, 2.10 · stamtijden · perfectum · verhalend of mededelend · reflexief en niet-reflexief · voorvoegsels com-, pro-, re- · vis en vir · tekst *De equo Troiano* · boss *De Ulixis erroribus* |
| **Itinera** (Caput 3) | Woorden 3.2, 3.3 · achtervoegsels -tor, -or, -ium. A setting "Caput 3 hoort bij mijn examen" switches this region on or off |

Plus **Arena**: mixed practice across all regions and the Proefexamen.

A node holds four lessons of about 12 items (five to seven minutes): three teaching lessons and one checkpoint. Word nodes mix T2, T3, T4, T16 and T21 with T1 sentences that use the new words. Grammar nodes mix their own type with T1.

## 11. Game layer

- **XP:** 10 for a first-try answer, 5 after a retry. Combo: ×1.5 from five in a row, ×2 from ten. Bonus for a flawless lesson.
- **Rangen:** Tiro, Miles, Decurio, Centurio, Tribunus, Legatus, Consul, Imperator. Show the next rank and the XP still needed.
- **Sterren:** one to three per lesson by first-try accuracy (70%, 85%, 100%). A node turns gold when every rule and topic in it has mastery of 85 or more.
- **Vuur van Vesta:** the daily streak. One lesson a day keeps the fire burning. A "Vestaalse" (streak freeze) costs denarii.
- **Denarii:** earned per lesson and quest; spent on avatar items, map skins and mascot outfits.
- **Dagopdrachten:** three per day drawn from her weakest rules ("Maak 5 zinnen zonder fout op R5"), plus "Orakel van de dag": one unseen sentence in Meester mode for a bonus.
- **Insignes:** one per rule R1 to R12 for ten correct in a row on that rule, plus milestones (first gold node, seven-day fire, 100 words mastered).
- **Bosses:** one per region. The final boss is Scylla, whose six heads are the six steps: each clean step on an unseen sentence removes a head. A boss fight is a passage from `bronnen.md` played as T19 with ontleding of its sentences.
- **Mascot:** Lupa, a wolf cub, reacts to answers and delivers the rule explanations. Lupa is never angry or sad: she has many expressions (happy, cheer, encourage, think, wink), and all of them are positive and supportive, also after a mistake (`encourage`: kind raised brows and a warm smile). See `VL.ui.lupa` and `LUPA_MOODS`; `tools/qa_studie.py` checks it.
- **Mistakes cost nothing and block nothing.** A wrong item returns at the end of the lesson and enters the Hydra (section 12). The app has no lives and no lockouts. "Weet ik niet" (section 9) works the same way.
- **Proefexamen:** 20 questions in 20 minutes, score out of 20. The four parts follow the points of the real exam (the school's sheet "Examenleerstof", in `Data/Requirements/`), one point per question:

  | Part | Questions | Weight | Drawn from |
  |---|---|---|---|
  | Behandelde tekst | 4 | 20% | One class text per exam (*De Paride*, *De Paridis iudicio* or *De equo Troiano*): two questions on the text (T19), one case or verb in it (T19, else T12), one of its sentences to translate (T1, Meester) |
  | Cultuur | 2 | 10% | T20, from two of the chapters 1.1 Voorspellen, 2.1 Troje, 3.1 Reizen (3.1 only with Caput 3 on) |
  | Woordenlijst en grammatica | 10 | 50% | Words: T2, T3, T4, T21 or T5, and one loose sentence (T1). Grammar: T12, T8, T15, T9 or T10, and one of T22, T14, T7, T11 |
  | Niet-behandelde tekst | 4 | 20% | One question on *De Ulixis erroribus* (T19), one pronoun to resolve (T15), two sentences to translate (T1, Meester), from sentences she has not played yet when there are any |

  A line above each question names the part. The report gives the score per part and per rule, with a button to practise each weak part or rule. The class texts *2.2 De Iphigenia* and *3.2 De Aeneae fuga* are on the exam but not in `bronnen.md`; the start card says so. `tools/validate.js` checks the composition for 40 exams, with and without Caput 3.
- **Examenteller:** first run asks her name and the exam date; the home screen shows days left and a daily goal.

## 12. Adaptivity

- **Mastery** per rule and per topic: 0 to 100, exponential moving average of first-try results.
- **Hydra** (mistake bank): every missed item enters a five-box Leitner queue (due after 0, 1, 2, 4, 7 days). The Hydra screen shows one head per rule, sized by open mistakes; clearing a rule's queue cuts its head.
- **Lesson composition:** about seven items from the node, three due from the Hydra, two from her weakest rule.
- **Words:** each lexicon entry has its own Leitner box; a word counts as mastered after the whole line is right (meaning, plus genitive and gender, or stamtijden).

## 13. Screens

Home (map, fire, rank, days to exam, daily quests) · Lesson · Lesson result (stars, XP, mistakes with their rules) · Hydra · Arena · Kaarten (the three reference cards from `werkboek.html`, plus the lexicon with search) · Winkel · Instellingen (macrons, sound, Caput 3, exam date, export, import, reset) · Ouders (mastery per rule and topic, minutes per day, the ten weakest items, items she flagged).

Every exercise screen has a "Klopt dit niet?" button that flags the item. Flags appear on the Ouders screen.

## 14. Build order

Build in slices. Finish each completion check before you start the next slice.

| # | Slice | Completion check |
|---|---|---|
| 1 | Lexicon, names, `morph.js`, `tools/validate.js` | All numbers 1 to 358 present; engine check of section 7 passes; validator runs green on an empty sentence bank |
| 2 | Ontleding (T1), all three modes, with the 24 sentences of `G` and the 28 of `D` annotated | Validator green; you play one sentence through each mode in a real browser at 390×844 and 1280×800 |
| 3 | Types T2 to T22 | Each type playable from a debug menu; every wrong answer shows a Dutch explanation that names a rule or a line of a reference card |
| 4 | Map, lessons, game layer, adaptivity, persistence, all screens | A fresh profile plays a full lesson, earns XP, closes the tab, reopens and finds its state; export then import restores it |
| 5 | Content fill | At least 180 annotated sentences: 15 or more per rule R1 to R12, 40 or more per Caput; every text in `bronnen.md` annotated sentence by sentence; every node has four full lessons; validator green, including the coverage check |
| 6 | QA | No console errors on any screen; no network requests; Proefexamen runs to its report; screenshots of every screen at both sizes saved in `ViaLatina/qa/` |

For browser checks, Playwright with Chromium is cached on this machine: `uv run --with playwright python <script>`.

Report at the end: what is built, the validator output, the sentence and item counts per rule and per Caput, and anything in `bronnen.md` or the lexicon that you corrected against the photos.

## Suggested skills

`frontend-ui-engineering`, `incremental-implementation`, `test-driven-development` (for `morph.js`).
