// Overhoor: flashcards with a spaced-repetition memory (Anki-style), stored in the progress
// (so the 💾 file carries it to another device).
//
// A card is one word of the word list, Latin -> Dutch. After turning it over you judge yourself:
//   ✓ Goed  -> the card moves one step up and comes back later: 1 day, 3 days, 5 days, 2 weeks,
//              1 month, 2 months, 4 months (the last step repeats).
//   ✗ Fout  -> back to the start: it comes back in a few cards in this session, and then tomorrow.
// state.flash[id] = { step, due, right, wrong, last }; step 0 = (re)learning.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});

  const INTERVALS = [1, 3, 5, 14, 30, 60, 120]; // days after a right answer at step 1, 2, 3, ...
  const NEW_PER_DAY = 15;
  const AGAIN_AFTER = 3; // a wrong card comes back after this many other cards

  // --- pure scheduling (tested in tools/flash.test.js) ---------------------------------------
  function intervalFor(step) { return INTERVALS[Math.min(step, INTERVALS.length) - 1]; }
  function grade(card, ok, today, addDays) {
    const c = Object.assign({ step: 0, due: today, right: 0, wrong: 0, last: null }, card || {});
    c.last = today;
    if (ok) { c.step = Math.min(c.step + 1, INTERVALS.length); c.right++; c.due = addDays(today, intervalFor(c.step)); }
    else { c.step = 0; c.wrong++; c.due = today; }
    return c;
  }
  // The label under the buttons: when does the card come back?
  function whenLabel(days) {
    if (days <= 1) return "morgen";
    if (days < 14) return `over ${days} dagen`;
    if (days < 30) return `over ${Math.round(days / 7)} weken`;
    if (days < 60) return "over 1 maand";
    return `over ${Math.round(days / 30)} maanden`;
  }
  const isNew = (c) => !c || (!c.right && !c.wrong);
  const isDue = (c, today) => !!c && !isNew(c) && c.due <= today;

  VL.flash = { INTERVALS, NEW_PER_DAY, AGAIN_AFTER, grade, intervalFor, whenLabel, isNew, isDue };
})();
