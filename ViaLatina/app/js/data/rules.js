// The 12 rules: the student's own mistakes (werkboek, "Jouw 12 klassieke fouten"). They are the skill
// tags of the whole app. `step` is the ontleding step where the rule is trained.
window.VL = window.VL || {};
window.VL.rules = [
  { id: "R1", short: "eerste woord", step: 2,
    line: "Het eerste woord is niet altijd het onderwerp. Een woord op -am, -em, -um, -os, -as is meestal LV." },
  { id: "R2", short: "congruentie", step: 5,
    line: "Een adjectief hoort bij het substantief met dezelfde naamval, hetzelfde getal en hetzelfde genus." },
  { id: "R3", short: "getal", step: 1,
    line: "-nt is meervoud: 'zij'. -t is enkelvoud: 'hij/zij'." },
  { id: "R4", short: "verborgen onderwerp", step: 2,
    line: "Staat er geen nominatief? Dan zit het onderwerp in de uitgang: 'hij/zij'." },
  { id: "R5", short: "richting of plaats", step: 4,
    line: "in + acc. = richting (waarheen?). in + abl. = plaats (waar?)." },
  { id: "R6", short: "ablatief op -e", step: 4,
    line: "-e bij een woord van de 2e klasse is ablatief, geen vocatief." },
  { id: "R7", short: "losse ablatief", step: 4,
    line: "Ablatief zonder voorzetsel = BWB van middel, wijze, oorzaak of tijdstip. Vertaal met 'met' of 'door'." },
  { id: "R8", short: "door wie", step: 4,
    line: "a/ab + abl. bij een passief werkwoord = handelend persoon: 'door'." },
  { id: "R9", short: "perfectum", step: 1,
    line: "Een perfectum vertaal je met een verleden tijd." },
  { id: "R10", short: "futurum en esse", step: 1,
    line: "-am, -es, -et, -emus bij tegere, audire, capere = futurum. erat = was, erit = zal zijn, poterat = kon." },
  { id: "R11", short: "reflexief", step: 5,
    line: "se en suus wijzen naar het onderwerp zelf. eius, eum, eos wijzen naar iemand anders." },
  { id: "R12", short: "kleine woorden", step: 6,
    line: "Kleine woorden tellen mee: haec (deze), quia (omdat), est (is), non (niet)." },
];
window.VL.ruleById = Object.fromEntries(window.VL.rules.map((r) => [r.id, r]));
