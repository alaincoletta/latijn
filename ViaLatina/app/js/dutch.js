// Dutch verb phrases for the drills ("zij zullen blijven", "hij werd gezien"), built from the
// lexicon field nlv: inf | ik | hij | ovt enk | ovt mv | voltooid deelwoord | hulpww | wij.
(function (root) {
  "use strict";
  const VL = (root.VL = root.VL || {});
  const PRON = { "1enk": "ik", "2enk": "jij", "3enk": "hij", "1mv": "wij", "2mv": "jullie", "3mv": "zij" };
  const sp = (s) => s.replace(/\*/g, " ");
  const noStar = (s) => s.replace(/\*/g, "");

  function parts(e) {
    if (!e || !e.nlv) return null;
    const p = e.nlv.split("|");
    return { inf: p[0], ik: p[1], hij: p[2], ovt: p[3], ovtmv: p[4], vd: p[5], aux: p[6], wij: p[7] || p[0] };
  }
  function jij(hij) {
    const m = hij.match(/^(\S+)(.*)$/);
    const map = { is: "bent", heeft: "hebt", kan: "kunt", wil: "wilt", zal: "zult" };
    return map[m[1]] ? map[m[1]] + m[2] : hij;
  }
  const ZULLEN = { "1enk": "zal", "2enk": "zult", "3enk": "zal", "1mv": "zullen", "2mv": "zullen", "3mv": "zullen" };
  const WORDEN = { "1enk": "word", "2enk": "wordt", "3enk": "wordt", "1mv": "worden", "2mv": "worden", "3mv": "worden" };
  const AUX = {
    hebben: { "1enk": "heb", "2enk": "hebt", "3enk": "heeft", "1mv": "hebben", "2mv": "hebben", "3mv": "hebben" },
    zijn: { "1enk": "ben", "2enk": "bent", "3enk": "is", "1mv": "zijn", "2mv": "zijn", "3mv": "zijn" },
  };

  // tijd: praes | imperf | fs | perf (perf -> VTT unless opts.ovt). Returns "zij zullen blijven".
  function verb(e, tijd, vox, pers, num, opts) {
    const p = parts(e);
    if (!p) return null;
    const k = pers + num;
    const subj = PRON[k];
    opts = opts || {};
    let v;
    if (vox === "passief") {
      if (tijd === "praes") v = `${WORDEN[k]} ${noStar(p.vd)}`;
      else if (tijd === "imperf") v = `${num === "enk" ? "werd" : "werden"} ${noStar(p.vd)}`;
      else if (tijd === "fs") v = `${ZULLEN[k]} ${noStar(p.vd)} worden`;
      else return null;
    } else if (tijd === "praes") {
      v = num === "mv" ? sp(p.wij) : pers === 1 ? sp(p.ik) : pers === 2 ? jij(sp(p.hij)) : sp(p.hij);
    } else if (tijd === "imperf" || (tijd === "perf" && opts.ovt)) {
      v = sp(num === "enk" ? p.ovt : p.ovtmv);
    } else if (tijd === "fs") {
      v = `${ZULLEN[k]} ${noStar(p.inf)}`;
    } else if (tijd === "perf") {
      v = `${AUX[p.aux][k]} ${noStar(p.vd)}`;
    }
    return `${opts.subject || subj} ${v}`;
  }

  VL.dutch = { verb, parts, PRON };
})(typeof window !== "undefined" ? window : globalThis);
