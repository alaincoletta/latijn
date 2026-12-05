# Latijn – examenbundel (Caput 1 tot 3.3)

Done with Claude Opus 5-5, Fable 5-2, audited with Gemini Carbon 4

Alles voor het examen Latijn van het tweede jaar, in één map.

| Wat | Waar | Waarvoor |
|---|---|---|
| Woordenschat-overzicht | `woordenschat.html` (de startpagina `index.html` opent de app) | Alle 358 woorden en de kaderwoorden, te ordenen per genus, naamval en woordsoort; met flashcards |
| Samenvatting | `Studieplan/samenvatting.pdf` (bron: `samenvatting.html`) | Grammatica en woordenschat om te printen: 12 bladzijden |
| Examenwerkboek | `Studieplan/werkboek.pdf` (bron: `werkboek.html`) | Planning, drie kaarten, oefeningen met sleutel |
| Via Latina | `ViaLatina/app/index.html` | Oefenapp: ontleden in zes stappen, 23 oefentypes, woordenlijst per genus |

De vier onderdelen verwijzen naar elkaar. Alles werkt zonder internet: dubbelklik op het bestand.

## Uiterlijk

De woordenschatpagina gebruikt `assets/looseleaf-lite.css`: een kleine versie in gewone CSS van de papier-en-inkt-stijl van [Looseleaf](https://github.com/kevintngo/looseleaf) (MIT), met het lettertype Kevin Sans uit dat project (`assets/fonts/`). Kevin Sans heeft geen klinkers met lengteteken, dus Latijnse woorden blijven in het gewone lettertype.

## Bronnen

- `Data/` (niet in git): foto's van de woordenlijst, de grammaticabladen en de toetsen. Dit is de waarheid bij twijfel.
- `Woordenschat_Latijn_Overzicht.md`: de woordenlijst als tekst; hieruit bouwt `ViaLatina/tools/build-lexicon.js` het lexicon van de app.

## Na een wijziging

| Gewijzigd | Doe |
|---|---|
| Een woord in `woordenschat.html` (`const DATA`) | Pas ook `Woordenschat_Latijn_Overzicht.md` aan; `python3 Studieplan/build_samenvatting.py`; `uv run --with playwright python ViaLatina/tools/build-studie.py`; `node ViaLatina/tools/build-lexicon.js`; `node ViaLatina/tools/validate.js` |
| `Studieplan/werkboek.html` | `node ViaLatina/tools/build-seeds.js` (de kaarten in de app komen uit het werkboek) |
| `Studieplan/samenvatting.html` | `uv run --with playwright python ViaLatina/tools/build-studie.py` (Studeren → Grammatica toont dezelfde hoofdstukken) |
| `samenvatting.html` of `werkboek.html` | Opnieuw naar pdf printen vanuit de browser |
