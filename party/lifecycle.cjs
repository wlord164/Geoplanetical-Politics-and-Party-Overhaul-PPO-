"use strict";

function advancePartyModDay(sim) {
  for (const country of sim.countries.values()) {
    for (const party of country.pol?.parties || []) {
      if (party.gpmOrganizing) advancePartyOrganizing(sim, country, party);
      if (party.gpmRegional) advancePartyRegionalCampaign(sim, country, party);
      if (party.gpmForeignFunding) advancePartyForeignFunding(sim, country, party);
      if (party.gpmUprisingPreparations) gpmUprising.advancePreparations(sim, country, party);
      if (party.gpmFactionPolitics || party.gpmCongressSizeState?.pendingResize) gpmFactionDaily(sim, country, party, true);
    }
  }
}

function retirePartyCongresses(sim) {
  for (const country of sim.countries.values()) {
    for (const party of country.pol?.parties || []) retirePartyCongress(party);
  }
}

function partyOrganizationForMerger(party) {
  if (!party.organization) return null;
  const organization = structuredClone(party.organization);
  const reservedForOrganizing = [...(party.gpmOrganizing?.projects || []), ...(party.gpmRegional?.projects || [])]
    .reduce((sum, project) => sum + project.activistsK, 0);
  organization.activistsK = Fj(Math.min(1e5, organization.activistsK + reservedForOrganizing));
  const returnedFactionEscrow = (party.gpmFactionPolitics?.offers || []).reduce((cash, offer) =>
    offer.status === "accepted" ? cash + offer.cashM : cash, 0);
  if (returnedFactionEscrow) organization.treasuryM = gpmDomesticMoney(organization.treasuryM + returnedFactionEscrow);
  return organization;
}

function gpmTransferPartyLifecycle(sim, country, event, snapshots) {
  if (event.type === "split") {
    const parent = J0(country, event.parent);
    const child = J0(country, event.child);
    if (parent && child) gpmDomesticMoveMembers(parent, child, .25);
  }
  if (!event.gone || !event.into) return;
  const survivor = J0(country, event.into);
  if (!survivor?.organization) return;
  const old = snapshots.get(event.gone);
  partyForeignFundingMerge(sim, country, survivor, event.gone, old?.funding);
  if (old?.domestic) gpmDomesticMoveMembers({ gpmDomestic: old.domestic, gpmCongressCurrents: old.currents }, survivor, 1);
}

function gpmPartyForCountryBirth(party, share) {
  const copy = { ...JSON.parse(JSON.stringify(party)), campaigns: {},
    parliament: { lastProposalDay: null, lastConfidenceDay: null } };
  delete copy.gpmDomestic;
  delete copy.gpmOrganizing;
  delete copy.gpmRegional;
  delete copy.gpmForeignFunding;
  delete copy.gpmUprisingPreparations;
  delete copy.gpmCongressSizeState;
  delete copy.gpmCongressCurrents;
  delete copy.gpmCongressCharter;
  delete copy.gpmFactionPolitics;
  if (copy.outreach) copy.outreach.project = null;

  if (copy.organization && share !== null) {
    const treasury = cw(copy.organization.treasuryM);
    const reserved = partyForeignFundingGrants(party.gpmForeignFunding)
      .reduce((sum, grant) => sum + cw(grant.unspentM), 0);
    copy.organization.treasuryM = Math.floor(Math.max(0, treasury - reserved) * share) / md;
    const activists = Math.round((copy.organization.activistsK || 0) * 1000);
    copy.organization.activistsK = Math.floor(activists * share) / 1000;
  }
  return copy;
}

function gpmCommitCountryBirthParties(parent, child, founderId, share) {
  // Country creation shallow-copies its parent. Only the declaration itself
  // can establish a new breakaway's link, after the split has succeeded.
  delete child.gpmUprising;
  delete child.gpmUprisingParentKey;
  delete child.gpmUprisingStartingIdentity;
  if (typeof founderId === "string") return;
  for (const copy of child.pol?.parties || []) {
    if (!copy.organization) continue;
    const previous = J0(parent, copy.id);
    const organization = previous?.organization;
    if (!organization) continue;
    gpmDomesticMoveMembers(previous, copy, share);
    organization.treasuryM = (cw(organization.treasuryM) - cw(copy.organization.treasuryM)) / md;
    organization.activistsK = Fj(organization.activistsK - copy.organization.activistsK);
  }
}

module.exports = { advancePartyModDay, retirePartyCongresses, partyOrganizationForMerger, gpmTransferPartyLifecycle, gpmPartyForCountryBirth, gpmCommitCountryBirthParties };
