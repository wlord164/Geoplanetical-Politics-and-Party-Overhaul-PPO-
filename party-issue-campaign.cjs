"use strict";

const issues = {
  public_services: "Public services",
  jobs_wages: "Jobs and wages",
  purchasing_power: "Cost of living",
  civil_liberties: "Civil liberties",
};
const methods = {
  petition: { label: "Petition drive", days: 28, reach: 1.2, weight: 1, contacts: .8 },
  outreach: { label: "Outreach drive", days: 35, reach: 1.5, weight: .8, contacts: 1.2 },
};

function gpmIssueCampaignOverlap(party, groupIds, regionKey = null) {
  const active = party?.gpmOrganizing?.projects?.find(project => project.kind === "issue-campaign");
  return Boolean(active && (regionKey && active.regionKey === regionKey ||
    active.effects.some(effect => groupIds.includes(effect.id))));
}

function gpmIssueTargetRegion(sim, country, key, regionId = null) {
  if (typeof key !== "string" || !key || key.length > 90) return null;
  const province = Number.isSafeInteger(regionId) ? sim.world?.provinces?.[regionId] :
    Nh(sim, country.key).find(item => item.__provKey === key);
  return province && partyRegionalProvince(sim, country, province.__provId, key);
}

function gpmIssueCampaignQuote(sim, country, partyId, input, groups = hWe(country), regionId = null) {
  const party = Uj(country, partyId);
  if (!gpmDomesticEligibleParty(country, party)) return { ok: false, reason: "party" };
  const { issue, method, scope, targetId, activists } = input || {};
  if (!Object.hasOwn(gpmIssueCampaignIssues, issue) || !Object.hasOwn(gpmIssueCampaignMethods, method) ||
    !["bloc", "region"].includes(scope) || !Number.isSafeInteger(activists)) return { ok: false, reason: "action" };
  const group = scope === "bloc" ? groups.find(item => item.id === targetId && item.share > 0) : null;
  const region = scope === "region" ? gpmIssueTargetRegion(sim, country, targetId, regionId) : null;
  if (!group && !region) return { ok: false, reason: scope };
  const day = sim.day || 0;
  const terms = gpmIssueCampaignMethods[method];
  const organization = party.organization;
  const record = party.gpmOrganizing;
  const rules = gpmCampaignRulesFor(sim);
  const population = Math.max(1, Math.round((group ? (country.pop || 0) * group.share : region.__pop) * 1e6));
  const capacity = Math.max(60, Math.min(360, Math.round(80 + 60 * Math.sqrt(population / 300000))));
  const endDay = day + terms.days;
  const availableDay = (record?.lastIssueDay ?? -56) + 56;
  const assigned = activists / 1000;
  const validAssignment = activists >= 40 && activists <= capacity;
  const cash = gpmDomesticMoney((.005 + assigned * (method === "petition" ? .055 : .07)) *
    (1 + .20 * Math.min(2, Math.sqrt(population / 1e6))));
  const influence = 2;
  const affinity = group ? partyModAIBlocFit(party, group) : Math.exp(-.24 * q1(party.ideology, region.__lean) ** 2);
  const demandFit = partyMovementDemandFit(party, { demandId: issue }, group || { ideal: region.__lean });
  const credibility = Math.max(0, Math.min(1, organization.credibility ?? .5));
  const effort = validAssignment ? Math.sqrt(activists / capacity) * (.35 + .65 * affinity) *
    (.45 + .55 * credibility) * (.40 + .60 * demandFit) : 0;
  const remaining = rules.organizingHalfLife > 0
    ? Math.pow(.5, Math.max(0, day - (record?.day ?? day)) / rules.organizingHalfLife) : 1;
  const present = group ? Math.min(.5, Math.max(0, record?.groups?.[group.id] || 0)) * remaining : 0;
  const contacts = group ? Math.max(0, Math.min(gpmOrganizingTerms.contactCap - (party.outreach?.networks?.[group.id] || 0),
    .14 * effort * terms.contacts)) : 0;
  const increase = Math.min(.5 - present, .34 * effort * terms.weight * partyCampaignSmallPartyFactor(party, rules) * (1 - present / .5));
  const regionPresence = region ? partyRegionalPresence(party.gpmRegional?.regions?.[targetId], endDay, rules) : 0;
  const regionalGain = region ? Math.max(0, Math.min(1 - regionPresence,
    .19 * effort * terms.weight * partyCampaignSmallPartyFactor(party, rules) * rules.regionalEffectiveness / 100)) : 0;
  const expectedContacts = validAssignment ? Math.round(Math.min(population, activists * terms.reach * (terms.days / 7) *
    (.5 + .5 * affinity) * (.5 + .5 * demandFit))) : 0;
  const effects = group ? [{ id: group.id, present, increase, contacts, contactCap: gpmOrganizingTerms.contactCap }] : [];
  let reason = null;
  if (!validAssignment) reason = "capacity";
  else if (record?.projects?.some(project => project.kind === "issue-campaign")) reason = "active";
  else if (day < availableDay) reason = "cooldown";
  else if (group && (party.outreach?.project?.groupId === group.id || record?.projects?.some(project =>
    project.effects.some(effect => effect.id === group.id))) || region &&
    party.gpmRegional?.projects?.some(project => project.key === targetId)) reason = "overlap";
  else if (group ? increase < .000001 && contacts < .000001 : regionalGain < .000001) reason = "saturated";
  else if (organization.treasuryM < cash) reason = "budget";
  else if (organization.activistsK < assigned) reason = "resources";
  else if (organization.influence < influence) reason = "influence";
  const quote = { ok: !reason, reason, kind: "issue-campaign", issue, method, scope, targetId, activistsK: assigned,
    minActivists: 40, capacity, cash, influence, startDay: day, endDay, availableDay, durationDays: terms.days,
    effects, expectedContacts, groupShare: group?.share || 0, regionId: region?.__provId, regionalGain,
    expectedMembers: gpmDomesticMemberEstimate(country, party, "issue-campaign", assigned, endDay) };
  return { ...quote, token: !reason ? gpmIssueCampaignToken(quote) : null };
}

function gpmIssueCampaignToken(quote) {
  const rounded = value => Math.round(value * 1000);
  return JSON.stringify([quote.issue, quote.method, quote.scope, quote.targetId, quote.activistsK, quote.cash,
    quote.durationDays, quote.capacity, quote.expectedContacts, quote.expectedMembers, rounded(quote.regionalGain),
    ...quote.effects.flatMap(effect => [effect.id, rounded(effect.increase), rounded(effect.contacts)])]);
}

function gpmIssueCampaignProject(quote) {
  const { issue, method, scope, targetId, startDay, endDay, activistsK, regionId, regionalGain, expectedContacts } = quote;
  return { kind: "issue-campaign", issue, method, scope, targetId, startDay, endDay, workedThrough: startDay,
    activistsK, domesticMembership: true, regionId, regionKey: scope === "region" ? targetId : null,
    regionalGain, expectedContacts, effects: quote.effects.map(effect => ({ ...effect, earned: 0, contactsEarned: 0 })) };
}

function gpmIssueCampaignStart(sim, country, partyId, input, expected = null) {
  const quote = gpmIssueCampaignQuote(sim, country, partyId, input);
  if (!quote.ok) return quote;
  if (expected !== null && expected !== quote.token) return { ok: false, reason: "stale" };
  const party = Uj(country, partyId);
  const day = sim.day || 0;
  const record = party.gpmOrganizing ??= { version: 2, groups: {}, day, backed: [], projects: [], lastMeetingByBloc: {} };
  decayPartyOrganizing(party, day, gpmCampaignRulesFor(sim));
  party.organization.treasuryM = partyForeignFundingTreasury(party, gpmDomesticMoney(party.organization.treasuryM - quote.cash));
  party.organization.activistsK = Fj(party.organization.activistsK - quote.activistsK);
  party.organization.influence = Fj(party.organization.influence - quote.influence);
  record.projects.push(gpmIssueCampaignProject(quote));
  record.lastIssueDay = day;
  gpmDomesticReceipt(sim, country, party, "issue-campaign", { cashM: -quote.cash, activistsK: -quote.activistsK,
    influence: -quote.influence, details: { issue: quote.issue, method: quote.method, scope: quote.scope, targetId: quote.targetId } });
  return { ok: true, changed: true, endDay: quote.endDay, startDay: day };
}

function gpmIssueCampaignContacts(project) {
  const progress = Math.max(0, Math.min(1, (project.workedThrough - project.startDay) /
    Math.max(1, project.endDay - project.startDay)));
  return Math.round(project.expectedContacts * progress);
}

function gpmIssueRegionalCredit(regional, project, day, rules) {
  const key = project.regionKey;
  const local = regional.regions[key] || {};
  const present = partyRegionalPresence(local, day, rules);
  const gain = Math.max(0, Math.min(1 - present, project.regionalGain));
  regional.regions[key] = { ...local, presence: Math.min(1, present + gain), presenceDay: day };
  return gain;
}

function registerIssueCampaign() {
  const actor = (sim, country, partyId) => country.key === sim.playerKey && Xo(country) === partyId;
  iRt("gpm.party.issueCampaign.start", {
    validate(sim, country, input) {
      if (!actor(sim, country, input.partyId)) return { ok: false, reason: "party" };
      if (typeof input.expected !== "string") return { ok: false, reason: "stale" };
      return true;
    },
    apply(sim, country, input) {
      if (!actor(sim, country, input.partyId) || typeof input.expected !== "string") return { ok: false, reason: "party" };
      return gpmIssueCampaignStart(sim, country, input.partyId, input, input.expected);
    },
  });
  iRt("gpm.party.issueCampaign.cancel", {
    validate(sim, country, input) {
      return actor(sim, country, input.partyId) ? true : { ok: false, reason: "party" };
    },
    apply(sim, country, input) {
      if (!actor(sim, country, input.partyId)) return { ok: false, reason: "party" };
      const party = Uj(country, input.partyId);
      const project = party?.gpmOrganizing?.projects?.find(item => item.kind === "issue-campaign");
      if (!project || project.startDay !== input.startDay) return { ok: false, reason: "stale" };
      finishPartyOrganizing(sim, country, party, project, sim.day || 0, "cancelled");
      return { ok: true, changed: true };
    },
  });
}

module.exports = {
  issues, methods,
  workerFunctions: [
    `const gpmIssueCampaignIssues = ${JSON.stringify(issues)};`,
    `const gpmIssueCampaignMethods = ${JSON.stringify(methods)};`,
    gpmIssueCampaignOverlap, gpmIssueTargetRegion, gpmIssueCampaignQuote, gpmIssueCampaignToken, gpmIssueCampaignProject,
    gpmIssueCampaignStart, gpmIssueCampaignContacts, gpmIssueRegionalCredit, registerIssueCampaign,
  ],
};
