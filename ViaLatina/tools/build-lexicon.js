#!/usr/bin/env node
// Builds app/js/data/lexicon.js from Woordenschat_Latijn_Overzicht.md plus the
// hand-authored extras below (Dutch plurals, Dutch verb forms, stem flags).
// Run: node tools/build-lexicon.js
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "Woordenschat_Latijn_Overzicht.md");
const OUT = path.resolve(__dirname, "..", "app", "js", "data", "lexicon.js");

const strip = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ȳ/g, "y");
const clean = (s) => s.replace(/\*\*/g, "").replace(/²/g, "").replace(/`/g, "").trim();
const splitNl = (s) => s.split(/;\s*/).map((x) => x.trim()).filter(Boolean);

// ---------------------------------------------------------------------------
// Hand-authored extras
// ---------------------------------------------------------------------------

// Dutch plural of the first meaning of each noun (for generated phrases).
const NL_MV = {
  avus: "de grootvaders", amicus: "de vrienden", deus: "de goden", dominus: "de meesters", filius: "de zonen",
  locus: "de plaatsen", populus: "de volken", puer: "de jongens", servus: "de slaven", campus: "de vlaktes",
  dolus: "de listen", ventus: "de winden", taurus: "de stieren", vir: "de mannen", socius: "de bondgenoten",
  numerus: "de getallen", oculus: "de ogen", equus: "de paarden", dux: "de leiders", civis: "de burgers",
  frater: "de broers", homo: "de mensen", hostis: "de vijanden", miles: "de soldaten", mons: "de bergen",
  pater: "de vaders", grex: "de kuddes", pastor: "de herders", vates: "de waarzeggers", auctor: "de daders",
  sacerdos: "de priesters", rex: "de koningen", comes: "de kameraden", coniunx: "de echtgenoten",
  finis: "de grenzen", fructus: "de vruchten", dies: "de dagen", cursor: "de lopers",
  imperator: "de bevelhebbers", scriptor: "de schrijvers", victor: "de overwinnaars", amor: "de liefdes",
  clamor: "de kreten", dolor: "de pijnen", error: "de dwalingen", labor: "de werken", timor: "de angsten",
  rosa: "de rozen", insula: "de eilanden", puella: "de meisjes", pugna: "de gevechten", terra: "de landen",
  vita: "de levens", flamma: "de vlammen", regina: "de koninginnen", silva: "de bossen",
  discordia: "de ruzies", forma: "de vormen", nuptiae: "de bruiloft", ara: "de altaren", gratia: "de charmes",
  gloria: "de roem", hasta: "de lansen", patria: "de vaderlanden", invidia: "de jaloezie",
  regia: "de paleizen", umbra: "de schaduwen", porta: "de poorten", statua: "de standbeelden",
  mater: "de moeders", mors: "de sterfgevallen", mulier: "de vrouwen", nox: "de nachten", pars: "de delen",
  soror: "de zussen", urbs: "de steden", uxor: "de echtgenotes", vox: "de stemmen", fames: "de honger",
  fraus: "de bedriegerijen", condicio: "de voorwaarden", arx: "de burchten", classis: "de vloten",
  vis: "de krachten", regio: "de streken", salus: "het welzijn", res: "de zaken", domus: "de huizen",
  manus: "de handen", amica: "de vriendinnen", dea: "de godinnen", domina: "de meesteressen",
  filia: "de dochters", serva: "de slavinnen", virtus: "de kwaliteiten", donum: "de geschenken",
  castra: "het kamp", forum: "de fora", templum: "de tempels", vinum: "de wijnen", studium: "de studies",
  iudicium: "de oordelen", officium: "de taken", oraculum: "de orakels", membrum: "de leden",
  regnum: "de koninkrijken", fatum: "de lotgevallen", somnium: "de dromen", exemplum: "de voorbeelden",
  arma: "de wapens", corpus: "de lichamen", flumen: "de rivieren", litus: "de kusten", nomen: "de namen",
  tempus: "de tijden", os: "de monden", mare: "de zeeën", moenia: "de stadsmuren", scelus: "de misdaden",
  caput: "de hoofden", frigus: "de koude", ius: "de rechten", aedificium: "de gebouwen",
  gaudium: "de vreugde", incendium: "de branden",
};

// 2e-klasse nouns with genitive plural in -ium (i-stems).
const I_STEM = new Set(["civis", "hostis", "mons", "mors", "nox", "pars", "urbs", "arx", "classis", "finis", "mare", "moenia", "fraus"]);
// Nouns without a plural (classical famēs has none: no *famium).
const SG_ONLY = new Set(["fames"]);
// Adjectives with the pronominal genitive -īus and dative -ī (sōlīus, tōtīus), like nūllus.
const GEN_IUS = new Set(["solus", "totus"]);

// Inflected Dutch adjective (first meaning, with -e) for generated phrases.
const NL_ADJ_E = {
  bonus: "goede", Graecus: "Griekse", iratus: "woedende", longus: "lange", magnus: "grote", medius: "middelste",
  novus: "nieuwe", primus: "eerste", Romanus: "Romeinse", solus: "eenzame", totus: "hele", nullus: "geen",
  pulcher: "mooie", laetus: "vrolijke", maestus: "treurige", sacer: "heilige", miser: "ongelukkige",
  parvus: "kleine", quantus: "grote", callidus: "sluwe", timidus: "bange", reliquus: "overige",
  regius: "koninklijke", aequus: "gelijke", alienus: "vreemde", paratus: "bereide", patrius: "vaderlijke",
  fortis: "dappere", atrox: "vreselijke", ingens: "reusachtige", sapiens: "wijze", gravis: "zware",
  omnis: "elke", omnes: "alle", tristis: "droevige", celer: "snelle", incolumis: "ongedeerde", dives: "rijke",
  vetus: "oude", crudelis: "wrede", potens: "machtige", difficilis: "moeilijke", facilis: "gemakkelijke",
  aeger: "zieke", multus: "vele", verus: "ware",
};

// Dutch verb forms for the first (or most useful) meaning:
// inf | ik | hij | ovt enk | ovt mv | voltooid deelwoord | hulpww | wij (if not = inf)
// "*" separates a separable particle: "maak*klaar" -> "maak klaar".
const NL_VERB = {
  intrare: "binnengaan|ga*binnen|gaat*binnen|ging*binnen|gingen*binnen|binnengegaan|zijn|gaan*binnen",
  portare: "dragen|draag|draagt|droeg|droegen|gedragen|hebben",
  rogare: "vragen|vraag|vraagt|vroeg|vroegen|gevraagd|hebben",
  aedificare: "bouwen|bouw|bouwt|bouwde|bouwden|gebouwd|hebben",
  clamare: "roepen|roep|roept|riep|riepen|geroepen|hebben",
  cogitare: "denken|denk|denkt|dacht|dachten|gedacht|hebben",
  iudicare: "oordelen|oordeel|oordeelt|oordeelde|oordeelden|geoordeeld|hebben",
  parare: "klaarmaken|maak*klaar|maakt*klaar|maakte*klaar|maakten*klaar|klaargemaakt|hebben|maken*klaar",
  regnare: "heersen|heers|heerst|heerste|heersten|geheerst|hebben",
  amare: "beminnen|bemin|bemint|beminde|beminden|bemind|hebben",
  stare: "staan|sta|staat|stond|stonden|gestaan|hebben",
  errare: "zwerven|zwerf|zwerft|zwierf|zwierven|gezworven|hebben",
  navigare: "varen|vaar|vaart|voer|voeren|gevaren|hebben",
  appellare: "aanspreken|spreek*aan|spreekt*aan|sprak*aan|spraken*aan|aangesproken|hebben|spreken*aan",
  dare: "geven|geef|geeft|gaf|gaven|gegeven|hebben",
  iuvare: "helpen|help|helpt|hielp|hielpen|geholpen|hebben",
  ornare: "versieren|versier|versiert|versierde|versierden|versierd|hebben",
  vetare: "verbieden|verbied|verbiedt|verbood|verboden|verboden|hebben",
  certare: "strijden|strijd|strijdt|streed|streden|gestreden|hebben",
  iactare: "slingeren|slinger|slingert|slingerde|slingerden|geslingerd|hebben",
  vexare: "kwellen|kwel|kwelt|kwelde|kwelden|gekweld|hebben",
  damnare: "veroordelen|veroordeel|veroordeelt|veroordeelde|veroordeelden|veroordeeld|hebben",
  appropinquare: "naderen|nader|nadert|naderde|naderden|genaderd|hebben",
  servare: "redden|red|redt|redde|redden|gered|hebben",
  imperare: "bevelen|beveel|beveelt|beval|bevalen|bevolen|hebben",
  laborare: "werken|werk|werkt|werkte|werkten|gewerkt|hebben",
  habere: "hebben|heb|heeft|had|hadden|gehad|hebben",
  augere: "vermeerderen|vermeerder|vermeerdert|vermeerderde|vermeerderden|vermeerderd|hebben",
  audere: "durven|durf|durft|durfde|durfden|gedurfd|hebben",
  debere: "moeten|moet|moet|moest|moesten|gemoeten|hebben",
  "iacere#191": "liggen|lig|ligt|lag|lagen|gelegen|hebben",
  monere: "waarschuwen|waarschuw|waarschuwt|waarschuwde|waarschuwden|gewaarschuwd|hebben",
  respondere: "antwoorden|antwoord|antwoordt|antwoordde|antwoordden|geantwoord|hebben",
  apparere: "verschijnen|verschijn|verschijnt|verscheen|verschenen|verschenen|zijn",
  complere: "vullen|vul|vult|vulde|vulden|gevuld|hebben",
  exercere: "oefenen|oefen|oefent|oefende|oefenden|geoefend|hebben",
  iubere: "bevelen|beveel|beveelt|beval|bevalen|bevolen|hebben",
  manere: "blijven|blijf|blijft|bleef|bleven|gebleven|zijn",
  movere: "bewegen|beweeg|beweegt|bewoog|bewogen|bewogen|hebben",
  tenere: "vasthouden|houd*vast|houdt*vast|hield*vast|hielden*vast|vastgehouden|hebben|houden*vast",
  solere: "gewoon zijn|ben gewoon|is gewoon|was gewoon|waren gewoon|gewoon geweest|zijn|zijn gewoon",
  videre: "zien|zie|ziet|zag|zagen|gezien|hebben",
  providere: "voorzien|voorzie|voorziet|voorzag|voorzagen|voorzien|hebben",
  delere: "vernielen|verniel|vernielt|vernielde|vernielden|vernield|hebben",
  dolere: "lijden|lijd|lijdt|leed|leden|geleden|hebben",
  timere: "vrezen|vrees|vreest|vreesde|vreesden|gevreesd|hebben",
  gaudere: "blij zijn|ben blij|is blij|was blij|waren blij|blij geweest|zijn|zijn blij",
  pascere: "weiden|weid|weidt|weidde|weidden|geweid|hebben",
  tegere: "bedekken|bedek|bedekt|bedekte|bedekten|bedekt|hebben",
  dicere: "zeggen|zeg|zegt|zei|zeiden|gezegd|hebben",
  ducere: "leiden|leid|leidt|leidde|leidden|geleid|hebben",
  desinere: "ophouden|houd*op|houdt*op|hield*op|hielden*op|opgehouden|zijn|houden*op",
  exigere: "eisen|eis|eist|eiste|eisten|geëist|hebben",
  ponere: "plaatsen|plaats|plaatst|plaatste|plaatsten|geplaatst|hebben",
  solvere: "losmaken|maak*los|maakt*los|maakte*los|maakten*los|losgemaakt|hebben|maken*los",
  trahere: "trekken|trek|trekt|trok|trokken|getrokken|hebben",
  caedere: "doden|dood|doodt|doodde|doodden|gedood|hebben",
  abdere: "verbergen|verberg|verbergt|verborg|verborgen|verborgen|hebben",
  agere: "drijven|drijf|drijft|dreef|dreven|gedreven|hebben",
  cedere: "wijken|wijk|wijkt|week|weken|geweken|zijn",
  cogere: "dwingen|dwing|dwingt|dwong|dwongen|gedwongen|hebben",
  currere: "lopen|loop|loopt|liep|liepen|gelopen|hebben",
  mittere: "zenden|zend|zendt|zond|zonden|gezonden|hebben",
  committere: "begaan|bega|begaat|beging|begingen|begaan|hebben",
  promittere: "beloven|beloof|belooft|beloofde|beloofden|beloofd|hebben",
  tendere: "gaan|ga|gaat|ging|gingen|gegaan|zijn",
  defendere: "verdedigen|verdedig|verdedigt|verdedigde|verdedigden|verdedigd|hebben",
  accidere: "gebeuren|gebeur|gebeurt|gebeurde|gebeurden|gebeurd|zijn",
  incendere: "in brand steken|steek in brand|steekt in brand|stak in brand|staken in brand|in brand gestoken|hebben|steken in brand",
  occidere: "doden|dood|doodt|doodde|doodden|gedood|hebben",
  petere: "vragen|vraag|vraagt|vroeg|vroegen|gevraagd|hebben",
  metuere: "vrezen|vrees|vreest|vreesde|vreesden|gevreesd|hebben",
  ostendere: "tonen|toon|toont|toonde|toonden|getoond|hebben",
  ruere: "vooruitstormen|storm*vooruit|stormt*vooruit|stormde*vooruit|stormden*vooruit|vooruitgestormd|zijn|stormen*vooruit",
  vincere: "overwinnen|overwin|overwint|overwon|overwonnen|overwonnen|hebben",
  componere: "opstellen|stel*op|stelt*op|stelde*op|stelden*op|opgesteld|hebben|stellen*op",
  considere: "gaan zitten|ga zitten|gaat zitten|ging zitten|gingen zitten|gaan zitten|zijn",
  procedere: "vooruitgaan|ga*vooruit|gaat*vooruit|ging*vooruit|gingen*vooruit|vooruitgegaan|zijn|gaan*vooruit",
  reddere: "teruggeven|geef*terug|geeft*terug|gaf*terug|gaven*terug|teruggegeven|hebben|geven*terug",
  deserere: "verlaten|verlaat|verlaat|verliet|verlieten|verlaten|hebben",
  quaerere: "zoeken|zoek|zoekt|zocht|zochten|gezocht|hebben",
  repetere: "herhalen|herhaal|herhaalt|herhaalde|herhaalden|herhaald|hebben",
  tangere: "aanraken|raak*aan|raakt*aan|raakte*aan|raakten*aan|aangeraakt|hebben|raken*aan",
  tollere: "opheffen|hef*op|heft*op|hief*op|hieven*op|opgeheven|hebben|heffen*op",
  claudere: "sluiten|sluit|sluit|sloot|sloten|gesloten|hebben",
  credere: "geloven|geloof|gelooft|geloofde|geloofden|geloofd|hebben",
  relinquere: "achterlaten|laat*achter|laat*achter|liet*achter|lieten*achter|achtergelaten|hebben|laten*achter",
  scribere: "schrijven|schrijf|schrijft|schreef|schreven|geschreven|hebben",
  tradere: "overhandigen|overhandig|overhandigt|overhandigde|overhandigden|overhandigd|hebben",
  dormire: "slapen|slaap|slaapt|sliep|sliepen|geslapen|hebben",
  finire: "beëindigen|beëindig|beëindigt|beëindigde|beëindigden|beëindigd|hebben",
  audire: "horen|hoor|hoort|hoorde|hoorden|gehoord|hebben",
  sentire: "voelen|voel|voelt|voelde|voelden|gevoeld|hebben",
  invenire: "vinden|vind|vindt|vond|vonden|gevonden|hebben",
  venire: "komen|kom|komt|kwam|kwamen|gekomen|zijn",
  convenire: "samenkomen|kom*samen|komt*samen|kwam*samen|kwamen*samen|samengekomen|zijn|komen*samen",
  vincire: "binden|bind|bindt|bond|bonden|gebonden|hebben",
  reperire: "vinden|vind|vindt|vond|vonden|gevonden|hebben",
  capere: "nemen|neem|neemt|nam|namen|genomen|hebben",
  facere: "maken|maak|maakt|maakte|maakten|gemaakt|hebben",
  "iacere#231": "werpen|werp|werpt|wierp|wierpen|geworpen|hebben",
  rapere: "roven|roof|rooft|roofde|roofden|geroofd|hebben",
  fugere: "vluchten|vlucht|vlucht|vluchtte|vluchtten|gevlucht|zijn",
  corripere: "vastgrijpen|grijp*vast|grijpt*vast|greep*vast|grepen*vast|vastgegrepen|hebben|grijpen*vast",
  conspicere: "bekijken|bekijk|bekijkt|bekeek|bekeken|bekeken|hebben",
  interficere: "doden|dood|doodt|doodde|doodden|gedood|hebben",
  accipere: "ontvangen|ontvang|ontvangt|ontving|ontvingen|ontvangen|hebben",
  recipere: "ontvangen|ontvang|ontvangt|ontving|ontvingen|ontvangen|hebben",
  esse: "zijn|ben|is|was|waren|geweest|zijn",
  posse: "kunnen|kan|kan|kon|konden|gekund|hebben",
  ire: "gaan|ga|gaat|ging|gingen|gegaan|zijn",
  velle: "willen|wil|wil|wilde|wilden|gewild|hebben",
  nolle: "niet willen|wil niet|wil niet|wilde niet|wilden niet|niet gewild|hebben|willen niet",
  malle: "liever willen|wil liever|wil liever|wilde liever|wilden liever|liever gewild|hebben|willen liever",
  ferre: "dragen|draag|draagt|droeg|droegen|gedragen|hebben",
  prodesse: "nuttig zijn|ben nuttig|is nuttig|was nuttig|waren nuttig|nuttig geweest|zijn|zijn nuttig",
  redire: "terugkeren|keer*terug|keert*terug|keerde*terug|keerden*terug|teruggekeerd|zijn|keren*terug",
  referre: "terugbrengen|breng*terug|brengt*terug|bracht*terug|brachten*terug|teruggebracht|hebben|brengen*terug",
};

// Verbs that take no personal passive in drills.
// habere (wordt gehad) and iudicare (wordt geoordeeld) give no natural Dutch passive.
const NO_PASSIVE = new Set(["habere", "iudicare", "intrare", "clamare", "regnare", "stare", "errare", "navigare", "certare", "appropinquare",
  "laborare", "imperare", "audere", "debere", "iacere#191", "apparere", "manere", "solere", "dolere", "gaudere",
  "desinere", "cedere", "currere", "accidere", "ruere", "considere", "procedere", "dormire", "venire", "convenire",
  "fugere", "esse", "posse", "ire", "velle", "nolle", "malle", "prodesse", "redire", "inquit", "tendere", "credere",
  "respondere", "cogitare"]);

// Classical stamtijden for verbs whose book line has none (used only to build forms,
// never asked in stamtijden drills). Semi-deponents (audere, solere, gaudere) get none.
const EXTRA_PERF = {
  habere: ["habuī", "habitum"], augere: ["auxī", "auctum"], debere: ["dēbuī", "dēbitum"], "iacere#191": ["iacuī", null],
  apparere: ["appāruī", null], exercere: ["exercuī", "exercitum"], dolere: ["doluī", null], timere: ["timuī", null],
  pascere: ["pāvī", "pāstum"], dormire: ["dormīvī", "dormītum"], finire: ["fīnīvī", "fīnītum"],
};

// Prepositions: Dutch per case.
const PREP_NL = {
  ad: { acc: ["naar", "tot", "bij"] }, ante: { acc: ["vóór"] }, apud: { acc: ["bij"] }, circum: { acc: ["rondom"] },
  inter: { acc: ["tussen", "tijdens"] }, ob: { acc: ["tegenover", "wegens"] }, per: { acc: ["door", "gedurende"] },
  post: { acc: ["achter", "na"] }, praeter: { acc: ["voorbij", "behalve"] }, trans: { acc: ["over"] },
  contra: { acc: ["tegenover"] }, intra: { acc: ["binnen"] }, propter: { acc: ["wegens"] },
  a: { abl: ["van", "door"] }, cum: { abl: ["met"] }, de: { abl: ["van", "over"] }, e: { abl: ["uit", "vanaf"] },
  pro: { abl: ["voor", "in plaats van"] }, sine: { abl: ["zonder"] },
  in: { acc: ["naar", "tegen"], abl: ["in", "op"] }, sub: { acc: ["tot onder", "omstreeks"], abl: ["onder", "omstreeks"] },
};

// Box words that the overview mentions outside its tables (Kader p. 4: gesubstantiveerde adjectieven).
const EXTRA_BOX = [
  { sec: "1.0", la: "aeger", mac: "aeger", pos: "adj", klasse: 1, f: "aegra", n: "aegrum", nl: ["ziek"], subst: "een / de zieke", head: "aeger, aegra, aegrum" },
  { sec: "1.0", la: "multus", mac: "multus", pos: "adj", klasse: 1, f: "multa", n: "multum", nl: ["veel"], subst: "multī: velen; multa: veel", head: "multus, ~a, ~um" },
  { sec: "1.0", la: "verus", mac: "vērus", pos: "adj", klasse: 1, f: "vēra", n: "vērum", nl: ["waar"], subst: "vēra: de waarheid", head: "vērus, ~a, ~um" },
];

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------
const lines = fs.readFileSync(SRC, "utf8").split("\n");
const entries = [];
const byNr = new Map();
let h2 = "", h3 = "";

function add(e) {
  if (e.nr != null && byNr.has(e.nr)) {
    const prev = byNr.get(e.nr);
    // coniunx and dies appear in two gender tables: merge the genus.
    if (prev.pos === "subst" && e.pos === "subst" && prev.genus !== e.genus) prev.genus = "m/v";
    return prev;
  }
  entries.push(e);
  if (e.nr != null) byNr.set(e.nr, e);
  return e;
}

function rowCells(line) {
  return line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim().replace(/\\\|/g, "|"));
}

function refOf(cell) {
  let m = cell.match(/^#(\d+) \(([\d.]+)\)$/);
  if (m) return { nr: +m[1], sec: m[2], kader: false };
  m = cell.match(/^(?:Kader|TIP) ([\d.]+)$/);
  if (m) return { nr: null, sec: m[1], kader: true };
  return null;
}

function expandTilde(base, mid) {
  // "~ī" after socius -> sociī; "~a, ~um" handled by callers.
  return mid.replace(/~/g, base);
}

function nounFrom(ref, word, mid, nl, note, genusDefault, klasseHint) {
  const bold = /\*\*/.test(word);
  const new2 = /²/.test(word);
  const mac = clean(word);
  const la = strip(mac);
  let m = clean(mid);
  let genus = genusDefault, pl = false, genMac = null;
  if (/geen gen\./.test(m)) { genMac = null; }
  else {
    const parts = m.split(",").map((x) => x.trim());
    genMac = parts[0].startsWith("~") ? mac.replace(/us$/, "") + parts[0].slice(1) : parts[0];
    if (/m\.\/v\./.test(m)) genus = "m/v";
    else if (/\bm\./.test(m)) genus = "m";
    else if (/\bv\./.test(m)) genus = "v";
    else if (/\bo\./.test(m)) genus = "o";
    if (/mv\./.test(m) || /(ōrum|ārum)$/.test(genMac)) pl = true;
  }
  let klasse = klasseHint;
  if (!klasse) {
    if (genMac && /(ī|ae|ōrum|ārum)$/.test(genMac)) klasse = 1;
    else klasse = 2;
  }
  if (la === "vis") klasse = 2;
  if (la === "moenia") pl = true;
  const e = {
    nr: ref.nr, sec: ref.sec, la, mac, pos: "subst", klasse, gen: genMac ? strip(genMac) : null, genMac,
    genus, nl: splitNl(nl), nlmv: NL_MV[la] || null,
  };
  if (pl) e.pl = true;
  if (I_STEM.has(la)) e.istem = true;
  if (SG_ONLY.has(la)) e.sgOnly = true;
  if (ref.kader) e.kader = true;
  if (bold) e.kern = true;
  if (new2) e.nieuw = true;
  setNote(e, note);
  e.head = mac + ", " + (genMac || "geen gen.") + (klasse === 1 && !/[,]/.test(clean(mid)) ? "" : "") ;
  e.head = headNoun(e);
  return e;
}

function headNoun(e) {
  const g = { m: "m.", v: "v.", o: "o.", "m/v": "m./v." }[e.genus];
  if (e.la === "vis") return "vīs, geen gen., v.";
  return `${e.mac}, ${e.genMac}, ${g}${e.pl ? " mv." : ""}`;
}

function setNote(e, note) {
  if (!note) return;
  const n = clean(note);
  // Derivations: "Fr. x", "Ndl. x", "Lat. x", "Eng. x" (but not "Ndl. 'het'" gender warnings).
  // "Lat. timor / timēre": a part after "/" without its own prefix belongs to the same derivation.
  const AFL_RE = /(?:Fr\.|Ndl\.|Lat\.|Eng\.)\s+(?!['‘])[^/;()]+(?:\/\s*(?!(?:Fr|Ndl|Lat|Eng)\.)[^/;()]+)*/g;
  const afl = (n.match(AFL_RE) || []).map((x) => x.trim());
  const rest = n.replace(AFL_RE, "").replace(/[\s/]*\)/g, ")").replace(/\([\s/]*/g, "(").replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ").replace(/^[\s/;]+|[\s/;]+$/g, "").trim();
  if (afl.length) e.afl = afl.join(" / ");
  if (rest) e.note = rest;
}

function adjFrom(ref, word, mid, nl, note, klasse) {
  const mac = clean(word).replace(/\s*\+\s*dat\.$/, "");
  const la = strip(mac);
  const m = clean(mid);
  const e = { nr: ref.nr, sec: ref.sec, la, mac, pos: "adj", klasse, nl: splitNl(nl) };
  if (/\+ dat\./.test(word)) e.dat = true;
  if (/\*\*/.test(word)) e.kern = true;
  if (/²/.test(word)) e.nieuw = true;
  if (klasse === 1) {
    const [fem, neu] = m.split(";")[0].split(",").map((x) => x.trim());
    const base = mac.replace(/us$/, "");
    e.f = fem.startsWith("~") ? base + fem.slice(1) : fem;
    e.n = neu.startsWith("~") ? base + neu.slice(1) : neu;
    if (/;/.test(m) || GEN_IUS.has(la)) e.genIus = true; // nullus: nūllīus; solus, totus
    e.head = `${mac}, ${m}`;
  } else {
    // "~, forte; fortis" | "~, ~; atrōcis" | "celeris, celere; celeris" | "~, omnia; omnium"
    const [forms, genMac] = m.split(";").map((x) => x.trim());
    const [f, n] = forms.split(",").map((x) => x.trim());
    e.f = f === "~" ? mac : f;
    e.n = n === "~" ? mac : n;
    e.genMac = genMac;
    e.gen = strip(genMac);
    e.endings = e.f === mac && e.n === mac ? 1 : e.f === mac ? 2 : 3;
    if (la === "omnes") { e.pl = true; e.of = "omnis"; }
    e.head = `${mac}, ${m}`;
  }
  e.nle = NL_ADJ_E[la] || null;
  if (ref.kader) e.kader = true;
  setNote(e, note);
  return e;
}

const MODEL_BY_H3 = [
  [/1e vervoeging/, "amare"], [/2e vervoeging/, "monere"], [/3e vervoeging/, "tegere"],
  [/4e vervoeging/, "audire"], [/Gemengde/, "capere"], [/Onregelmatige/, "onregelmatig"],
];

function verbFrom(ref, word, stam, nl, note, model) {
  const raw = clean(word);
  const dat = /\+\s*dat\./.test(raw);
  const w = raw.replace(/\s*\+\s*dat\./, "");
  const [infMac, p1raw] = w.split(",").map((x) => x.trim());
  const la = strip(infMac);
  let p1 = null;
  if (p1raw) {
    if (!p1raw.startsWith("~")) p1 = p1raw;
    else {
      const end = p1raw.slice(1);
      if (end === "it") p1 = infMac.replace(/ere$/, "it");
      else if (end === "sum") p1 = infMac.replace(/desse$/, "sum").replace(/esse$/, "sum");
      else if (end === "ferō") p1 = infMac.replace(/ferre$/, "ferō");
      else if (end === "eō" && model === "onregelmatig") p1 = infMac.replace(/īre$/, "eō");
      else if (end === "ō" && model === "amare") p1 = infMac.replace(/ā?re$/, "").replace(/a$/, "") + "ō";
      else if (end === "eō") p1 = infMac.replace(/ēre$/, "eō");
      else if (end === "ō") p1 = infMac.replace(/ere$/, "ō");
      else if (end === "iō" && model === "audire") p1 = infMac.replace(/īre$/, "iō");
      else if (end === "iō") p1 = infMac.replace(/ere$/, "iō");
    }
  }
  const e = { nr: ref.nr, sec: ref.sec, la, mac: infMac, pos: "ww", model, p1, nl: splitNl(nl) };
  if (la === "inquit") { e.p1 = null; e.mac = "inquit"; e.defect = true; }
  if (dat) e.dat = true;
  if (/\*\*/.test(word)) e.kern = true;
  if (/²/.test(word)) e.nieuw = true;
  const st = clean(stam);
  if (st && st !== "—") {
    const [perf, sup] = st.split(",").map((x) => x.trim());
    e.perf = perf;
    e.sup = sup && sup !== "-" ? sup : null;
    e.stamt = true;
  }
  const key = la === "iacere" ? `iacere#${ref.nr}` : la;
  if (!e.perf && model === "amare" && la !== "inquit") {
    e.perf = infMac.replace(/āre$/, "āvī");
    e.sup = infMac.replace(/āre$/, "ātum");
    e.stamt = false;
  }
  if (!e.perf && EXTRA_PERF[key]) { e.perf = EXTRA_PERF[key][0]; e.sup = EXTRA_PERF[key][1]; e.stamt = false; }
  if (NO_PASSIVE.has(key)) e.noPass = true;
  if (NL_VERB[key]) e.nlv = NL_VERB[key];
  if (ref.kader) e.kader = true;
  setNote(e, note);
  e.head = [e.mac, e.p1].filter(Boolean).join(", ") + (e.stamt ? `, ${e.perf}, ${e.sup || "-"}` : "");
  return e;
}

for (const line of lines) {
  if (line.startsWith("## ")) { h2 = line; h3 = ""; continue; }
  if (line.startsWith("### ")) { h3 = line; continue; }
  if (!line.startsWith("| ")) continue;
  const c = rowCells(line);
  const ref = refOf(c[0]);
  if (!ref) continue;

  // Deel 1: nouns
  const m1 = h2.match(/^## 1([ABC])\./);
  if (m1) {
    const genus = { A: "m", B: "v", C: "o" }[m1[1]];
    if (ref.nr === 88 || ref.nr === 89) continue; // nemo, nihil: pronouns
    let klasse = null;
    if (/1e klasse/.test(h3)) klasse = 1;
    else if (/2e klasse/.test(h3)) klasse = 2;
    else if (/3e klasse/.test(h3)) klasse = 3;
    add(nounFrom(ref, c[1], c[2], c[3], c[4], genus, klasse));
    continue;
  }
  // Deel 2A-2C: prepositions
  const m2 = h2.match(/^## 2([ABC])\./);
  if (m2) {
    let raw = clean(c[1]);
    let la, mac, alts = [];
    const nm = raw.match(/^(.+?)\s*\+\s*(acc|abl)\.$/);
    const word = nm ? nm[1] : raw;
    const ofm = word.match(/^(\S+) of (\S+)$/);
    if (ofm) { mac = ofm[1]; alts = [strip(ofm[2])]; } else mac = word;
    la = strip(mac);
    const regeert = m2[1] === "A" ? ["acc"] : m2[1] === "B" ? ["abl"] : ["acc", "abl"];
    const e = add({ nr: ref.nr, sec: ref.sec, la, mac, pos: "voorz", regeert, nl: PREP_NL[la] });
    if (alts.length) e.alts = alts;
    if (/\*\*/.test(c[1])) e.kern = true;
    if (/²/.test(c[1])) e.nieuw = true;
    const tip = clean(c[3] || "");
    if (tip && m2[1] !== "C") setNote(e, tip);
    e.head = `${mac}${alts.length ? " of " + (raw.match(/ of (\S+)/) || [])[1] : ""} + ${regeert.join(". / + ")}.`;
    if (m2[1] === "C") e.head = `${mac} + acc. / + abl.`;
    if (la === "in") e.note = "+ abl. = plaats (waar?); + acc. = richting (waarheen?)";
    if (la === "sub") e.note = "+ abl. = plaats (waar?); + acc. = richting (waarheen?)";
    continue;
  }
  // Deel 3: indeclinables
  const m3 = h2.match(/^## 3([ABCD])\./);
  if (m3) {
    let raw = clean(c[1]);
    let pos, type = null, nl, note;
    if (m3[1] === "A") { pos = "bijw"; nl = c[2]; type = clean(c[3]); note = c[4]; }
    else if (m3[1] === "B") { pos = "voegw"; type = "ondersch"; nl = c[2]; note = c[4]; }
    else if (m3[1] === "C") { pos = "voegw"; type = "nevensch"; nl = c[2]; note = c[4]; if (ref.nr === 193) { pos = "uitdr"; type = null; } }
    else {
      const ws = clean(c[2]);
      pos = ws === "ontkenning" ? "ontk" : ws === "tussenwerpsel" ? "tussenw" : "uitdr";
      nl = c[3]; note = c[4];
    }
    let mac = raw, alts = [];
    const ofm = raw.match(/^(\S+) of (\S+)$/);
    if (ofm) { mac = ofm[1]; alts = [strip(ofm[2])]; }
    mac = mac.replace(/!$/, "");
    const e = { nr: ref.nr, sec: ref.sec, la: strip(mac).replace(/^-/, ""), mac, pos, nl: splitNl(clean(nl)) };
    if (pos === "uitdr") { e.la = strip(raw); e.mac = raw; }
    if (alts.length) e.alts = alts;
    if (type && pos === "bijw") e.groep = type;
    if (pos === "voegw") e.soort = type;
    if (/\*\*/.test(c[1])) e.kern = true;
    if (/²/.test(c[1])) e.nieuw = true;
    if (mac === "-que") { e.la = "que"; e.enclitic = true; }
    if (note) setNote(e, note);
    e.head = raw + (pos === "voegw" ? ` (${type === "ondersch" ? "ondersch. voegw." : "nevensch. voegw."})` : pos === "bijw" ? " (bijwoord)" : "");
    add(e);
    continue;
  }
  // Deel 4A: adjectives
  if (/^## 4A\./.test(h2)) {
    const klasse = /1e klasse/.test(h3) ? 1 : 2;
    add(adjFrom(ref, c[1], c[2], c[3], c[4], klasse));
    continue;
  }
  // Deel 4B: pronouns
  if (/^## 4B\./.test(h2)) {
    const raw = clean(c[1]);
    const mac = raw.split(",")[0].trim();
    let la = strip(mac);
    const kind = /Persoonlijke/.test(h3) ? "pers" : /Bezittelijke/.test(h3) ? "bez" : /Aanwijzende/.test(h3) ? "aanw" : "onbep";
    const e = { nr: ref.nr, sec: ref.sec, la, mac, pos: "vnw", soort: kind, nl: splitNl(clean(c[3])) };
    if (/\*\*/.test(c[1])) e.kern = true;
    if (/²/.test(c[1])) e.nieuw = true;
    if (ref.nr === 76) { e.la = "ii"; e.of = "is"; e.pl = true; }
    if (["meus", "tuus", "suus", "noster", "vester", "alius", "alter"].includes(la)) {
      e.adjLike = true;
      const [f, n] = clean(c[2]).split(";")[0].split(",").map((x) => x.trim());
      const base = mac.replace(/us$/, "");
      e.f = f.startsWith("~") ? base + f.slice(1) : f;
      e.n = n.startsWith("~") ? base + n.slice(1) : n;
    }
    e.genMac = clean(c[2]);
    e.head = `${raw}, ${clean(c[2])}`;
    setNote(e, c[4]);
    add(e);
    continue;
  }
  // Deel 4C: verbs
  if (/^## 4C\./.test(h2)) {
    const mm = MODEL_BY_H3.find(([re]) => re.test(h3));
    const model = mm ? mm[1] : "tegere";
    add(verbFrom(ref, c[1], c[2], c[3], c[4], model));
    continue;
  }
}

EXTRA_BOX.forEach((b) => { b.nr = null; b.kader = true; b.nle = NL_ADJ_E[b.la]; add(b); });

// Fix-ups that the table layout cannot express.
for (const e of entries) {
  if (e.la === "accidere") { e.model = "tegere"; e.impers = true; }
  if (e.la === "ferre" || e.la === "referre") e.noPass = false;
  if (e.la === "dare") e.shortStem = true;
}

// Stable ids: la, or la + "#" + nr when the la is shared.
const count = {};
entries.forEach((e) => { count[e.la] = (count[e.la] || 0) + 1; });
entries.forEach((e) => { e.id = count[e.la] > 1 ? `${e.la}#${e.nr == null ? "k" : e.nr}` : e.la; });

// Sort: numbered first by nr, then box words by section.
entries.sort((a, b) => (a.nr == null) - (b.nr == null) || (a.nr || 0) - (b.nr || 0) || a.sec.localeCompare(b.sec));

const missing = [];
for (let i = 1; i <= 358; i++) if (!byNr.has(i)) missing.push(i);
if (missing.length) { console.error("Missing numbers:", missing.join(", ")); process.exit(1); }

const header = "// Generated by tools/build-lexicon.js from Woordenschat_Latijn_Overzicht.md. Do not edit by hand.\n" +
  "window.VL = window.VL || {};\nwindow.VL.lexicon = ";
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, header + "[\n" + entries.map((e) => "  " + JSON.stringify(e)).join(",\n") + "\n];\n");
console.log(`lexicon.js: ${entries.length} entries (${byNr.size} numbered, ${entries.length - byNr.size} box words)`);
