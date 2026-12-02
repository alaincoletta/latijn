#!/usr/bin/env node
// Content report: sentences and exercise items per rule and per Caput.
// Run: node tools/report.js
"use strict";
const { load } = require("./load");
const VL = load();
VL.u.seed("report");
const RULES = Array.from({ length: 12 }, (_, i) => "R" + (i + 1));
const capOfItem = (it) => {
  if (it.type === "T1") return VL.bank.get(it.key).cap;
  if (it.s) return it.s.cap;
  if (it.tx) return it.tx.cap;
  const e = it.e || it.noun || (it.word && VL.morph.byId(it.word));
  if (e && e.sec) return +e.sec[0];
  return "-";
};
const perType = {};
const perRule = Object.fromEntries(RULES.map((r) => [r, 0]));
const perCap = { 1: 0, 2: 0, 3: 0, "-": 0 };
let total = 0;
Object.keys(VL.ex.types).forEach((t) => {
  const keys = VL.u.uniq(VL.ex.keys(t, { withTexts: true }).concat(t === "T1" ? VL.bank.all().map((s) => s.id) : []));
  let n = 0;
  keys.forEach((k) => {
    const it = VL.ex.make(t, k);
    if (!it) return;
    n++;
    total++;
    (it.rules || []).forEach((r) => { if (perRule[r] != null) perRule[r]++; });
    perCap[capOfItem(it)] = (perCap[capOfItem(it)] || 0) + 1;
  });
  perType[t] = n;
});
const bank = VL.bank.all();
const sRule = Object.fromEntries(RULES.map((r) => [r, bank.filter((s) => s.rules.includes(r)).length]));
const sCap = [1, 2, 3].map((c) => bank.filter((s) => s.cap === c).length);
console.log(`Sentences: ${bank.length} (Caput 1: ${sCap[0]}, Caput 2: ${sCap[1]}, Caput 3: ${sCap[2]}; texts: ${bank.filter((s) => s.text).length})`);
console.log("Sentences per rule: " + RULES.map((r) => `${r} ${sRule[r]}`).join(", "));
console.log(`Exercise items (distinct, all types): ${total}`);
console.log("Items per type: " + Object.entries(perType).map(([t, n]) => `${t} ${n}`).join(", "));
console.log("Items per rule: " + RULES.map((r) => `${r} ${perRule[r]}`).join(", "));
console.log(`Items per Caput: Caput 1 ${perCap[1]}, Caput 2 ${perCap[2]}, Caput 3 ${perCap[3]}, not tied to a Caput ${perCap["-"]}`);
