"use strict";

// Compiled PPO only. Bind the stock host's synchronous readers once per simulation.
// Never register a script, impersonate a trusted id, supply an action queue or
// share mutable state with optional mods. Read fresh views after every restore.
function ppoGeo(sim) {
  let reads = ppoSessions.get(sim);
  if (!reads) {
    const geo = iji({ sim, views: new WeakMap() }, Object.freeze({ phase: "read" }));
    reads = Object.freeze({
      get player() { return geo.player; },
      get day() { return geo.day; },
      get date() { return geo.date; },
      country: geo.country, countries: geo.countries, province: geo.province,
      choices: geo.laws.choices, movements: geo.movements.list,
      wars: geo.wars, conflict: geo.warfare.conflict
    });
    ppoSessions.set(sim, reads);
  }
  return reads;
}

// Changes to the register are prepared on detached countries before insertion.
// Never look through to another copy with the same key during a forecast.
function ppoCountry(sim, country) {
  return country && sim?.countries?.get(country.key) === country ? ppoGeo(sim).country(country.key) : null;
}

function ppoGovernment(sim, country) {
  const view = ppoCountry(sim, country);
  return view ? view.governmentPartyId : Vt(country);
}

function ppoLaw(sim, country, id) {
  const view = ppoCountry(sim, country);
  return view ? view.law(id) : country.laws?.[id];
}

function ppoLawChoices(sim, country, law, current) {
  if (ppoCountry(sim, country)) return ppoGeo(sim).choices(country.key, law.id) || [];
  return Q6(law, country, current);
}

function ppoPopulation(sim, country) {
  return ppoCountry(sim, country)?.populationM ?? country.pop;
}

function ppoMovements(sim, country) {
  const records = country.domestic?.movements;
  if (!records?.length) return [];
  // Riot and resolved claims are absent from the public movement summary.
  const rows = ppoGeo(sim).movements(country.key);
  return rows.filter((row, index) => {
    const original = records[index];
    return original?.id === row.id && !original.current?.riot && !original.claim?.resolved &&
      row.stageId === "mobilization" && !row.leadershipDemand &&
      Math.max(row.participantsM || 0, row.strikeWorkersM || 0) > 0;
  });
}

function ppoWarSide(sim, war, owner) {
  return ppoGeo(sim).conflict(war.id)?.participants.find(row => row.countryKey === owner)?.side;
}

// Work on the assembled worker only. These are PPO identifiers, not the game's
// minified code. Pin counts so new or missing sites require explicit review.
function bindPublicReads(source, geoCommand = false) {
  function edit(pattern, value, expected = 1) {
    let count = 0;
    source = source.replaceAll(pattern, (...args) => {
      count++;
      return typeof value === "function" ? value(...args) : value;
    });
    if (count !== expected) throw Error("Unexpected PPO API sites for " + pattern + ": " + count);
  }
  edit(/(?<![.\w$"])sim\.day\b/g, "ppoGeo(sim).day", geoCommand ? 262 : 271);
  edit("sim.playerKey", "ppoGeo(sim).player", geoCommand ? 53 : 70);
  edit("sim.date?.toISOString?.().slice(0, 10)", "ppoGeo(sim).date", 3);
  edit("sim.date?.getUTCFullYear?.()", "(Number(ppoGeo(sim).date?.slice(0,4)) || undefined)", 3);
  edit("sim.date?.getUTCMonth?.()", "(ppoGeo(sim).date ? Number(ppoGeo(sim).date.slice(5,7)) - 1 : undefined)");
  edit(/sim\.countries\.has\(([\w.]+)\)/g, (_, key) => "!!ppoGeo(sim).country("+key+")?.exists", 8);
  edit("sim.countries.get(state.childKey)?.a2", "ppoGeo(sim).country(state.childKey)?.a2");
  edit("countryName: country.name || country.key,", "countryName: ppoCountry(sim, country)?.name || country.name || country.key,");
  edit("const countries = [];\n    for (const foreign of sim.countries.values()) {",
    "const countries = [];\n    for (const view of ppoGeo(sim).countries()) {\n      const foreign = sim.countries.get(view.key);");
  edit("name: foreign.name || foreign.key,", "name: view.name || view.key,");
  edit("country.laws[entry.law.id]", "ppoLaw(sim, country, entry.law.id)");
  edit("country.laws?.[id]", "ppoLaw(sim, country, id)");
  edit("country.laws?.[law]", "ppoLaw(sim, country, law)");
  edit("br(country.laws[id])", "ppoLaw(sim, country, id)");
  edit("country.laws[lawId]", "ppoLaw(sim, country, lawId)", 2);
  edit("country.laws[law.id]", "ppoLaw(sim, country, law.id)");
  edit("gpmUprisingCharter(", "gpmUprisingCharter(sim, ", 3);
  edit("country.laws?.[law.id]", "ppoLaw(sim, country, law.id)");
  edit("country.laws?.[lawId]", "ppoLaw(querySim, country, lawId)");
  edit("Q6(law, country, current).filter", "ppoLawChoices(querySim, country, law, current).filter");
  for (const [name, count] of Object.entries({partyCongressStanding:3, partyMovementParticipation:3,
    partyOrganizingMovementRate:2, gpmPoliticalCrisisReach:2, gpmDomesticMemberEstimate:4})) {
    edit(name+"(country,", name+"(sim, country,", count);
  }
  edit(/\bcountry\.pop\b/g, "ppoPopulation(sim, country)", 8);
  edit("const unemployment = country.unemployment;", "const profile = ppoCountry(sim, country);\n  const unemployment = profile?.unemploymentPct ?? country.unemployment;");
  edit("const inflation = country.inflation;", "const inflation = profile?.inflationPct ?? country.inflation;");
  edit("-country.growth - .7", "-(profile?.growthPct ?? country.growth) - .7");
  edit("55 - country.stab", "55 - (profile?.stability ?? country.stab)");
  edit("54 - country.approval", "54 - (profile?.approval ?? country.approval)");
  edit("(country.domestic?.movements || []).filter(peacefulPartyMovement)", "ppoMovements(sim, country)", 3);
  edit("participantsM: movement.current.participantsM", "participantsM: movement.participantsM");
  edit("strikeWorkersM: movement.current.strikeWorkersM", "strikeWorkersM: movement.strikeWorkersM");
  edit("sim.world.provByKey.get(key)?.__name", "ppoGeo(sim).province(key)?.name", 2);
  edit("sim.world.provByKey.get(region.key)?.__name", "ppoGeo(sim).province(region.key)?.name");
  edit("sim.world.provByKey.get(region.key)?.__countryKey", "ppoGeo(sim).province(region.key)?.sovereignKey");
  edit("name: region.name || province.__name", "name: region.name || ppoGeo(sim).province(region.key)?.name || province.__name", 2);
  if (!geoCommand) {
    edit("const eligibleWars = [...sim.conflicts?.values?.() || []].filter",
      "const eligibleWars = ppoGeo(sim).wars().map(row => sim.conflicts.get(row.id)).filter");
    edit("side: war.participants[owner].side, status: war.status", "side: ppoWarSide(sim, war, owner), status: war.status");
    edit("war.startDay, war.status, war.participants[owner]?.side, owner,", "war.startDay, war.status, ppoWarSide(sim, war, owner), owner,");
  }
  edit(/\bVt\((country|parent)\)/g, (_, key) => "ppoGovernment(sim, "+key+")", 8);
  edit("vt(foreign)?.government?.leadPartyId!==donor.id", "ppoGovernment(sim, foreign)!==donor.id");
  edit("!country?.pop || !region.disruption", "!country || !ppoPopulation(sim, country) || !region.disruption");
  edit("enemyPop0: parent.pop", "enemyPop0: ppoPopulation(sim, parent)");
  edit("(parent.gdp || 0)", "((ppoCountry(sim, parent)?.gdpBn ?? parent.gdp) || 0)");
  edit("const country = sim.countries.get(key);\n    if (!country?.a2", "const country = ppoGeo(sim).country(key);\n    if (!country?.a2");
  edit("const country = sim.countries.get(outcome.polityKey);", "const country = ppoGeo(sim).country(outcome.polityKey);");
  edit("flagCode: country?.a2 || null", "flagCode: ppoCountry(sim, country)?.a2 || country?.a2 || null");
  edit("associatedFlagCode: associatedCountry.a2", "associatedFlagCode: ppoCountry(sim, associatedCountry)?.a2 || associatedCountry.a2");
  edit("const parentFlag = country.a2?.toLowerCase()", "const parentFlag = (ppoCountry(sim, country)?.a2 ?? country.a2)?.toLowerCase()");
  edit("child.key, name: child.name, lead: vt(child)?.government?.leadPartyId", "child.key, name: ppoCountry(sim, child)?.name ?? child.name, lead: ppoGovernment(sim, child) ?? undefined");
  edit("lead: vt(parent)?.government?.leadPartyId", "lead: ppoGovernment(sim, parent) ?? undefined");
  edit("|| parent.name;", "|| ppoCountry(sim, parent)?.name || parent.name;");
  edit("|| parent?.name,", "|| ppoCountry(sim, parent)?.name || parent?.name,");
  edit("|| child?.name || proposal.names", "|| ppoCountry(sim, child)?.name || child?.name || proposal.names");
  edit("state.breakawayName ||= child.name", "state.breakawayName ||= ppoCountry(sim, child)?.name || child.name");
  edit("outcome.regionLabels?.[key] || province.__name", "outcome.regionLabels?.[key] || ppoGeo(sim).province(key)?.name || province.__name");
  edit("name: province.__name, foothold", "name: ppoGeo(sim).province(province.__provId)?.name ?? province.__name, foothold");
  edit("name: headquarters?.province.__name", "name: ppoGeo(sim).province(headquarters?.province.__provId)?.name || headquarters?.province.__name");
  edit("regionName: province?.__name", "regionName: ppoGeo(sim).province(province?.__provId)?.name ?? province?.__name");
  if (!geoCommand) {
    edit(/const provinceSide = war\.participants\[province\.__countryKey\]\?\.side;(?=\s+const occupierSide)/g, "const view = ppoGeo(sim).province(province.__provId);\n  const provinceSide = war.participants[view?.sovereignKey ?? province.__countryKey]?.side;");
    edit("const occupierSide = war.participants[province.__occupier]?.side;", "const occupierSide = war.participants[view?.occupierKey ?? province.__occupier]?.side;");
  }
  edit("if (province.__countryKey !== country.key || province.__isCapital || province.__occupier ||",
    "const view = ppoGeo(sim).province(province.__provId);\n  if ((view?.sovereignKey ?? province.__countryKey) !== country.key || province.__isCapital || (view?.occupierKey ?? province.__occupier) ||");
  edit("return province.__pop <= population * .80", "return (view?.populationM ?? province.__pop) <= population * .80");
  const bindings = [ppoGeo, ppoGovernment, ppoCountry, ppoLaw, ppoLawChoices, ppoPopulation, ppoMovements, ppoWarSide];
  edit("function advancePartyModDay(sim) {", "const ppoSessions = new WeakMap();\n" +
    bindings.join("\n").replaceAll("\r\n","\n") + "\nfunction advancePartyModDay(sim) {");
  return source;
}
module.exports = { bindPublicReads };
