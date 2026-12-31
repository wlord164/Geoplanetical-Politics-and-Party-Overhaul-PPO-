"use strict";

// Run with paths to PPO's assembled worker and renderer, in that order.
// Check generated call sites because the pinned hook table rewrites identifiers
// inside the authored functions as well as their surrounding engine code.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { sha256 } = require("../patch.cjs");
const { target } = require("../launcher/release.json");
const [workerPath, rendererPath] = process.argv.slice(2);
const worker = fs.readFileSync(workerPath, "utf8");
const renderer = fs.readFileSync(rendererPath, "utf8");
assert.equal(sha256(worker), target[1]);
assert.equal(sha256(renderer), target[3]);

function readFunction(name) {
  const start = worker.indexOf("function " + name + "(");
  const end = worker.indexOf("\n}", start);
  assert(start > 0 && end > start, name);
  return worker.slice(start, end + 2);
}

assert(readFunction("gpmUprisingOpen").includes("const war = bSr(sim, child, parent, {"));
assert(worker.includes('gpmPartyForCountryBirth(x,typeof t.gpmUprisingFounderId==="string"?null:t.share)'));
assert(worker.includes("gpmCommitCountryBirthParties(i,S,t.gpmUprisingFounderId,t.share)"));
assert(readFunction("gpmFrontlineHeldContour").includes("Xse(sim, war, side, origin, point)"));
assert(renderer.includes('data-pa-profile aria-expanded="false"'));
assert(!renderer.includes("data-ha-profile"));
assert(renderer.includes('card?.querySelector("button[data-pa-profile]")'));
assert(renderer.includes("term=lt(find.value.trim())"));
assert(renderer.includes("query = lt(state.query.trim())"));
assert(renderer.includes("!query || lt(["));
assert(readFunction("partyForecastOptions").includes("growthGainPct: u$(country)"));
for (const name of ["gpmProjectedOrganization", "partyOrganizingForecasts"]) {
  const body = readFunction(name);
  assert(body.includes("partyForecastOptions(sim, country, blocs)"));
  assert(body.includes("_Xt(clock, country, member)"));
}
assert(readFunction("partyOrganizingForecasts").includes("_Xt(clock, country, withProject)"));
assert(readFunction("creditPartyOrganizingContacts").includes("_Xt(sim, country, party)"));

const names = ["gpmPartyForCountryBirth", "gpmCommitCountryBirthParties", "gpmDomesticMoveMembers",
  "gpmDomesticState", "gpmDomesticMembership", "partyForeignFundingGrants", "partyForecastCopy",
  "gpmHistoricalNativeOpponents", "gpmHistoricalNativeStatus", "gpmHistoricalLinkNativeWar",
  "gpmHistoricalOpeningWar", "gpmHistoricalRestoreNativeWars"];
const helpers = vm.runInNewContext(names.map(readFunction).join("\n") + "\n({" + names.join(",") + "})", {
  structuredClone, ls: 1e6, uE: value => Math.round(value * 1e6), Gm: value => Math.round(value * 1000) / 1000,
  U1: (country, id) => country.pol.parties.find(party => party.id === id),
  ppoGeo: sim => sim, gpmHistoricalDefinitions: state => state.definitions,
  gpmHistoricalVisibleStatuses: new Set(["active", "ceasefire", "occupation", "suspended"]),
});
const party = {
  id: "a", organization: { treasuryM: 4, activistsK: 2, cashEntries: [] },
  gpmDomestic: { membership: { members: 1000 } }, gpmForeignFunding: { grants: [{ unspentM: 1 }] },
};
const copy = helpers.partyForecastCopy(party);
copy.organization.cashEntries.push({});
copy.gpmForeignFunding.grants[0].unspentM = 0;
assert.equal(party.organization.cashEntries.length, 0);
assert.equal(party.gpmForeignFunding.grants[0].unspentM, 1);

const parent = { pol: { parties: [party] }, gpmUprising: { phase: "settled" },
  gpmUprisingParentKey: "other", gpmUprisingStartingIdentity: { name: "Other" } };
const born = helpers.gpmPartyForCountryBirth(party, .25);
const child = { ...parent, pol: { parties: [born] } };
helpers.gpmCommitCountryBirthParties(parent, child, undefined, .25);
const counts = p => [p.organization.treasuryM, p.organization.activistsK, p.gpmDomestic.membership.members];
assert.deepEqual(counts(born), [.75, .5, 250]);
assert.deepEqual(counts(party), [3.25, 1.5, 750]);
assert.equal(parent.gpmUprising.phase, "settled");
for (const key of ["gpmUprising", "gpmUprisingParentKey", "gpmUprisingStartingIdentity"]) assert(!Object.hasOwn(child, key));
const founder = helpers.gpmPartyForCountryBirth(party, null);
helpers.gpmCommitCountryBirthParties(parent, { ...parent, pol: { parties: [founder] } }, "a", .25);
assert.deepEqual(counts(party), [3.25, 1.5, 750]);

const rematch = { id: "new", sideAKey: "b", sideBKey: "a", startDay: 15, status: "active" };
function relink({ war = rematch, changes, outcome = "white", live = false, duplicate = false, opening = false } = {}) {
  const definition = { id: "front", sides: [["one"], ["two"]], [opening ? "openingGovernment" : "native"]: {} };
  const row = { status: "settled", nativeId: "old", settledDay: 12, nativeActors: { a: "one", b: "two" },
    history: [{ term: "native-settlement", outcome, day: 12 }], ...changes };
  const state = { conflicts: { front: row }, definitions: [definition] };
  if (duplicate) {
    state.definitions.push({ ...definition, id: "other" });
    state.conflicts.other = structuredClone(row);
  }
  const sim = { day: 20, gpmHistoricalState: state, conflicts: new Map([[war.id, war]]) };
  if (live) sim.conflicts.set("old", { status: "active" });
  // A pre-fix save may already contain the second war with no link.
  if (!live) helpers.gpmHistoricalRestoreNativeWars(sim);
  helpers.gpmHistoricalLinkNativeWar(sim, war);
  return row;
}
for (const setup of [{}, { opening: true, outcome: "peace" }, { war: { ...rematch, id: "old" } }]) {
  const row = relink(setup);
  assert.equal(row.status, "active");
  assert.equal(row.nativeId, setup.war?.id || "new");
  assert.equal(row.settledDay, undefined);
  assert.equal(row.history.length, 2);
}
for (const setup of [{ outcome: "victory" }, { changes: { settlement: "independence" } },
  { changes: { pendingReunification: {} } }, { changes: { pendingOpeningOutcome: {} } },
  { war: { ...rematch, sideBKey: "third" } }, { war: { ...rematch, startDay: 11 } },
  { live: true }, { duplicate: true }]) {
  const row = relink(setup);
  assert.equal(row.nativeId, "old");
  assert.equal(row.history.length, 1);
}
const first = relink({ opening: true, changes: { status: "ceasefire", nativeId: null, history: [] } });
assert.equal(first.nativeId, "new");
assert.equal(first.history.length, 1);
console.log("PASS 1.3.2 bindings, split accounting, founder exception, forecast isolation and historical war continuity");
