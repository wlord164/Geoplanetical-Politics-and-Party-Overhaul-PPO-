"use strict";

const { gpmResolveRoleEligibility, workerFunctions: roleRules } = require("./party-role-rules.cjs");

function gpmFactionLeadershipCharter(sim, party, faction = null) {
  const date = sim.date?.toISOString?.().slice(0, 10);
  const records = party.gpmCharter?.factionLeadership;
  const active = (Array.isArray(records) ? records : [records]).filter(record => record && gpmRoleDateInEffect(record, date))
    .sort((a, b) => (b.effectiveFrom || "").localeCompare(a.effectiveFrom || ""))[0];
  const method = ["appointment", "election", "none"].includes(active?.method) ? active.method : "appointment";
  const termDays = Number.isSafeInteger(active?.termDays) && active.termDays > 0 ? active.termDays : 365;
  const electionDelayDays = Number.isSafeInteger(active?.electionDelayDays) && active.electionDelayDays >= 0 ?
    active.electionDelayDays : 14;
  const charter = {
    key: `${active?.id || "ordinary"}:${active?.effectiveFrom || ""}:${active?.revision ?? 0}`,
    method, termDays, electionDelayDays,
    allowGenerated: active?.allowGenerated !== false,
    allowActing: active?.allowActing !== false,
    allowReappointment: active?.allowReappointment !== false,
    authorityId: active?.authorityId || null,
  };
  const vote = party.gpmCongressCharter?.memberAuthority;
  const electionRule = ["appointment", "election"].includes(vote?.value) ? vote : null;
  const publicOfficeRule = party.gpmCongressCharter?.representativeIndependence;
  if (method === "none" || (!electionRule && !publicOfficeRule)) return charter;
  const prefix = `${charter.key}:congress:`;
  const term = faction?.leadership;
  if (term?.personId && term.termEndDay > sim.day &&
      (term.charterKey === charter.key || term.charterKey?.startsWith(prefix))) {
    // A Congress motion sets the rules for new terms without displacing sitting representatives.
    return { ...charter, key: term.charterKey, method: term.status === "appointed" ? "appointment" : "election" };
  }
  const officeRevision = publicOfficeRule ? `:office:${publicOfficeRule.revision}` : "";
  return { ...charter, key: prefix + (electionRule?.revision ?? 0) + officeRevision, method: electionRule?.value ?? method,
    excludeOfficeholders: publicOfficeRule?.value === "separateFromGovernment" };
}

function gpmPersonRoleFacts(sim, person, organizationId) {
  const year = sim.date?.getUTCFullYear?.() ?? sim._simYear ?? 2026;
  const age = person?.born == null ? null : Q2(person, year, sim.date?.getUTCMonth?.());
  const facts = person?.gpmRoleQualifications?.[organizationId];
  return { person, age, memberStatus: facts?.memberStatus, heldPositions: facts?.heldPositions, attestations: facts?.attestations,
    date: sim.date?.toISOString?.().slice(0, 10) };
}

function gpmFactionLeaderEligibility(sim, country, party, charter, person, usedLeaderIds) {
  const officeholder = charter.excludeOfficeholders && person?.id != null &&
    ((country.cabinetIds || []).includes(person.id) || Object.values(gt(country)?.offices || {}).some(office =>
      office.principal?.personId === person.id || office.acting?.personId === person.id));
  const nativeAllowed = person?.alive === true && !person.inExileFrom && person.party === party.id &&
    String(person.countryKey) === String(country.key) && K9(sim, person) && !usedLeaderIds.has(person.id) && !officeholder;
  const binding = gpmPartyRoleBinding(country, party);
  if (charter.authorityId) binding.authorityId = charter.authorityId;
  const facts = gpmPersonRoleFacts(sim, person, binding.organizationId);
  return gpmResolveRoleEligibility({
    ...binding, ...facts, role: "factionLeadership", nativeAllowed, rules: gpmPartyRoleRules(country, party),
  });
}

function gpmNativeCandidateAllowed(sim, country, partyId, person, positionId) {
  const party = fI(country, partyId);
  if (!party?.gpmCharter?.roleRules?.length) return true;
  const binding = gpmPartyRoleBinding(country, party);
  const facts = gpmPersonRoleFacts(sim, person, binding.organizationId);
  return gpmResolveRoleEligibility({ ...binding, ...facts, role: "candidacy", positionId,
    nativeAllowed: true, rules: gpmPartyRoleRules(country, party) }).eligible;
}

function gpmPublicRoleEligibility(sim, country, person, role, positionId) {
  const charter = country.pol?.gpmPublicRoleCharter;
  if (!charter?.organizationId || !charter.authorityId || !charter.roleRules?.length) return true;
  const facts = gpmPersonRoleFacts(sim, person, charter.organizationId);
  return gpmResolveRoleEligibility({ ...facts, role, positionId, nativeAllowed: true, rules: charter.roleRules,
    organizationId: charter.organizationId, authorityId: charter.authorityId, jurisdictionKey: String(country.key) }).eligible;
}

function gpmNativeOfficeAllowed(sim, country, person, positionId) {
  if (!country.pol?.gpmPublicRoleCharter) return true;
  const selection = Aa(country, positionId)?.selection;
  const role = selection?.method === "designation" && selection.by === "clergy" ? "clericalOffice" : "executiveOffice";
  return gpmPublicRoleEligibility(sim, country, person, role, positionId);
}

function gpmPublicOfficeTransition(sim, country, target) {
  if (!country.pol?.gpmPublicRoleCharter) return;
  const current = gt(country)?.offices || {};
  for (const [positionId, office] of Object.entries(gt(target)?.offices || {})) {
    for (const category of ["principal", "acting"]) {
      const incoming = office?.[category]?.personId;
      if (!incoming || current[positionId]?.[category]?.personId === incoming) continue;
      const person = sim.people?.get(incoming);
      if (person && !gpmNativeOfficeAllowed(sim, target, person, positionId)) _A("role_ineligible", positionId);
    }
  }
}

function gpmRolePolicySnapshot(sim) {
  const country = sim.player;
  const party = country && Uj(country, Xo(country));
  return party ? gpmPartyRolePolicyView(sim, country, party) : null;
}

function gpmFactionLeaderRank(person, ideology) {
  const authored = person.gpmHistoricalPerson || person.seeded ? 4 : 0;
  const distance = gpmAxes.reduce((sum, { id }) => sum + Math.abs((person.ideal?.[id] || 0) - (ideology?.[id] || 0)), 0);
  return authored - distance / gpmAxes.length + (person.traits?.competence || 0) * .1;
}

function gpmCreateFactionLeader(sim, country, party, faction, charter, usedLeaderIds, generation) {
  const basis = `${Number(sim.rngSeed0) >>> 0}:${country.key}:${party.id}:${faction.id}:leader:${generation}`;
  const factionPersonId = ["ppo-faction-person", ...[country.key, party.id, faction.id].map(encodeURIComponent), generation].join(":");
  const existing = sim.people.get(factionPersonId);
  if (existing) return existing.gpmFactionGenerated &&
    gpmFactionLeaderEligibility(sim, country, party, charter, existing, usedLeaderIds).eligible ? existing : null;
  const year = sim.date?.getUTCFullYear?.() ?? sim._simYear ?? 2026;
  const firstGender = (cd(basis) >>> 8) % 2 ? "f" : "m";
  for (const gender of [firstGender, firstGender === "f" ? "m" : "f"]) {
    const seed = cd(`${basis}:${gender}`);
    const profile = { countryKey: country.key, party: party.id, seed, g: gender, born: year - 36 - (seed >>> 8) % 23 };
    if (!gpmFactionLeaderEligibility(sim, country, party, charter, { ...profile, alive: true }, usedLeaderIds).eligible) continue;
    const person = Bc(sim, { ...profile, factionPersonId, role: "party_figure", since: year, ideal: faction.ideology || party.ideology });
    person.gpmFactionGenerated = true;
    return person;
  }
  return null;
}

function gpmFactionLeadershipRecord(person, country, party, faction, day, year, status) {
  const career = person.gpmFactionCareer ||= [];
  career.push({ countryKey: country.key, partyId: party.id, factionId: faction.id, factionName: faction.displayLabel || faction.label || faction.id,
    sinceDay: day, sinceYear: year, status });
}

function gpmFactionLeadershipClose(person, country, party, faction, day, year, reason) {
  const term = person?.gpmFactionCareer?.findLast(period => period.untilDay == null && period.factionId === faction.id &&
    period.partyId === party.id && period.countryKey === country.key);
  if (term) Object.assign(term, { untilDay: day, untilYear: year, reason });
}

function gpmFactionLeader(sim, country, party, faction, usedLeaderIds = new Set(), people = sim.people?.values?.() || [], canAppoint = true) {
  const day = sim.day || 0;
  const year = sim.date?.getUTCFullYear?.() ?? sim._simYear ?? 2026;
  let charter = gpmFactionLeadershipCharter(sim, party, faction);
  const prior = faction.leadership;
  const incumbent = prior?.personId && sim.people?.get?.(prior.personId);
  const eligible = person => gpmFactionLeaderEligibility(sim, country, party, charter, person, usedLeaderIds).eligible;
  if ((canAppoint || faction.seats > 0) && charter.method !== "none" && prior?.charterKey === charter.key &&
      incumbent && day < prior.termEndDay && eligible(incumbent)) return incumbent;
  if (!canAppoint && !prior?.personId) return null;
  charter = gpmFactionLeadershipCharter(sim, party);
  const charterChanged = !!prior && prior.charterKey !== charter.key;
  if (charter.method !== "none" && !charterChanged && prior?.status === "vacant" && day < prior.retryDay) return null;

  const earlyVacancy = prior?.personId && day < prior.termEndDay && !eligible(incumbent);
  let electionDay = null;
  if (charter.method === "election" && !charterChanged) {
    if (prior?.electionDay > day) electionDay = prior.electionDay;
    else if (earlyVacancy && charter.electionDelayDays > 0) electionDay = day + charter.electionDelayDays;
  }
  const waitingForElection = electionDay != null;
  const acting = waitingForElection && charter.allowActing;
  const canSelect = canAppoint && charter.method !== "none" && (!waitingForElection || acting);
  const exclude = !charter.allowReappointment && prior?.status !== "acting" ? prior?.personId : null;
  const partyAppoints = charter.method === "appointment" && party.gpmCongressCharter?.memberAuthority?.value === "appointment";
  const ideology = partyAppoints ? party.ideology : faction.ideology || party.ideology;
  let leader = null;
  let generation = prior?.generation || 0;
  if (canSelect) {
    const available = Array.from(people).filter(person => person.id !== exclude && eligible(person));
    available.sort((a, b) => gpmFactionLeaderRank(b, ideology) - gpmFactionLeaderRank(a, ideology) || a.id.localeCompare(b.id));
    leader = available[0] || null;
    if (!leader && charter.allowGenerated) {
      leader = gpmCreateFactionLeader(sim, country, party, faction, charter, usedLeaderIds, generation);
      if (leader) generation++;
    }
  }
  const status = leader ? (acting ? "acting" : charter.method === "election" ? "elected" : "appointed") : "vacant";
  const reason = !canAppoint ? "delegate_threshold" : charter.method === "none" ? "charter_prohibits_selection" :
    charterChanged ? "charter_changed" : earlyVacancy ? "leader_ineligible" :
      prior?.personId ? "term_ended" : leader ? "eligible_leader_selected" : "no_eligible_person";
  if (prior?.status === "vacant" && status === "vacant" && !charterChanged) {
    prior.electionDay = electionDay;
    prior.retryDay = charter.method === "none" ? null : electionDay ?? day + 30;
    return null;
  }
  const history = prior?.history || [];
  if (prior?.personId) {
    history.push({ personId: prior.personId, name: incumbent?.styledName || incumbent?.name || prior.personName,
      status: prior.status, sinceDay: prior.sinceDay, untilDay: day, reason });
    gpmFactionLeadershipClose(incumbent, country, party, faction, day, year, reason);
  }
  if (leader) gpmFactionLeadershipRecord(leader, country, party, faction, day, year, status);
  faction.leadership = {
    charterKey: charter.key, personId: leader?.id || null, personName: leader?.styledName || leader?.name || null, status,
    sinceDay: day, termEndDay: leader ? (acting ? electionDay : day + charter.termDays) : null,
    retryDay: leader || !canAppoint || charter.method === "none" ? null : electionDay ?? day + 30,
    electionDay: canAppoint ? electionDay : null, generation, reason, history,
  };
  return leader;
}

function gpmFactionLeaderView(sim, faction) {
  const term = faction.leadership;
  const person = term?.personId && sim.people?.get?.(term.personId);
  const available = person?.alive === true;
  return {
    id: available ? person.id : null, personId: available ? person.id : null,
    name: available ? person.styledName || person.name : null,
    role: available ? person.role : null, status: available ? term.status : "vacant",
    sinceDay: term?.sinceDay ?? null, termEndDay: available ? term.termEndDay : null,
    retryDay: term?.retryDay ?? null, reason: term?.reason ?? null,
    history: (term?.history || []).slice(-12),
  };
}

function gpmFactionPeopleRandom(sim, person, month, draw) {
  if (!person.gpmFactionGenerated && !person.gpmFactionDetached) return x9(sim);
  let seed = cd(`${person._seed}:${month}:${draw}`);
  seed = Math.imul(seed ^ seed >>> 16, 0x85ebca6b);
  return ((seed ^ seed >>> 13) >>> 0) / 4294967296;
}

function patchFactionPeopleWorker(source, replaceOnce) {
  let patched = replaceOnce(source, "l=lAa(e,A),c=ffe(a,T7(e,a),t.traits)",
    "l=t.factionPersonId||lAa(e,A),c=ffe(a,T7(e,a),t.traits)");
  patched = replaceOnce(patched, 'if(!(i.alive||a.has(n)||r.has(n)&&s<=150||o.has(n)))',
    'if(!(i.alive||i.gpmFactionCareer?.length||a.has(n)||r.has(n)&&s<=150||o.has(n)))');
  patched = replaceOnce(patched, "for(let[a,r]of[...e.people])!r.alive||t.has(a)||(BCt(e,a,r),e.people.delete(a))",
    "for(let[a,r]of[...e.people]){if(!r.alive)continue;if(t.has(a)){delete r.gpmFactionDetached;continue}if(r.gpmFactionCareer?.length){r.gpmFactionDetached=true;continue}BCt(e,a,r),e.people.delete(a)}");
  patched = replaceOnce(patched, "filter(s=>s.alive!==!1&&s.countryKey===t.key&&(A==null||s.party===A)&&!o.has(s.id)&&(!a||$8(t,a,s.id).eligible))",
    "filter(s=>!s.gpmFactionGenerated&&!s.gpmFactionDetached&&s.alive!==!1&&s.countryKey===t.key&&(A==null||s.party===A)&&!o.has(s.id)&&(!a||$8(t,a,s.id).eligible&&gpmNativeOfficeAllowed(e,t,s,a)))");
  patched = replaceOnce(patched, "_partyCandidate(t,A,a=null){let r=a?nt(t,a):null,o=n=>!r||$8(t,r,n.id).eligible;if(r&&e0(t,r)===A){let n=Mc(this,t,r);if(n?.alive!==!1&&(!n||o(n)))return n}return ase(this,t,A,r)[0]||null}",
    "_partyCandidate(t,A,a=null){let r=a?nt(t,a):null,o=n=>!r||$8(t,r,n.id).eligible&&gpmNativeOfficeAllowed(this,t,n,r),gpmCandidate=n=>!r||gpmNativeCandidateAllowed(this,t,A,n,r);if(r&&e0(t,r)===A){let n=Mc(this,t,r);if(n?.alive!==!1&&(!n||o(n)&&gpmCandidate(n)))return n}return ase(this,t,A,r).find(gpmCandidate)||null}");
  patched = replaceOnce(patched, "let o=fCt(e,t,A);if(o?.id===a.id)return a.id;if((t.cabinetIds||[]).includes(a.id))",
    "let o=fCt(e,t,A);if(o?.id===a.id)return a.id;if(!gpmPublicRoleEligibility(e,t,a,\"cabinetAppointment\",A))return null;if((t.cabinetIds||[]).includes(a.id))");
  patched = replaceOnce(patched, "rye(l),eje(B),CQ(e,B);let h=a.socialMind?",
    "rye(l),eje(B),CQ(e,B),gpmPublicOfficeTransition(e,a,B);let h=a.socialMind?");
  patched = replaceOnce(patched, "return eje(i),CQ(e,i),A.nextSocialMind&&_f",
    "return eje(i),CQ(e,i),gpmPublicOfficeTransition(e,r,i),A.nextSocialMind&&_f");
  patched = replaceOnce(patched, 'A==="gpm.historicalMap"?', 'A==="gpm.partyRolePolicy"?gpmRolePolicySnapshot(a):A==="gpm.historicalMap"?');
  const mortalityStart = "function u3r(e,t,a,r=1/12){";
  const mortalityEnd = "function d3r(e,t){";
  const nativeRandom = "rv(e)";
  const replaceMortality = replaceOnce.native ?? replaceOnce;
  const start = patched.indexOf(mortalityStart);
  const end = patched.indexOf(mortalityEnd, start + mortalityStart.length);
  const original = patched.slice(start, end);
  if (start < 0 || end < 0 || patched.indexOf(mortalityStart, start + 1) >= 0 ||
      patched.indexOf(mortalityEnd, end + 1) >= 0 || original.split(nativeRandom).length !== 5) {
    throw new Error("Faction leader lifecycle patch target changed");
  }
  const mortality = replaceMortality(original, "if(!i.alive)continue;let s=z2(i,t,a);",
    "if(!i.alive)continue;let gpmPeopleDraw=0,s=z2(i,t,a);");
  return replaceMortality(patched, original, mortality.replaceAll(nativeRandom, 'gpmFactionPeopleRandom(e,i,n,gpmPeopleDraw++)'));
}

function patchFactionPeopleRenderer(source, replaceOnce) {
  return replaceOnce(source, 'return!e.alive&&e.diedYear!=null&&a.push({y:e.diedYear,txt:o("fiche.life.died")})',
    `for (const period of e.gpmFactionCareer || []) {
      const name = y(period.factionName);
      if (Number.isInteger(period.sinceYear)) {
        const position = period.status === "acting" ? "acting faction leader" : "faction leader";
        a.push({ y: period.sinceYear, txt: "Became " + position + " for " + name });
      }
      if (Number.isInteger(period.untilYear)) a.push({ y: period.untilYear, txt: "Ended faction leadership for " + name });
    }
    return!e.alive&&e.diedYear!=null&&a.push({y:e.diedYear,txt:o("fiche.life.died")})`);
}

module.exports = {
  gpmResolveRoleEligibility, patchFactionPeopleWorker, patchFactionPeopleRenderer,
  workerFunctions: [
    ...roleRules, gpmFactionLeadershipCharter, gpmPersonRoleFacts, gpmFactionLeaderEligibility,
    gpmNativeCandidateAllowed, gpmPublicRoleEligibility, gpmNativeOfficeAllowed, gpmPublicOfficeTransition, gpmRolePolicySnapshot,
    gpmFactionLeaderRank, gpmCreateFactionLeader, gpmFactionLeadershipRecord, gpmFactionLeadershipClose,
    gpmFactionLeader, gpmFactionLeaderView, gpmFactionPeopleRandom,
  ],
};
