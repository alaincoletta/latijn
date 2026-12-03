#!/usr/bin/env node
// Engine check (SPEC section 7): morph.js reproduces every table on cards 1 to 3 of
// werkboek.html, the answer keys of exercises A, B, D, E1 and F2, and the school splits.
// Run: node tools/morph.test.js
"use strict";
const { load } = require("./load");
const VL = load();
const M = VL.morph;
const S = VL.seeds;

let pass = 0, fail = 0;
const failures = [];
function ok(cond, msg) {
  if (cond) pass++;
  else { fail++; failures.push(msg); }
}
const readings = (form, lemma) => M.analyse(form).filter((r) => !lemma || r.lemma === lemma);
function hasCase(form, lemma, cas, num, genus) {
  const rs = readings(form, lemma);
  ok(rs.some((r) => r.cas === cas && r.num === num && (!genus || r.genus === genus)),
    `${form} (${lemma}) should be ${cas}. ${num}.${genus ? " " + genus : ""}; got ${rs.map(M.caseLabel).join(", ") || "nothing"}`);
}
function hasSplit(split, lemma, tijd, vox, pers, num) {
  const form = split.replace(/-/g, "");
  const rs = readings(form, lemma).filter((r) => r.tijd === tijd && r.vox === vox && (!pers || r.pers === pers) && (!num || r.num === num));
  ok(rs.length > 0, `${split}: no ${vox} ${tijd} reading of ${lemma}`);
  ok(rs.some((r) => r.split && r.split.join("-") === split), `${split}: engine splits it as ${rs.map((r) => r.split && r.split.join("-")).join(", ")}`);
}

// --- Card 1: ending -> case ------------------------------------------------------------
const card1 = [
  ["rosa", "rosa", "nom", "enk"], ["rosa", "rosa", "abl", "enk"], ["dona", "donum", "nom", "mv"], ["dona", "donum", "acc", "mv"],
  ["corpora", "corpus", "nom", "mv"], ["corpora", "corpus", "acc", "mv"], ["fortia", "fortis", "nom", "mv", "o"], ["fortia", "fortis", "acc", "mv", "o"],
  ["rosae", "rosa", "gen", "enk"], ["rosae", "rosa", "dat", "enk"], ["rosae", "rosa", "nom", "mv"],
  ["rosam", "rosa", "acc", "enk"], ["rosas", "rosa", "acc", "mv"],
  ["avus", "avus", "nom", "enk"], ["corpus", "corpus", "nom", "enk"], ["corpus", "corpus", "acc", "enk"], ["litus", "litus", "acc", "enk"],
  ["scelus", "scelus", "nom", "enk"], ["tempus", "tempus", "acc", "enk"],
  ["avum", "avus", "acc", "enk"], ["donum", "donum", "nom", "enk"], ["donum", "donum", "acc", "enk"], ["ducum", "dux", "gen", "mv"],
  ["matrum", "mater", "gen", "mv"], ["corporum", "corpus", "gen", "mv"], ["fortium", "fortis", "gen", "mv"], ["fructum", "fructus", "acc", "enk"],
  ["fructuum", "fructus", "gen", "mv"],
  ["avi", "avus", "gen", "enk"], ["avi", "avus", "nom", "mv"], ["doni", "donum", "gen", "enk"], ["duci", "dux", "dat", "enk"],
  ["matri", "mater", "dat", "enk"], ["forti", "fortis", "abl", "enk"], ["fructui", "fructus", "dat", "enk"], ["rei", "res", "gen", "enk"], ["rei", "res", "dat", "enk"],
  ["avo", "avus", "dat", "enk"], ["avo", "avus", "abl", "enk"], ["dono", "donum", "abl", "enk"], ["avos", "avus", "acc", "mv"],
  ["rosarum", "rosa", "gen", "mv"], ["avorum", "avus", "gen", "mv"], ["rerum", "res", "gen", "mv"],
  ["avis", "avus", "dat", "mv"], ["rosis", "rosa", "abl", "mv"], ["donis", "donum", "dat", "mv"], ["ducis", "dux", "gen", "enk"], ["matris", "mater", "gen", "enk"],
  ["corporis", "corpus", "gen", "enk"], ["civis", "civis", "nom", "enk"], ["hostis", "hostis", "nom", "enk"], ["fortis", "fortis", "nom", "enk", "m"],
  ["domine", "dominus", "voc", "enk"], ["duce", "dux", "abl", "enk"], ["matre", "mater", "abl", "enk"], ["corpore", "corpus", "abl", "enk"],
  ["forte", "fortis", "nom", "enk", "o"], ["forte", "fortis", "acc", "enk", "o"], ["re", "res", "abl", "enk"], ["die", "dies", "abl", "enk"],
  ["ducem", "dux", "acc", "enk"], ["matrem", "mater", "acc", "enk"], ["rem", "res", "acc", "enk"], ["diem", "dies", "acc", "enk"],
  ["duces", "dux", "nom", "mv"], ["matres", "mater", "acc", "mv"], ["res", "res", "nom", "enk"], ["res", "res", "nom", "mv"], ["dies", "dies", "acc", "mv"],
  ["ducibus", "dux", "dat", "mv"], ["fructibus", "fructus", "abl", "mv"], ["rebus", "res", "abl", "mv"],
  ["fructu", "fructus", "abl", "enk"], ["manu", "manus", "abl", "enk"],
];
card1.forEach(([f, l, c, n, g]) => hasCase(f, l, c, n, g));

// The section 7 check: fructus = nom. enk., gen. enk., nom. mv., acc. mv. (and nothing else).
const fr = readings("fructus", "fructus").map((r) => `${r.cas}.${r.num}`).sort();
ok(JSON.stringify(fr) === JSON.stringify(["acc.mv", "gen.enk", "nom.enk", "nom.mv", "voc.enk", "voc.mv"].filter((x) => !x.startsWith("voc")).concat(fr.filter((x) => x.startsWith("voc"))).sort()),
  `fructus readings: ${fr.join(", ")}`);
["nom.enk", "gen.enk", "nom.mv", "acc.mv"].forEach((x) => ok(fr.includes(x), `fructus lacks ${x}`));
// rosae = gen. enk., dat. enk., nom. mv.
const ro = readings("rosae", "rosa").map((r) => `${r.cas}.${r.num}`).filter((x) => !x.startsWith("voc")).sort();
ok(JSON.stringify(ro) === JSON.stringify(["dat.enk", "gen.enk", "nom.mv"]), `rosae readings: ${ro.join(", ")}`);

// --- Card 2: verbs with splits ---------------------------------------------------------
[
  ["ama-t", "amare", "praes", "actief"], ["mone-t", "monere", "praes", "actief"], ["teg-i-t", "tegere", "praes", "actief"],
  ["audi-t", "audire", "praes", "actief"], ["teg-u-nt", "tegere", "praes", "actief"], ["audi-u-nt", "audire", "praes", "actief"],
  ["ama-ba-t", "amare", "imperf", "actief"], ["mone-ba-t", "monere", "imperf", "actief"], ["teg-eba-t", "tegere", "imperf", "actief"],
  ["audi-eba-t", "audire", "imperf", "actief"], ["ama-b-o", "amare", "fs", "actief"], ["ama-b-i-t", "amare", "fs", "actief"],
  ["mone-b-u-nt", "monere", "fs", "actief"], ["teg-a-m", "tegere", "fs", "actief"], ["teg-e-s", "tegere", "fs", "actief"],
  ["teg-e-t", "tegere", "fs", "actief"], ["audi-e-mus", "audire", "fs", "actief"], ["capi-e-nt", "capere", "fs", "actief"],
  ["amav-it", "amare", "perf", "actief"], ["monu-it", "monere", "perf", "actief"], ["tex-it", "tegere", "perf", "actief"],
  ["cep-erunt", "capere", "perf", "actief"], ["ama-tur", "amare", "praes", "passief"], ["ama-ba-tur", "amare", "imperf", "passief"],
  ["ama-b-i-tur", "amare", "fs", "passief"], ["teg-u-ntur", "tegere", "praes", "passief"],
  // SPEC section 4 splitting examples
  ["mone-ba-t", "monere", "imperf", "actief"], ["porta-b-i-tur", "portare", "fs", "passief"], ["mane-b-u-nt", "manere", "fs", "actief"],
  ["duc-u-ntur", "ducere", "praes", "passief"], ["dormi-a-m", "dormire", "fs", "actief"], ["rapi-eba-tis", "rapere", "imperf", "actief"],
  ["capi-u-ntur", "capere", "praes", "passief"], ["faci-t", "facere", "praes", "actief"], ["am-or", "amare", "praes", "passief"], ["teg-or", "tegere", "praes", "passief"],
  ["ama-b-or", "amare", "fs", "passief"], ["capi-eba-m", "capere", "imperf", "actief"], ["teg-e-ris", "tegere", "praes", "passief"],
].forEach(([sp, l, t, v]) => hasSplit(sp, l, t, v));
// viv-e-t: vivere is not in the lexicon; check with an ad-hoc tegere-type entry.
const viv = M.conjugate({ pos: "ww", la: "vivere", mac: "vīvere", model: "tegere" }, "fs", "actief");
ok(viv[2].split.join("-") === "viv-e-t", `viv-e-t: got ${viv[2].split.join("-")}`);

const esseRows = {
  esse: { praes: "sum es est sumus estis sunt", imperf: "eram eras erat eramus eratis erant", fs: "ero eris erit erimus eritis erunt", perf: "fui fuisti fuit fuimus fuistis fuerunt" },
  posse: { praes: "possum potes potest possumus potestis possunt", imperf: "poteram poteras poterat poteramus poteratis poterant", fs: "potero poteris poterit poterimus poteritis poterunt", perf: "potui potuisti potuit potuimus potuistis potuerunt" },
  ire: { praes: "eo is it imus itis eunt", imperf: "ibam ibas ibat", fs: "ibo ibis ibit", perf: "ii isti iit iimus istis ierunt" },
};
for (const [la, t] of Object.entries(esseRows)) {
  const e = M.byId(la);
  for (const [tijd, s] of Object.entries(t)) {
    const got = M.conjugate(e, tijd, "actief").map((x) => x.form);
    s.split(" ").forEach((f, i) => ok(got[i] === f, `${la} ${tijd} ${i + 1}: expected ${f}, got ${got[i]}`));
    if (tijd === "perf") continue; // the perfectum is regular: fu-it, potu-it, i-it (below)
    ok(M.conjugate(e, tijd, "actief").every((x) => x.split === null), `${la} ${tijd}: forms of esse/posse/ire are not split`);
  }
}

// Perfectum of irregular verbs: perfectumstam + uitgang; contracted forms of ire stay whole.
[["esse", 2, "fu-it"], ["posse", 5, "potu-erunt"], ["ferre", 2, "tul-it"], ["ire", 2, "i-it"], ["redire", 5, "redi-erunt"]].forEach(([la, k, want]) => {
  const r = M.conjugate(M.byId(la), "perf", "actief")[k];
  ok(r.split && r.split.join("-") === want, `${la} perf ${k + 1}: expected ${want}, got ${r.split && r.split.join("-")}`);
});
ok(M.conjugate(M.byId("ire"), "perf", "actief")[1].split === null, "isti (contracted) is not split");

// --- Card 3: is, ea, id and the reflexive --------------------------------------------
const isT = M.decline(M.byId("is#73"));
const card3 = {
  "m.enk": "is eum eius ei eo", "v.enk": "ea eam eius ei ea", "o.enk": "id id eius ei eo",
  "m.mv": "ii eos eorum eis eis", "v.mv": "eae eas earum eis eis", "o.mv": "ea ea eorum eis eis",
};
for (const [k, s] of Object.entries(card3)) {
  const [g, n] = k.split(".");
  ["nom", "acc", "gen", "dat", "abl"].forEach((c, i) => ok(isT[g][n][c].map(M.strip).includes(s.split(" ")[i]), `is ${k} ${c}: expected ${s.split(" ")[i]}, got ${isT[g][n][c]}`));
}
ok(isT.m.mv.nom.map(M.strip).includes("ei") && isT.m.mv.dat.map(M.strip).includes("iis"), "is: variants ei (nom. mv.) and iis (dat./abl. mv.)");
["se", "sui", "sibi"].forEach((f) => ok(readings(f, "se").length > 0, `${f} is a form of se`));
["suus", "sua", "suum"].forEach((f) => ok(readings(f, "suus").some((r) => r.cas === "nom"), `${f} is a nominative of suus`));
["ipse", "ipsa", "ipsum"].forEach((f) => ok(readings(f, "ipse").some((r) => r.cas === "nom"), `${f} is a nominative of ipse`));

// --- Irregular tables from the word list ----------------------------------------------
const tblCheck = (id, num, s) => {
  const t = M.decline(M.byId(id));
  ["nom", "acc", "gen", "dat", "abl"].forEach((c, i) => {
    const exp = s.split(",")[i].trim();
    const got = (t[num][c] || []).map(M.strip);
    ok(exp === "-" ? got.length === 0 : got.includes(exp), `${id} ${num} ${c}: expected ${exp}, got ${got}`);
  });
};
tblCheck("deus", "mv", "di, deos, deorum, dis, dis");
tblCheck("nemo", "enk", "nemo, neminem, nullius, nemini, nullo");
tblCheck("nihil", "enk", "nihil, nihil, nullius rei, nulli rei, nulla re");
tblCheck("vis", "enk", "vis, vim, -, -, vi");
tblCheck("vis", "mv", "vires, vires, virium, viribus, viribus");
tblCheck("vir", "enk", "vir, virum, viri, viro, viro");
tblCheck("vir", "mv", "viri, viros, virorum, viris, viris");

// --- Exercise A: stamtijden -> infinitive ---------------------------------------------
S.A.forEach(([, items]) => items.forEach(([form, inf]) => {
  const rs = M.analyse(form).filter((r) => r.lemma === inf && r.tijd === "perf" && r.pers === 1 && r.num === "enk");
  const e = M.candidates(inf).find((x) => x.pos === "ww");
  const isSup = e && e.sup && M.strip(e.sup) === form;
  ok(rs.length > 0 || isSup, `A: ${form} should be the perfect or supine of ${inf}`);
}));

// --- Exercise B: genitive and genus ---------------------------------------------------
S.B.forEach(([, items]) => items.forEach(([la, gen, genus]) => {
  const e = M.candidates(la).find((x) => x.pos === "subst" || x.pos === "adj");
  ok(!!e, `B: ${la} missing from lexicon`);
  if (!e) return;
  ok(e.gen === gen, `B: ${la} gen ${e.gen} != ${gen}`);
  if (genus !== "—") ok(M.GENUS_LABEL[e.genus] === genus, `B: ${la} genus ${e.genus} != ${genus}`);
  const t = M.decline(e);
  const g = M.isGendered(t) ? t.m.enk.gen : t.enk.gen;
  ok(g.map(M.strip).includes(gen), `B: engine genitive of ${la} is ${g}`);
}));

// --- Exercise D: case + number of the bold word ----------------------------------------
S.D.forEach(([, items]) => items.forEach(([sent, cn]) => {
  const bold = sent.match(/<b>(.*?)<\/b>/)[1];
  const [cas, num] = cn.replace(/\./g, "").split(" ");
  ok(M.analyse(bold).some((r) => r.cas === cas && r.num === num), `D: ${bold} should be ${cn}; got ${M.analyse(bold).map(M.caseLabel)}`);
}));

// --- Exercise E1: determinations and splits --------------------------------------------
S.E1.forEach(([form, det, split]) => {
  const rs = M.analyse(form).map((r) => r.tijd ? M.determineVerb(r) : "");
  ok(rs.includes(det), `E1: ${form} should be "${det}"; got ${rs.join(" | ")}`);
  if (split !== "—") ok(M.analyse(form).some((r) => r.split && r.split.join("-") === split), `E1: ${form} split ${split}; got ${M.analyse(form).map((r) => r.split && r.split.join("-"))}`);
});

// --- Exercise E2: every option is a real form -------------------------------------------
S.E2.forEach(([, opts]) => opts.forEach((f) => ok(M.analyse(f).some((r) => r.tijd), `E2: ${f} is not a verb form`)));

// --- Exercise F2: forms of is, ea, id ---------------------------------------------------
S.F2.forEach(([form, label]) => {
  const toks = label.replace(/\./g, "").split(/[ (]/);
  const cas = toks[0], num = toks.find((t) => t === "enk" || t === "mv");
  ok(M.analyse(form).some((r) => r.lemma === "is" && r.cas === cas && r.num === num), `F2: ${form} should include ${cas} ${num}`);
});

console.log(`morph: ${pass} checks passed, ${fail} failed`);
if (fail) { failures.slice(0, 60).forEach((f) => console.log("  ✗ " + f)); process.exit(1); }
