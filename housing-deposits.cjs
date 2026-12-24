"use strict";

// One project can receive land from several countries. After the bank changes,
// a lookup by instrument can miss an account whose fixed ID is already listed.
function normalizeHousingDeposits(projects, finance) {
  for (const project of projects) {
    if (project?.kind !== "housingPrivatePortfolio") continue;
    for (const [owner, row] of Object.entries(project.ownerAccounts || {})) {
      const ids = row?.cashAccountIds;
      if (!Array.isArray(ids) || ids.length < 2) continue;
      const unique = [...new Set(ids)];
      if (unique.length === ids.length) continue;
      if (unique.every(id => {
        const account = finance?.accounts?.[id];
        return typeof id === "string" && account?.ownerId === owner &&
          account.ownerType === "social_group" && account.kind === "project_cash" && account.depositClaim;
      })) row.cashAccountIds = unique;
    }
  }
}

function patchHousingDeposits(worker, replace) {
  const append = "s.cashAccountIds.push(u)}for(let d of[A,u])";
  worker = replace(worker, append, "s.cashAccountIds.includes(u)||" + append);
  // Normalize existing references before reconciliation. Keep native validation
  // of the portfolio, ownership, deposit claims and all monetary values.
  const restore = 'LRr(a,"sim.construction"),LRr(o,"sim.extractProjects");';
  // The decoded view and the snapshot used for the final restore can be separate.
  const normalize = normalizeHousingDeposits.toString().replaceAll("\r\n", "\n");
  return replace(worker, restore, restore + normalize +
    ";normalizeHousingDeposits(a,n);if(e.construction!==a)normalizeHousingDeposits(e.construction,n);");
}

module.exports = { patchHousingDeposits, normalizeHousingDeposits };
