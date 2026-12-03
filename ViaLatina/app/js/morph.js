// Morphology engine: declension, conjugation (with school split points) and analysis.
// Pure functions over the lexicon; used by the app, the generators and tools/validate.js.
(function (root) {
  "use strict";
  const VL = (root.VL = root.VL || {});

  const MAC = { "ā": "a", "ē": "e", "ī": "i", "ō": "o", "ū": "u", "ȳ": "y", "Ā": "A", "Ē": "E", "Ī": "I", "Ō": "O", "Ū": "U" };
  const LONG = { a: "ā", e: "ē", i: "ī", o: "ō", u: "ū" };
  const SHORT = { "ā": "a", "ē": "e", "ī": "i", "ō": "o", "ū": "u" };
  const strip = (s) => (s == null ? s : String(s).replace(/[āēīōūȳĀĒĪŌŪ]/g, (c) => MAC[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const plain = (s) => strip(s).toLowerCase();
  const shortLast = (s) => {
    const i = s.length - 1;
    return SHORT[s[i]] ? s.slice(0, i) + SHORT[s[i]] : s;
  };
  const longLast = (s) => {
    const i = s.length - 1;
    return LONG[s[i]] ? s.slice(0, i) + LONG[s[i]] : s;
  };

  const CASES = ["nom", "acc", "gen", "dat", "abl", "voc"];
  const NUMS = ["enk", "mv"];
  const GENERA = ["m", "v", "o"];
  const TIJDEN = ["praes", "imperf", "fs", "perf"];
  const VOICES = ["actief", "passief"];
  const PERSONS = [[1, "enk"], [2, "enk"], [3, "enk"], [1, "mv"], [2, "mv"], [3, "mv"]];

  const CASE_LABEL = { nom: "nom.", acc: "acc.", gen: "gen.", dat: "dat.", abl: "abl.", voc: "voc." };
  const CASE_NAME = { nom: "nominatief", acc: "accusatief", gen: "genitief", dat: "datief", abl: "ablatief", voc: "vocatief" };
  const TIJD_LABEL = { praes: "praes.", imperf: "imperf.", fs: "F.S.", perf: "perf.", plqperf: "plqperf." }; // plqperf: only for glossed text words
  const TIJD_NAME = { praes: "praesens", imperf: "imperfectum", fs: "futurum simplex", perf: "perfectum" };
  const PERS_LABEL = { 1: "1ste", 2: "2de", 3: "3de" };
  const GENUS_LABEL = { m: "m.", v: "v.", o: "o.", "m/v": "m./v." };

  // ---------------------------------------------------------------------------
  // Lexicon access
  // ---------------------------------------------------------------------------
  let lexIndex = null;
  function buildLexIndex() {
    const all = (VL.lexicon || []).concat(VL.names || []);
    const byId = new Map();
    const byLa = new Map();
    all.forEach((e) => {
      byId.set(e.id, e);
      const keys = new Set([e.la, strip(e.mac || e.la)].concat(e.alts || []));
      keys.forEach((k) => {
        if (!byLa.has(k)) byLa.set(k, []);
        byLa.get(k).push(e);
      });
    });
    lexIndex = { all, byId, byLa };
    return lexIndex;
  }
  const lex = () => lexIndex || buildLexIndex();
  function byId(id) { return lex().byId.get(id) || null; }
  function byNr(nr) { return (VL.lexicon || []).find((e) => e.nr === nr) || null; }
  function candidates(la) { return lex().byLa.get(la) || []; }

  // ---------------------------------------------------------------------------
  // Nouns
  // ---------------------------------------------------------------------------
  const cell = (...xs) => xs.filter((x) => x != null);
  const emptyTable = () => ({ enk: {}, mv: {} });

  function declineNoun(e) {
    if (e.table) return normTable(e.table);
    const t = emptyTable();
    const set = (num, cas, forms) => { t[num][cas] = Array.isArray(forms) ? forms : cell(forms); };
    const mac = e.mac;
    const neut = e.genus === "o";
    if (e.la === "vis") {
      ["nom", "acc", "gen", "dat", "abl", "voc"].forEach((c, i) => set("enk", c, [["vīs"], ["vim"], [], [], ["vī"], ["vīs"]][i]));
      ["nom", "acc", "gen", "dat", "abl", "voc"].forEach((c, i) => set("mv", c, [["vīrēs"], ["vīrēs"], ["vīrium"], ["vīribus"], ["vīribus"], ["vīrēs"]][i]));
      return t;
    }
    if (e.la === "deus") {
      const sg = ["deus", "deum", "deī", "deō", "deō", "deus"];
      const pl = ["dī", "deōs", "deōrum", "dīs", "dīs", "dī"];
      CASES.forEach((c, i) => { set("enk", c, sg[i]); set("mv", c, pl[i]); });
      return t;
    }
    if (e.la === "domus") {
      // As the textbook teaches it: 3e klasse, with domō (abl. enk.), domōs (acc. mv.) and domōrum (gen. mv.)
      // borrowed from the 1e klasse.
      const sg = [["domus"], ["domum"], ["domūs"], ["domuī"], ["domō"], ["domus"]];
      const pl = [["domūs"], ["domōs"], ["domōrum"], ["domibus"], ["domibus"], ["domūs"]];
      CASES.forEach((c, i) => { set("enk", c, sg[i]); set("mv", c, pl[i]); });
      return t;
    }
    const g = e.genMac || "";
    if (e.klasse === 1) {
      if (/ae$/.test(g) || /ārum$/.test(g)) {
        const st = /ārum$/.test(g) ? g.slice(0, -4) : mac.slice(0, -1);
        CASES.forEach((c, i) => set("enk", c, [st + "a", st + "am", st + "ae", st + "ae", st + "ā", st + "a"][i]));
        CASES.forEach((c, i) => set("mv", c, [st + "ae", st + "ās", st + "ārum", st + "īs", st + "īs", st + "ae"][i]));
      } else {
        const st = /ōrum$/.test(g) ? g.slice(0, -4) : g.slice(0, -1);
        if (neut) {
          const nom = e.pl ? st + "um" : mac;
          CASES.forEach((c, i) => set("enk", c, [nom, nom, st + "ī", st + "ō", st + "ō", nom][i]));
          CASES.forEach((c, i) => set("mv", c, [st + "a", st + "a", st + "ōrum", st + "īs", st + "īs", st + "a"][i]));
        } else {
          let voc = mac;
          if (/ius$/.test(mac)) voc = longLast(st);
          else if (/us$/.test(mac)) voc = st + "e";
          CASES.forEach((c, i) => set("enk", c, [mac, st + "um", st + "ī", st + "ō", st + "ō", voc][i]));
          CASES.forEach((c, i) => set("mv", c, [st + "ī", st + "ōs", st + "ōrum", st + "īs", st + "īs", st + "ī"][i]));
        }
      }
    } else if (e.klasse === 2) {
      const st = e.pl ? g.replace(/i?um$/, "") : g.slice(0, -2);
      const istem = !!e.istem;
      const accSg = neut ? mac : st + "em";
      const ablSg = e.la === "mare" ? st + "ī" : st + "e";
      CASES.forEach((c, i) => set("enk", c, [mac, accSg, st + "is", st + "ī", ablSg, mac][i]));
      const nomPl = neut ? st + (istem ? "ia" : "a") : st + "ēs";
      CASES.forEach((c, i) => set("mv", c, [nomPl, nomPl, st + (istem ? "ium" : "um"), st + "ibus", st + "ibus", nomPl][i]));
    } else if (e.klasse === 3) {
      if (/ūs$/.test(g)) {
        const st = mac.slice(0, -2);
        CASES.forEach((c, i) => set("enk", c, [mac, st + "um", st + "ūs", st + "uī", st + "ū", mac][i]));
        CASES.forEach((c, i) => set("mv", c, [st + "ūs", st + "ūs", st + "uum", st + "ibus", st + "ibus", st + "ūs"][i]));
      } else {
        const st = mac.slice(0, -2);
        const gd = g; // reī / diēī
        CASES.forEach((c, i) => set("enk", c, [mac, st + "em", gd, gd, st + "ē", mac][i]));
        CASES.forEach((c, i) => set("mv", c, [st + "ēs", st + "ēs", st + "ērum", st + "ēbus", st + "ēbus", st + "ēs"][i]));
      }
    }
    if (e.pl) t.enk = {};
    if (e.sgOnly) t.mv = {};
    return t;
  }

  function normTable(tbl) {
    const t = emptyTable();
    NUMS.forEach((n) => CASES.forEach((c) => {
      const v = tbl[n] && tbl[n][c];
      t[n][c] = v == null ? [] : Array.isArray(v) ? v : [v];
    }));
    return t;
  }

  // ---------------------------------------------------------------------------
  // Adjectives (and adjective-like pronouns)
  // ---------------------------------------------------------------------------
  function declineAdj(e) {
    if (e.la === "omnes") {
      // omnēs is the plural of omnis: no singular forms.
      const t = declineAdj(byId("omnis") || Object.assign({}, e, { la: "omnis", mac: "omnis", f: "omnis", n: "omne", pl: false }));
      GENERA.forEach((g) => { t[g] = { enk: {}, mv: t[g].mv }; });
      return t;
    }
    const out = { m: emptyTable(), v: emptyTable(), o: emptyTable() };
    const put = (gen, num, arr) => CASES.forEach((c, i) => { out[gen][num][c] = arr[i] == null ? [] : Array.isArray(arr[i]) ? arr[i] : [arr[i]]; });
    if (e.klasse === 1 || e.adjLike) {
      const st = e.f.slice(0, -1); // bona -> bon, pulchra -> pulchr
      let vocM = /us$/.test(e.mac) ? st + "e" : e.mac;
      if (e.la === "meus") vocM = "mī";
      let genSg = [st + "ī", st + "ae", st + "ī"];
      let datSg = [st + "ō", st + "ae", st + "ō"];
      if (e.genIus || e.la === "alius" || e.la === "alter") {
        const gi = e.la === "alius" ? "alterīus" : st + "īus";
        genSg = [gi, gi, gi];
        const di = st + "ī";
        datSg = [di, di, di];
      }
      const nN = e.n;
      put("m", "enk", [e.mac, st + "um", genSg[0], datSg[0], st + "ō", vocM]);
      put("v", "enk", [e.f, st + "am", genSg[1], datSg[1], st + "ā", e.f]);
      put("o", "enk", [nN, nN, genSg[2], datSg[2], st + "ō", nN]);
      put("m", "mv", [st + "ī", st + "ōs", st + "ōrum", st + "īs", st + "īs", st + "ī"]);
      put("v", "mv", [st + "ae", st + "ās", st + "ārum", st + "īs", st + "īs", st + "ae"]);
      put("o", "mv", [st + "a", st + "a", st + "ōrum", st + "īs", st + "īs", st + "a"]);
    } else {
      const st = e.genMac.slice(0, -2); // fortis -> fort, atrōcis -> atrōc
      const consStem = e.la === "vetus" || e.la === "dives";
      const abl = consStem ? st + "e" : st + "ī";
      const genPl = consStem || e.la === "celer" ? st + "um" : st + "ium";
      const nPl = e.la === "vetus" ? st + "a" : e.la === "dives" ? null : st + "ia";
      put("m", "enk", [e.mac, st + "em", st + "is", st + "ī", abl, e.mac]);
      put("v", "enk", [e.f, st + "em", st + "is", st + "ī", abl, e.f]);
      put("o", "enk", [e.n, e.n, st + "is", st + "ī", abl, e.n]);
      put("m", "mv", [st + "ēs", st + "ēs", genPl, st + "ibus", st + "ibus", st + "ēs"]);
      put("v", "mv", [st + "ēs", st + "ēs", genPl, st + "ibus", st + "ibus", st + "ēs"]);
      put("o", "mv", [nPl, nPl, genPl, st + "ibus", st + "ibus", nPl]);
    }
    if (e.pl) GENERA.forEach((g) => { out[g].enk = {}; });
    return out;
  }

  // ---------------------------------------------------------------------------
  // Pronouns (tables)
  // ---------------------------------------------------------------------------
  const G3 = (m, v, o) => ({ m, v, o });
  function gtab(sgM, sgV, sgO, plM, plV, plO) {
    const mk = (a) => { const t = {}; CASES.forEach((c, i) => { t[c] = a[i] == null ? [] : Array.isArray(a[i]) ? a[i] : [a[i]]; }); return t; };
    return G3({ enk: mk(sgM), mv: mk(plM) }, { enk: mk(sgV), mv: mk(plV) }, { enk: mk(sgO), mv: mk(plO) });
  }
  const PRON = {
    ego: { enk: { nom: "ego", acc: "mē", gen: "meī", dat: "mihi", abl: "mē" } },
    tu: { enk: { nom: "tū", acc: "tē", gen: "tuī", dat: "tibi", abl: "tē", voc: "tū" } },
    nos: { mv: { nom: "nōs", acc: "nōs", gen: ["nostrī", "nostrum"], dat: "nōbīs", abl: "nōbīs" } },
    vos: { mv: { nom: "vōs", acc: "vōs", gen: ["vestrī", "vestrum"], dat: "vōbīs", abl: "vōbīs", voc: "vōs" } },
    se: { enk: { acc: "sē", gen: "suī", dat: "sibi", abl: "sē" }, mv: { acc: "sē", gen: "suī", dat: "sibi", abl: "sē" } },
    nemo: { enk: { nom: "nēmō", acc: "nēminem", gen: "nūllīus", dat: "nēminī", abl: "nūllō" } },
    nihil: { enk: { nom: "nihil", acc: "nihil", gen: "nūllīus reī", dat: "nūllī reī", abl: "nūllā rē" } },
  };
  const GPRON = {
    is: gtab(["is", "eum", "eius", "eī", "eō"], ["ea", "eam", "eius", "eī", "eā"], ["id", "id", "eius", "eī", "eō"],
      [["iī", "eī"], "eōs", "eōrum", ["eīs", "iīs"], ["eīs", "iīs"]], ["eae", "eās", "eārum", ["eīs", "iīs"], ["eīs", "iīs"]], ["ea", "ea", "eōrum", ["eīs", "iīs"], ["eīs", "iīs"]]),
    hic: gtab(["hic", "hunc", "huius", "huic", "hōc"], ["haec", "hanc", "huius", "huic", "hāc"], ["hoc", "hoc", "huius", "huic", "hōc"],
      ["hī", "hōs", "hōrum", "hīs", "hīs"], ["hae", "hās", "hārum", "hīs", "hīs"], ["haec", "haec", "hōrum", "hīs", "hīs"]),
    ille: gtab(["ille", "illum", "illīus", "illī", "illō"], ["illa", "illam", "illīus", "illī", "illā"], ["illud", "illud", "illīus", "illī", "illō"],
      ["illī", "illōs", "illōrum", "illīs", "illīs"], ["illae", "illās", "illārum", "illīs", "illīs"], ["illa", "illa", "illōrum", "illīs", "illīs"]),
    iste: gtab(["iste", "istum", "istīus", "istī", "istō"], ["ista", "istam", "istīus", "istī", "istā"], ["istud", "istud", "istīus", "istī", "istō"],
      ["istī", "istōs", "istōrum", "istīs", "istīs"], ["istae", "istās", "istārum", "istīs", "istīs"], ["ista", "ista", "istōrum", "istīs", "istīs"]),
    ipse: gtab(["ipse", "ipsum", "ipsīus", "ipsī", "ipsō"], ["ipsa", "ipsam", "ipsīus", "ipsī", "ipsā"], ["ipsum", "ipsum", "ipsīus", "ipsī", "ipsō"],
      ["ipsī", "ipsōs", "ipsōrum", "ipsīs", "ipsīs"], ["ipsae", "ipsās", "ipsārum", "ipsīs", "ipsīs"], ["ipsa", "ipsa", "ipsōrum", "ipsīs", "ipsīs"]),
    idem: gtab(["īdem", "eundem", "eiusdem", "eīdem", "eōdem"], ["eadem", "eandem", "eiusdem", "eīdem", "eādem"], ["idem", "idem", "eiusdem", "eīdem", "eōdem"],
      [["īdem", "eīdem", "iīdem"], "eōsdem", "eōrundem", ["eīsdem", "īsdem"], ["eīsdem", "īsdem"]], ["eaedem", "eāsdem", "eārundem", ["eīsdem", "īsdem"], ["eīsdem", "īsdem"]], ["eadem", "eadem", "eōrundem", ["eīsdem", "īsdem"], ["eīsdem", "īsdem"]]),
  };

  function pronounKey(e) {
    if (e.of) return e.of; // ii -> is
    return e.la;
  }

  function declinePronoun(e) {
    const k = pronounKey(e);
    if (GPRON[k]) return GPRON[k];
    if (PRON[k]) return normTable(PRON[k]);
    if (e.adjLike) return declineAdj(e);
    return null;
  }

  // decline(entry): nouns -> {enk:{cas:[forms]}, mv:{...}}; adjectives and gendered pronouns -> {m:{enk,mv}, v:..., o:...}
  function decline(e) {
    if (!e) return null;
    if (e.pos === "subst" || e.pos === "naam") return declineNoun(e);
    if (e.pos === "adj") return declineAdj(e);
    if (e.pos === "vnw") return declinePronoun(e);
    return null;
  }
  const isGendered = (t) => t && t.m && t.v && t.o;

  // ---------------------------------------------------------------------------
  // Verbs
  // ---------------------------------------------------------------------------
  const IRREG = {
    esse: {
      praes: ["sum", "es", "est", "sumus", "estis", "sunt"],
      imperf: ["eram", "erās", "erat", "erāmus", "erātis", "erant"],
      fs: ["erō", "eris", "erit", "erimus", "eritis", "erunt"],
    },
    posse: {
      praes: ["possum", "potes", "potest", "possumus", "potestis", "possunt"],
      imperf: ["poteram", "poterās", "poterat", "poterāmus", "poterātis", "poterant"],
      fs: ["poterō", "poteris", "poterit", "poterimus", "poteritis", "poterunt"],
    },
    prodesse: {
      praes: ["prōsum", "prōdes", "prōdest", "prōsumus", "prōdestis", "prōsunt"],
      imperf: ["prōderam", "prōderās", "prōderat", "prōderāmus", "prōderātis", "prōderant"],
      fs: ["prōderō", "prōderis", "prōderit", "prōderimus", "prōderitis", "prōderunt"],
    },
    ire: {
      praes: ["eō", "īs", "it", "īmus", "ītis", "eunt"],
      imperf: ["ībam", "ībās", "ībat", "ībāmus", "ībātis", "ībant"],
      fs: ["ībō", "ībis", "ībit", "ībimus", "ībitis", "ībunt"],
      perf: ["iī", "īstī", "iit", "iimus", "īstis", "iērunt"],
    },
    redire: {
      praes: ["redeō", "redīs", "redit", "redīmus", "redītis", "redeunt"],
      imperf: ["redībam", "redībās", "redībat", "redībāmus", "redībātis", "redībant"],
      fs: ["redībō", "redībis", "redībit", "redībimus", "redībitis", "redībunt"],
      perf: ["rediī", "redīstī", "rediit", "rediimus", "redīstis", "rediērunt"],
    },
    velle: {
      praes: ["volō", "vīs", "vult", "volumus", "vultis", "volunt"],
      imperf: ["volēbam", "volēbās", "volēbat", "volēbāmus", "volēbātis", "volēbant"],
      fs: ["volam", "volēs", "volet", "volēmus", "volētis", "volent"],
    },
    nolle: {
      praes: ["nōlō", "nōn vīs", "nōn vult", "nōlumus", "nōn vultis", "nōlunt"],
      imperf: ["nōlēbam", "nōlēbās", "nōlēbat", "nōlēbāmus", "nōlēbātis", "nōlēbant"],
      fs: ["nōlam", "nōlēs", "nōlet", "nōlēmus", "nōlētis", "nōlent"],
    },
    malle: {
      praes: ["mālō", "māvīs", "māvult", "mālumus", "māvultis", "mālunt"],
      imperf: ["mālēbam", "mālēbās", "mālēbat", "mālēbāmus", "mālēbātis", "mālēbant"],
      fs: ["mālam", "mālēs", "mālet", "mālēmus", "mālētis", "mālent"],
    },
    ferre: {
      praes: ["ferō", "fers", "fert", "ferimus", "fertis", "ferunt"],
      imperf: ["ferēbam", "ferēbās", "ferēbat", "ferēbāmus", "ferēbātis", "ferēbant"],
      fs: ["feram", "ferēs", "feret", "ferēmus", "ferētis", "ferent"],
      praes_p: ["feror", "ferris", "fertur", "ferimur", "feriminī", "feruntur"],
      imperf_p: ["ferēbar", "ferēbāris", "ferēbātur", "ferēbāmur", "ferēbāminī", "ferēbantur"],
      fs_p: ["ferar", "ferēris", "ferētur", "ferēmur", "ferēminī", "ferentur"],
    },
    inquit: { praes: [null, null, "inquit", null, null, "inquiunt"] },
  };
  IRREG.referre = {};
  Object.keys(IRREG.ferre).forEach((k) => { IRREG.referre[k] = IRREG.ferre[k].map((f) => "re" + f); });

  // Returns [{mac, form, split}] x6 or null. split = array of parts (plain) or null for irregulars.
  function conjugate(e, tijd, vox) {
    if (!e || e.pos !== "ww") return null;
    vox = vox || "actief";
    const P = vox === "passief";
    if (P && tijd === "perf") return null; // whitelist: perfectum actief only
    const mk = (parts) => {
      if (!parts) return null;
      const mac = parts.join("");
      return { mac, form: strip(mac), split: parts.map(strip) };
    };
    const mkIrr = (m) => (m ? { mac: m, form: strip(m), split: null } : null);

    // The perfectum is regular for every verb: perfectumstam + uitgang (grammar sheet: "studeren +
    // splitsen", amāv-it, cep-it), so fu-it, potu-it, tul-it, redi-ērunt split too. Contracted forms
    // of ire (īstī, redīstis) have no clean stem and stay whole.
    const PERF_END = ["ī", "istī", "it", "imus", "istis", "ērunt"];
    if (tijd === "perf") {
      if (IRREG[e.la] && IRREG[e.la].perf) {
        const ps = IRREG[e.la].perf[0].slice(0, -1); // iī -> i, rediī -> redi
        return IRREG[e.la].perf.map((m, k) => (m && m === ps + PERF_END[k] ? mk([ps, PERF_END[k]]) : mkIrr(m)));
      }
      if (e.model === "onregelmatig" && e.perf) {
        const ps = e.perf.slice(0, -1);
        return PERF_END.map((x) => mk([ps, x]));
      }
      if (e.impers) return [null, null, mk([e.perf.slice(0, -2), "it"]), null, null, null];
      if (!e.perf) return null;
      const ps = e.perf.slice(0, -1); // amāvī -> amāv
      return [["ī"], ["istī"], ["it"], ["imus"], ["istis"], ["ērunt"]].map((x) => mk([ps].concat(x)));
    }
    if (e.model === "onregelmatig") {
      const tbl = IRREG[e.la];
      if (!tbl) return null;
      const arr = tbl[tijd + (P ? "_p" : "")];
      return arr ? arr.map(mkIrr) : null;
    }
    const inf = e.mac;
    let rows;
    if (e.model === "amare" || e.model === "monere") {
      const S = inf.slice(0, -2); // amā, monē, da
      const s = shortLast(S);
      const S1 = e.model === "amare" ? S.slice(0, -1) : s; // am / mone
      if (tijd === "praes") {
        rows = P
          ? [e.shortStem ? null : [S1, "or"], [S, "ris"], [S, "tur"], [S, "mur"], [S, "minī"], [s, "ntur"]] // dare: no *dor
          : [[S1, "ō"], [e.shortStem ? longLast(S) : S, "s"], [s, "t"], [S, "mus"], [S, "tis"], [s, "nt"]];
      } else if (tijd === "imperf") {
        rows = P
          ? [[S, "ba", "r"], [S, "bā", "ris"], [S, "bā", "tur"], [S, "bā", "mur"], [S, "bā", "minī"], [S, "ba", "ntur"]]
          : [[S, "ba", "m"], [S, "bā", "s"], [S, "ba", "t"], [S, "bā", "mus"], [S, "bā", "tis"], [S, "ba", "nt"]];
      } else if (tijd === "fs") {
        rows = P
          ? [[S, "b", "or"], [S, "b", "e", "ris"], [S, "b", "i", "tur"], [S, "b", "i", "mur"], [S, "b", "i", "minī"], [S, "b", "u", "ntur"]]
          : [[S, "b", "ō"], [S, "b", "i", "s"], [S, "b", "i", "t"], [S, "b", "i", "mus"], [S, "b", "i", "tis"], [S, "b", "u", "nt"]];
      }
    } else {
      // tegere, audire, capere
      let S, Si, imp, fut;
      if (e.model === "tegere") { S = inf.slice(0, -3); Si = S; imp = [S]; fut = [S]; }
      else if (e.model === "audire") { S = inf.slice(0, -2); Si = shortLast(S); imp = [Si]; fut = [Si]; }
      else { S = inf.slice(0, -3); Si = S + "i"; imp = [Si]; fut = [Si]; } // capere: stem capi-
      if (tijd === "praes") {
        if (e.model === "tegere") {
          rows = P
            ? [[S, "or"], [S, "e", "ris"], [S, "i", "tur"], [S, "i", "mur"], [S, "i", "minī"], [S, "u", "ntur"]]
            : [[S, "ō"], [S, "i", "s"], [S, "i", "t"], [S, "i", "mus"], [S, "i", "tis"], [S, "u", "nt"]];
        } else if (e.model === "audire") {
          rows = P
            ? [[Si, "or"], [S, "ris"], [S, "tur"], [S, "mur"], [S, "minī"], [Si, "u", "ntur"]]
            : [[Si, "ō"], [S, "s"], [Si, "t"], [S, "mus"], [S, "tis"], [Si, "u", "nt"]];
        } else {
          rows = P
            ? [[Si, "or"], [S + "e", "ris"], [Si, "tur"], [Si, "mur"], [Si, "minī"], [Si, "u", "ntur"]]
            : [[Si, "ō"], [Si, "s"], [Si, "t"], [Si, "mus"], [Si, "tis"], [Si, "u", "nt"]];
        }
      } else if (tijd === "imperf") {
        rows = (P ? [["ēba", "r"], ["ēbā", "ris"], ["ēbā", "tur"], ["ēbā", "mur"], ["ēbā", "minī"], ["ēba", "ntur"]]
          : [["ēba", "m"], ["ēbā", "s"], ["ēba", "t"], ["ēbā", "mus"], ["ēbā", "tis"], ["ēba", "nt"]]).map((x) => imp.concat(x));
      } else if (tijd === "fs") {
        rows = (P ? [["a", "r"], ["ē", "ris"], ["ē", "tur"], ["ē", "mur"], ["ē", "minī"], ["e", "ntur"]]
          : [["a", "m"], ["ē", "s"], ["e", "t"], ["ē", "mus"], ["ē", "tis"], ["e", "nt"]]).map((x) => fut.concat(x));
      }
    }
    if (!rows) return null;
    let out = rows.map(mk);
    if (e.impers) out = out.map((x, i) => (i === 2 || i === 5 ? x : null));
    return out;
  }

  function infinitive(e) { return e && e.pos === "ww" && !e.defect ? { mac: e.mac, form: strip(e.mac) } : null; }
  function canPassive(e) { return e && e.pos === "ww" && (!e.noPass || e.la === "ferre" || e.la === "referre"); }

  // ---------------------------------------------------------------------------
  // All forms of an entry with their tags
  // ---------------------------------------------------------------------------
  function formsOf(e) {
    const out = [];
    const base = { id: e.id, nr: e.nr, lemma: e.la, pos: e.pos };
    if (e.pos === "ww") {
      TIJDEN.forEach((tijd) => VOICES.forEach((vox) => {
        if (vox === "passief" && !canPassive(e)) return; // no *audeor, *dormior, *venior
        const rows = conjugate(e, tijd, vox);
        if (!rows) return;
        rows.forEach((r, i) => {
          if (!r) return;
          out.push(Object.assign({}, base, { mac: r.mac, form: r.form, split: r.split, pers: PERSONS[i][0], num: PERSONS[i][1], tijd, vox }));
        });
      }));
      const inf = infinitive(e);
      if (inf) out.push(Object.assign({}, base, { mac: inf.mac, form: inf.form, inf: true }));
      return out;
    }
    const t = decline(e);
    if (t) {
      if (isGendered(t)) {
        GENERA.forEach((g) => NUMS.forEach((n) => CASES.forEach((c) => (t[g][n][c] || []).forEach((m) => {
          out.push(Object.assign({}, base, { mac: m, form: strip(m), cas: c, num: n, genus: g }));
        }))));
      } else {
        NUMS.forEach((n) => CASES.forEach((c) => (t[n][c] || []).forEach((m) => {
          out.push(Object.assign({}, base, { mac: m, form: strip(m), cas: c, num: n, genus: e.genus || null }));
        })));
      }
      return out;
    }
    // indeclinables
    [e.mac].concat(e.alts || []).forEach((m) => out.push(Object.assign({}, base, { mac: m, form: strip(m) })));
    return out;
  }

  let formIndex = null;
  function buildFormIndex() {
    formIndex = new Map();
    lex().all.forEach((e) => {
      if (e.pos === "uitdr") return;
      formsOf(e).forEach((f) => {
        const k = plain(f.form);
        if (!formIndex.has(k)) formIndex.set(k, []);
        formIndex.get(k).push(f);
      });
    });
    return formIndex;
  }

  // analyse(form): every reading of a form across the lexicon.
  function analyse(form) {
    const idx = formIndex || buildFormIndex();
    const k = plain(String(form).replace(/[.,;:!?'"“”‘’()]/g, ""));
    let res = (idx.get(k) || []).slice();
    // mēcum, tēcum, sēcum, nōbīscum, vōbīscum: the pronoun in the ablative + cum.
    const enc = !res.length && k.match(/^(me|te|se|nobis|vobis)cum$/);
    if (enc) res = (idx.get(enc[1]) || []).filter((r) => r.cas === "abl").map((r) => Object.assign({}, r, { enclitic: "cum" }));
    // Deduplicate identical readings (e.g. is#73 / is#85 share forms; keep both lemmas but not dupes).
    const seen = new Set();
    return res.filter((r) => {
      const key = [r.id, r.cas, r.num, r.genus, r.pers, r.tijd, r.vox, r.inf].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // Does entry e produce `form` with the given tags? Tags that are absent are not checked.
  function produces(e, form, tags) {
    const k = plain(form);
    return formsOf(e).some((f) => {
      if (plain(f.form) !== k) return false;
      if (tags.inf) return !!f.inf;
      for (const key of ["cas", "num", "pers", "tijd", "vox"]) {
        if (tags[key] != null && f[key] != null && String(tags[key]) !== String(f[key])) return false;
        if (tags[key] != null && f[key] == null && e.pos !== "voorz") return false;
      }
      if (tags.genus && f.genus && !genusMatch(tags.genus, f.genus)) return false;
      return true;
    });
  }
  const genusMatch = (a, b) => a === b || a === "m/v" && (b === "m" || b === "v") || b === "m/v" && (a === "m" || a === "v");

  // ---------------------------------------------------------------------------
  // Labels
  // ---------------------------------------------------------------------------
  function determineVerb(r) {
    if (r.inf) return `infinitief praes. (${r.lemma})`;
    return `${r.vox} ind. ${TIJD_LABEL[r.tijd]} ${PERS_LABEL[r.pers]} p. ${r.num}.` + (r.lemma ? ` (${r.lemma})` : "");
  }
  function caseLabel(r) { return `${CASE_LABEL[r.cas]} ${r.num}.` + (r.genus && r.pos !== "subst" ? ` ${GENUS_LABEL[r.genus]}` : ""); }
  function splitLabel(form) {
    const rs = analyse(form).filter((r) => r.split);
    return rs.length ? rs[0].split.join("-") : null;
  }

  VL.morph = {
    strip, plain, CASES, NUMS, GENERA, TIJDEN, VOICES, PERSONS,
    CASE_LABEL, CASE_NAME, TIJD_LABEL, TIJD_NAME, PERS_LABEL, GENUS_LABEL,
    byId, byNr, candidates, decline, isGendered, conjugate, infinitive, canPassive, formsOf, analyse, produces,
    genusMatch, determineVerb, caseLabel, splitLabel,
    reset() { lexIndex = null; formIndex = null; },
  };
})(typeof window !== "undefined" ? window : globalThis);
