"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeHousingDeposits } = require("./housing-deposits.cjs");

const cash = { ownerId: "group", ownerType: "social_group", kind: "project_cash",
  balanceBn: 5, depositClaim: { instrumentId: "national" } };
const finance = { accounts: { a: cash, b: { ...cash }, c: { ...cash, ownerId: "other" } } };
function portfolio(ids) {
  return { kind: "housingPrivatePortfolio", ownerAccounts: {
    group: { wipAccountId: "wip", cashAccountIds: ids }
  } };
}

test("a repeated project account is counted once without merging distinct accounts at one bank", () => {
  const project = portfolio(["a", "b", "a"]);
  const before = structuredClone(finance);
  normalizeHousingDeposits([project], finance);
  assert.deepEqual(project, portfolio(["a", "b"]));
  const ids = project.ownerAccounts.group.cashAccountIds;
  normalizeHousingDeposits([project], finance);
  assert.equal(project.ownerAccounts.group.cashAccountIds, ids);
  assert.deepEqual(finance, before);
});

test("leave missing, malformed, unrelated or mismatched accounts to native validation", () => {
  const cases = [portfolio(["a", "unknown", "a"]), portfolio(["c", "c"]),
    portfolio(null), portfolio([]), { ...portfolio(["a", "a"]), kind: "other" }];
  const before = structuredClone(cases);
  normalizeHousingDeposits(cases, finance);
  assert.deepEqual(cases, before);
});
