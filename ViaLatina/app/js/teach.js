// Explanations in Dutch: rule lines and the lines of the reference cards that explain an answer.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const M = () => VL.morph;
  // Latin in explanations follows the macron setting.
  const D = (mac) => (VL.u ? VL.u.la(M().strip(mac), mac) : mac);
  const dot = (s) => s.replace(/\.\s*$/, "");

  // Kaart 1, stap 1: ending -> meaning, per school class.
  const ENDINGS = {
    1: { a: "nom. enk. v. · abl. enk. v. · nom./acc. mv. o.", ae: "gen. enk. · dat. enk. · nom. mv.", am: "acc. enk. v.", as: "acc. mv. v.",
      us: "nom. enk. m.", um: "acc. enk. m. · nom./acc. enk. o.", i: "gen. enk. m./o. · nom. mv. m.", o: "dat. enk. · abl. enk. m./o.",
      os: "acc. mv. m.", orum: "gen. mv.", arum: "gen. mv.", is: "dat. mv. · abl. mv.", e: "voc. enk. m." },
    2: { a: "nom./acc. mv. o.", us: "nom./acc. enk. o.", um: "gen. mv.", i: "dat. enk. · abl. enk. adjectief", is: "gen. enk. · soms nom. enk.",
      e: "abl. enk. · nom./acc. enk. o. adjectief", em: "acc. enk. m./v.", es: "nom. mv. · acc. mv. m./v.", ibus: "dat. mv. · abl. mv." },
    3: { us: "nom. enk. · gen. enk. · nom. mv. · acc. mv.", um: "acc. enk. · gen. mv.", ui: "dat. enk.", i: "gen./dat. enk. (rei)",
      rum: "gen. mv. (rerum)", e: "abl. enk.", em: "acc. enk.", es: "nom. enk. · nom. mv. · acc. mv.", ibus: "dat. mv. · abl. mv.",
      bus: "dat. mv. · abl. mv. (rebus)", u: "abl. enk." },
  };
  // The stem of an entry (form minus ending): rex, regis -> reg; rosa, rosae -> ros; res -> r.
  function stemOf(e) {
    if (!e) return null;
    const g = M().plain(e.genMac || "").split(",")[0].trim();
    const m = M().plain(e.mac || "");
    if (e.pos === "adj" || (e.pos === "vnw" && e.adjLike)) return e.klasse === 2 ? g.replace(/is$/, "") : M().plain(e.f || "").replace(/a$/, "");
    if (e.klasse === 1) return g.replace(/(ae|arum|orum|i)$/, "");
    if (e.klasse === 2) return e.pl ? g.replace(/i?um$/, "") : g.replace(/is$/, "");
    if (e.klasse === 3) return m.replace(/(us|es)$/, "");
    return null;
  }
  // The card 1 row of a form: the longest ending whose rest is the stem of the word (so forum is
  // -um, not -orum), with only the readings that fit the case, number and gender when they are known.
  // opts: { entry, cas, num }. Returns { end, meaning } or null.
  function ending(klasse, form, opts) {
    opts = opts || {};
    const f = M().plain(form);
    const e = opts.entry || null;
    const stem = stemOf(e);
    const rows = ENDINGS[klasse] || {};
    const keys = Object.keys(rows).sort((a, b) => b.length - a.length).filter((k) => f.endsWith(k));
    const isNom = e && f === M().plain(e.mac);
    const k = keys.find((x) => {
      if (!stem) return true;
      const rest = f.slice(0, -x.length);
      if (rest.startsWith(stem) && rest.length - stem.length <= 1) return true;
      return isNom && /nom\./.test(rows[x]) && rest === M().plain(e.mac).slice(0, -x.length); // corpus: -us = nom./acc. enk. o.
    });
    if (!k) return null;
    const genus = e && e.pos === "subst" ? e.genus : null;
    const segs = rows[k].split(" · ").filter((seg) => {
      if (opts.cas && !seg.includes(opts.cas + ".") && !(opts.cas === "gen" && seg.startsWith("gen./"))) return false;
      if (opts.num && /\b(enk|mv)\./.test(seg) && !seg.includes(opts.num + ".")) return false;
      const gm = seg.match(/\b(?:enk|mv)\.\s+([mvo](?:\.\/[mvo])?)\./);
      if (genus && gm && !String(genus).split("/").some((g) => gm[1].split("./").includes(g))) return false;
      if (e && e.pos === "subst" && /adjectief/.test(seg)) return false;
      return true;
    });
    return { end: k, meaning: segs.join(" · ") };
  }

  const CARD1_FN = {
    nom: "nominatief = O · NWD (bij esse, fieri, videri)",
    gen: "genitief = BVB bij een kern (vertaald met 'van')",
    dat: "datief = MV (aan wie?), vaak een persoon",
    acc: "accusatief zonder voorzetsel = LV; na een voorzetsel = BWB van richting (in, ad), plaats (ante, ad, apud), tijdsduur (per) of tijdstip (post)",
    abl: "ablatief zonder voorzetsel = BWB van middel, wijze, oorzaak, tijdstip; in, sub + abl. = plaats; a/ab + abl. + passief = handelend persoon; cum + abl. = begeleiding",
    voc: "vocatief = aanspreking",
  };

  // "Kaart 1: rex, regis, m. → 2e klasse; -is = gen. enk. · soms nom. enk."
  function caseLine(t) {
    const e = t.id && M().byId(t.id);
    if (!e) return `Kaart 1: ${t.t} = ${M().CASE_LABEL[t.cas]} ${t.num}.`;
    if (e.pos === "vnw") return `Kaart 3: ${t.t} is een vorm van ${D(e.mac)} = ${M().CASE_LABEL[t.cas]} ${t.num}.`;
    if (e.pos === "naam" && e.table) return `${t.t} = ${M().CASE_LABEL[t.cas]} ${t.num}. van ${D(e.mac)}.`;
    const kl = e.klasse;
    const end = ending(kl, t.form || t.t, { entry: e, cas: t.cas, num: t.num });
    const head = D(e.head || `${e.mac}, ${e.genMac || ""}`);
    return `Kaart 1: ${head} → ${kl}e klasse${end && end.meaning ? `; -${end.end} = ${dot(end.meaning)}` : ""}. Hier: ${M().CASE_LABEL[t.cas]} ${t.num}.`;
  }

  function verbLine(t) {
    const KAART2 = {
      praes: "praesens: stam + (bindklinker i, e, u) + uitgang",
      imperf: "imperfectum: kenletters -ba- (amare, monere) of -eba- (tegere, audire, capere)",
      fs: "futurum simplex: kenletter -b- + bindklinker bij amare/monere; -e- (1ste p. enk. -a-) bij tegere, audire, capere",
      perf: "perfectum: perfectumstam (2e stamtijd) + -i, -isti, -it, -imus, -istis, -erunt",
      plqperf: "plusquamperfectum (had … + volt. deelw.): perfectumstam + -eram, -eras, -erat …; in de tekst staat het erbij",
    };
    const e = t.id && M().byId(t.id);
    let s = `Kaart 2: ${KAART2[t.tijd] || ""}.`;
    if (t.vox === "passief") s += " Passief: -(o)r, -ris, -tur, -mur, -mini, -ntur.";
    const r = M().analyse(t.form || t.t).find((x) => x.lemma === t.lemma && x.tijd === t.tijd && x.pers === t.pers && x.num === t.num);
    if (r && r.split) s += ` ${r.split.join("-")}.`;
    if (e) s += ` = ${M().determineVerb({ vox: t.vox, tijd: t.tijd, pers: t.pers, num: t.num, lemma: e.la })}`;
    return s;
  }

  // Dutch key word for a case/function (step 4).
  function keyWord(t, tokens) {
    const p = t.prep != null && tokens ? tokens[t.prep] : null;
    if (p) {
      const pe = p.id && M().byId(p.id);
      if (pe && pe.nl && pe.nl[t.cas]) {
        if (pe.la === "a" && t.rol === "handelend persoon") return "door";
        return pe.nl[t.cas][0];
      }
    }
    switch (t.fn) {
      case "BVB": return "van";
      case "MV": return "aan / voor";
      case "aanspreking": return "o …!";
      case "NWD": return "is / zijn …";
      case "BWB":
        return { middel: "met", wijze: "met / op", oorzaak: "door / uit", tijdstip: "in / op", tijdsduur: "gedurende", "handelend persoon": "door",
          begeleiding: "met", plaats: "in / op", richting: "naar", verwijdering: "van / uit", waarover: "over" }[t.rol] || "";
      default: return "";
    }
  }

  const hasPrepIn = (t, T) => t.prep != null && T[t.prep] && ["in", "sub"].includes(T[t.prep].lemma);
  // Which rule does a wrong case choice break? Returns { rule, line }.
  function caseMistake(t, chosen, T) {
    const e = t.id && M().byId(t.id);
    let rule = null;
    if (hasPrepIn(t, T)) rule = "R5";
    else if (t.rol === "handelend persoon") rule = "R8";
    else if (t.cas === "abl" && e && e.klasse === 2 && /e$/i.test(t.t)) rule = "R6";
    else if (chosen === "voc" && t.cas === "abl") rule = "R6";
    else if (t.cas === "abl" && t.prep == null) rule = "R7";
    else if (["nom", "acc"].includes(chosen) && ["nom", "acc"].includes(t.cas)) rule = "R1";
    return { rule, line: caseLine(t) };
  }
  function fnMistake(t, T) {
    let rule = null;
    if (hasPrepIn(t, T)) rule = "R5";
    else if (t.rol === "handelend persoon") rule = "R8";
    else if (t.cas === "abl" && t.prep == null && t.fn === "BWB") rule = "R7";
    else if (t.fn === "aanspreking" || (t.cas === "abl" && /e$/i.test(t.t))) rule = "R6";
    else if (t.fn === "O" || t.fn === "NWD") rule = "R1";
    return { rule, line: "Kaart 1, stap 2: " + CARD1_FN[t.cas] + "." };
  }

  function subjectPronoun(pers, num) {
    return { "1enk": "ik", "2enk": "jij", "3enk": "hij/zij", "1mv": "wij", "2mv": "jullie", "3mv": "zij" }[pers + num];
  }

  const rule = (id) => (VL.ruleById || {})[id] || null;

  VL.teach = { D, ENDINGS, ending, stemOf, caseLine, verbLine, keyWord, caseMistake, fnMistake, subjectPronoun, rule, CARD1_FN };
})();
