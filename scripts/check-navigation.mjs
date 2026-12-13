// Régression : le dimanche reste une journée avant d'être un bilan de semaine.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(readFileSync("src/main.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
let today;
let modal;
class VisionModal {
  constructor(plugin, done) { this.done = done; }
  open() { modal = this; }
}
class GoalsModal extends VisionModal {}
const exports = {};
vm.runInNewContext(source, {
  exports,
  require(name) {
    if (name === "obsidian") return { Plugin: class {}, moment: () => today };
    if (name.endsWith("VisionModal")) return { VisionModal };
    if (name.endsWith("GoalsModal")) return { GoalsModal };
    return {};
  },
});
const Diary = exports.default;

for (const date of ["2026-12-13", "2026-12-14"]) {
  for (const situation of ["revue en attente", "revue faite", "semaine non planifiée"]) {
    today = date;
    const calls = [];
    const plugin = Object.create(Diary.prototype);
    plugin.repo = {
      vision: () => ({}),
      cycleAt: (day) => { assert.equal(day, date); return {}; },
      // Même si une revue est en attente, le parcours ne doit plus la consulter.
      file: () => { throw new Error(`Détour par la semaine : ${situation}`); },
    };
    plugin.openToday = async () => calls.push("jour");
    plugin.openWeek = async () => calls.push("semaine");
    plugin.openReview = async () => calls.push("revue");
    await plugin.nextStep();
    assert.deepEqual(calls, ["jour"]);
    console.log(`OK ${date} : ${situation}, ouverture du jour`);
  }
}
const plugin = Object.create(Diary.prototype);
plugin.repo = { vision: () => null };
await plugin.nextStep();
assert.ok(modal instanceof VisionModal);
plugin.repo = { vision: () => ({}), cycleAt: () => null };
await plugin.nextStep();
assert.ok(modal instanceof GoalsModal);
const cycle = {}, goals = [];
plugin.openToday = async (c, g) => {
  assert.equal(c, cycle);
  assert.equal(g, goals);
};
await modal.done(cycle, goals);
console.log("OK démarrage : vision, objectifs, puis jour avec les objets créés");
