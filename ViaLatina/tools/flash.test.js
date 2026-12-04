// Tests for the flashcard memory (js/flash.js). Run: node ViaLatina/tools/flash.test.js
const { load } = require("./load");
const VL = load();
const F = VL.flash;
const add = VL.u.addDays;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log("  ✗ " + m); } };
const T = "2026-12-01";
const gap = (c, day) => Math.round((new Date(c.due + "T12:00:00") - new Date(day + "T12:00:00")) / 864e5);

// Right every time: 1, 3, 5, 14, 30, 60, 120, 120 days
let c = null, day = T;
[1, 3, 5, 14, 30, 60, 120, 120].forEach((want, k) => {
  c = F.grade(c, true, day, add);
  ok(gap(c, day) === want, `right answer ${k + 1}: expected +${want} days, got +${gap(c, day)}`);
  day = c.due;
});
ok(c.right === 8 && c.wrong === 0, "counts right answers");

// Wrong: back to the start, due today; then right -> tomorrow
c = F.grade(c, false, day, add);
ok(c.step === 0 && c.due === day && c.wrong === 1, "wrong answer resets to step 0, due today");
c = F.grade(c, true, day, add);
ok(gap(c, day) === 1, "after a wrong answer, a right one gives 1 day");

// New / due
ok(F.isNew(undefined) && !F.isDue(undefined, T), "unseen card is new, not due");
const once = F.grade(null, true, T, add);
ok(!F.isNew(once) && !F.isDue(once, T) && F.isDue(once, add(T, 1)), "a card learned today is due tomorrow");

// Labels under the buttons
ok(F.whenLabel(1) === "morgen" && F.whenLabel(3) === "over 3 dagen" && F.whenLabel(14) === "over 2 weken" && F.whenLabel(30) === "over 1 maand" && F.whenLabel(120) === "over 4 maanden", "labels");

console.log(`flash: ${n - fails} checks passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
