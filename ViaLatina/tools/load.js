// Loads the app's own script files into a Node vm context, in the order of app/index.html,
// so the validator and the tests see exactly the data and modules that the browser sees.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const APP = path.resolve(__dirname, "..", "app");

function scriptList() {
  const idx = path.join(APP, "index.html");
  if (fs.existsSync(idx)) {
    const html = fs.readFileSync(idx, "utf8");
    return [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  }
  const data = fs.readdirSync(path.join(APP, "js", "data")).filter((f) => f.endsWith(".js")).map((f) => "js/data/" + f);
  return data.concat(["js/morph.js", "js/bank.js"]);
}

// Only data files and modules that need no DOM at load time run in Node.
const NODE_SAFE = /^js\/(data\/.*|morph|bank|dutch|util|store|teach|exercises|exercises2|plan|flash)\.js$/;

function load(opts = {}) {
  const ctx = { console, window: {} };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  ctx.window = ctx;
  const files = scriptList().filter((f) => NODE_SAFE.test(f));
  for (const f of files) {
    const p = path.join(APP, f);
    if (!fs.existsSync(p)) continue;
    vm.runInContext(fs.readFileSync(p, "utf8"), ctx, { filename: f });
  }
  if (opts.files) return { VL: ctx.VL, files };
  return ctx.VL;
}

module.exports = { load, APP };
