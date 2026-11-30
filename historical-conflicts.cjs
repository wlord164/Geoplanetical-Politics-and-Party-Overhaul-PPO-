"use strict";

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { applyHistoricalCutoff } = require("./historical-cutoff.cjs");
const victoryDefinitions = require("./historical-victories.cjs");
const { readHistoricalFactionReview } = require("./historical-faction-review.cjs");
const { reviewHistoricalStrength } = require("./historical-strength.cjs");
const { readIdentities } = require("./historical-identities.cjs");
const regionalReview = require("./historical-faction-review.json");
const opening = require("./historical-opening-governments.cjs");
const asiaContested = require("./historical-contested-opening.json");

const asOf = "2026-01-01";
const dataFiles = ["historical-pilots.json", "historical-world.json"];
const mapIdentities = {
  "sdn-rsf": ["Rapid Support Forces", "#b8788d"],
  "mmr-sspc": ["Myanmar Military", "#829099"],
  "mmr-nug": ["National Unity Government", "#e37269"],
  "mmr-aa": ["Arakan Army", "#e6a244"],
  "mmr-kio": ["Kachin Independence Army", "#55bd89"],
  "mmr-knu": ["Karen National Union", "#708cef"],
  "mmr-cnf": ["Chin National Front", "#b180e4"],
  "mmr-cndf": ["Chin National Defence Force", "#e78bb8"],
  "mmr-knpp": ["Karenni Army", "#59c3db"],
  "mmr-mndaa": ["Kokang (MNDAA)", "#da8964"],
  "mmr-tnla": ["Ta’ang (TNLA)", "#a5bd58"],
  "mmr-uwsa": ["Wa State", "#48a4a5"],
  "ucdp-actor-6716": ["JNIM", "#54c6a0"],
  "is-sahel": ["ISSP", "#dba852"],
  "ucdp-actor-8822": ["Azawad Liberation Front", "#9990e6"],
};
const organizedCrimeActors = new Set([
  "ucdp-actor-3107", "ucdp-actor-3108", "ucdp-actor-3110",
  "ucdp-actor-772", "ucdp-actor-4462", "ucdp-actor-3176", "ucdp-actor-6936",
  "ucdp-actor-8285", "ucdp-actor-8388", "ucdp-actor-8586", "ucdp-actor-8294",
  "ucdp-actor-1151", "ucdp-actor-1152", "ucdp-actor-775", "ucdp-actor-7256",
  "ucdp-actor-7795", "ucdp-actor-7796", "ucdp-actor-7984", "ucdp-actor-6009",
  "ucdp-actor-8006", "ucdp-actor-8588", "ucdp-actor-9341", "ucdp-actor-8095",
  "ucdp-actor-9392", "ucdp-actor-7618", "ucdp-actor-9755", "ucdp-actor-793",
  "ucdp-actor-7971", "ucdp-actor-8009", "ucdp-actor-9053", "ucdp-actor-9404",
  "ucdp-actor-9403", "ucdp-actor-8442", "ucdp-actor-8866", "ucdp-actor-7930",
  "ucdp-actor-8986", "ucdp-actor-8987", "ucdp-actor-9782", "ucdp-actor-9783",
  "ucdp-actor-7214", "ucdp-actor-7922", "ucdp-actor-9067",
]);
const organizedCrimeFronts = new Set(["ucdp-state-17970", "warwatch-3416", "warwatch-707", "warwatch-711"]);

function readCatalog() {
  const actors = [];
  const conflicts = [];
  const covered = new Map();
  for (const file of dataFiles) {
    const filename = join(__dirname, file);
    if (!existsSync(filename)) throw new Error("Missing conflict data: " + file);
    const data = JSON.parse(readFileSync(filename, "utf8"));
    actors.push(...data.actors);
    conflicts.push(...data.conflicts);
    for (const [id, canonical] of Object.entries(data.covered || {})) covered.set(id, canonical);
  }

  const actorById = new Map();
  for (const actor of actors) {
    if (actorById.has(actor.id) || !actor.name || !/^[a-z\d:-]+$/.test(actor.id)) {
      throw new Error("Invalid or duplicate historical actor: " + actor.id);
    }
    actorById.set(actor.id, actor);
  }
  const result = { version: 2, asOf, conflicts: [], legacyOnly: [], actors: {} };
  const baseline = conflicts.map(conflict => ({ ...conflict }));
  const conflictIds = new Set();
  const audit = JSON.parse(readFileSync(join(__dirname, "historical-cutoff.json"), "utf8"));
  const current = applyHistoricalCutoff(conflicts, actors, audit);
  const currentIds = new Set(current.map(row => row.id));
  for (const conflict of [...current, ...baseline.filter(row => !currentIds.has(row.id))]) {
    const { id, name, countryKeys, sides, sources, status, kind } = conflict;
    if (covered.has(id)) continue;
    if (!id || !name || conflictIds.has(id) || !countryKeys?.length || !sources?.length ||
        !["active", "ceasefire", "occupation", "dormant", "uncertain"].includes(status) ||
        !["civil", "interstate", "nonstate", "insurgency"].includes(kind) ||
        sides?.length !== 2 || sides.some(side => !side.length) ||
        (conflict.defenderActor != null && !sides.flat().includes(conflict.defenderActor)) ||
        new Set(sides.flat()).size !== sides.flat().length) {
      throw new Error("Invalid or duplicate historical conflict: " + id);
    }
    conflictIds.add(id);
    for (const actorId of new Set([...sides.flat(), ...(conflict.associatedActorIds || []), ...(conflict.regions || []).flatMap(region =>
      [region.controller, region.administrator]).filter(Boolean)])) {
      if (!actorById.has(actorId)) throw new Error(`Unknown historical actor ${actorId} in ${id}`);
      result.actors[actorId] = actorById.get(actorId);
    }
    const keys = countryKeys.map(key => /^\d+$/.test(key) ? String(Number(key)) : String(key));
    const target = currentIds.has(id) ? result.conflicts : result.legacyOnly;
    const parties = sides.flat().filter(actorId => !["government", "state", "state-force"].includes(actorById.get(actorId)?.kind));
    const crimeReport = organizedCrimeFronts.has(id) || parties.some(actorId => organizedCrimeActors.has(actorId));
    const strategicOnly = crimeReport && parties.every(actorId => organizedCrimeActors.has(actorId));
    target.push({ ...conflict, crimeReport, strategicOnly, asOf, countryKeys: [...new Set(keys)] });
  }
  for (const [id, canonical] of covered) {
    if (!conflictIds.has(canonical)) throw new Error(`Invalid historical conflict alias ${id}: ${canonical}`);
  }
  if (result.conflicts.filter(row => row.mode === "stock").length !== 1) {
    throw new Error("The historical catalog must reference exactly one stock war");
  }
  const currentActors = new Set(result.conflicts.flatMap(row => [...row.sides.flat(), ...(row.associatedActorIds || []), ...
    (row.regions || []).flatMap(region => [region.controller, region.administrator]).filter(Boolean)]));
  result.legacyActors = Object.fromEntries(Object.entries(result.actors).filter(([id]) => !currentActors.has(id)));
  for (const id of Object.keys(result.legacyActors)) delete result.actors[id];
  for (const actor of [...Object.values(result.actors), ...Object.values(result.legacyActors)]) {
    const identity = mapIdentities[actor.id];
    if (identity) [actor.wartimeMapName, actor.mapColor] = identity;
    if (organizedCrimeActors.has(actor.id)) actor.strategicOnly = true;
    if (/^\d+$/.test(actor.countryKey)) actor.countryKey = String(Number(actor.countryKey));
    const flagAssociation = actor.countryFlagAssociation;
    if (flagAssociation && (!actor.countryKey || typeof flagAssociation.label !== "string" || !flagAssociation.label.trim() ||
        !/^https:\/\//.test(flagAssociation.source))) throw new Error("Invalid country flag association: " + actor.id);
    const poolId = actor.strength?.sharedPoolId;
    const owner = poolId && actorById.get(poolId);
    if (poolId && (!owner || poolId === actor.id || owner.strength?.sharedPoolId ||
        !Number.isFinite(owner.strength?.gamePersonnel) || owner.strength.gamePersonnel <= 0 ||
        actor.strength.gamePersonnel != null)) {
      throw new Error("Invalid historical shared force pool: " + actor.id);
    }
    for (const estimate of actor.strength?.components || []) {
      if (!["regulars", "reserves", "allies", "cumulative-recruits", "authorized-positions"].includes(estimate.kind) ||
          !estimate.estimate?.trim() || !/^\d{4}(-\d{2})?(-\d{2})?$/.test(estimate.asOf) ||
          estimate.asOf > asOf || !/^https?:\/\//.test(estimate.source)) {
        throw new Error("Invalid historical strength component: " + actor.id);
      }
    }
  }
  reviewHistoricalStrength(result);
  const colorsUsed = new Set(Object.values(mapIdentities).map(([, color]) => color));
  const factionActors = Object.values(result.actors).filter(actor =>
    !actor.mapColor && !["state", "state-force", "government"].includes(actor.kind)).sort((a, b) => a.id.localeCompare(b.id, "en"));
  for (const [index, actor] of factionActors.entries()) {
    const hue = Math.round((index * 137.508) % 360);
    const saturation = 58 + Math.floor(index / 40) * 4;
    let lightness = 59 + index % 4 * 5;
    let color = `hsl(${hue} ${saturation}% ${lightness}%)`;
    while (colorsUsed.has(color)) color = `hsl(${hue} ${saturation}% ${++lightness}%)`;
    actor.mapColor = color;
    colorsUsed.add(color);
  }
  result.victories = {};
  for (const [id, plans] of Object.entries(victoryDefinitions)) {
    const conflict = result.conflicts.find(row => row.id === id);
    if (!conflict || conflict.native || conflict.mode === "stock") throw new Error("Invalid victory conflict " + id);
    result.victories[id] = {};
    for (const [actorId, plan] of Object.entries(plans)) {
      const actor = result.actors[actorId];
      const title = plan.title || actor?.victoryName;
      if (!title || (!plan.regionalOnly && Array.from(title).length > 40) || !conflict.sides.flat().includes(actorId) ||
          !conflict.countryKeys.includes(plan.countryKey) || !plan.regime ||
          !["national", "autonomy", "independence"].includes(plan.scope) ||
          ((plan.regionalOnly || plan.scope !== "national") && !plan.regionKeys?.length)) {
        throw new Error("Invalid victory profile " + id + " / " + actorId);
      }
      result.victories[id][actorId] = { title, administration: actor.victoryAdministration || actor.administrationName,
        government: actor.victoryGovernment, ...plan };
    }
  }
  for (const front of result.conflicts) {
    if (front.native || front.mode === "stock" || front.status === "occupation") continue;
    for (const [actorId, record] of Object.entries(regionalReview.fronts[front.id] || {})) {
      if (result.victories[front.id]?.[actorId] || record.scope !== "local" ||
          !record.title || !record.countryKey || !record.regionKeys?.length || !record.policies?.length) continue;
      if (!front.sides.flat().includes(actorId) || !front.countryKeys.includes(record.countryKey)) {
        throw new Error("Local victory outside the front: " + front.id + "/" + actorId);
      }
      (result.victories[front.id] ??= {})[actorId] = {
        scope: "autonomy", regionalOnly: true, mixed: true, regime: "regional_council",
        title: record.title, countryKey: record.countryKey, regionKeys: record.regionKeys,
        administration: record.administration || null, government: record.government || null,
        regionalLaws: record.policies,
      };
    }
  }
  result.factionReview = readHistoricalFactionReview(result, regionalReview);
  for (const [id, identity] of Object.entries(readIdentities())) {
    const actor = result.actors[id] || result.legacyActors[id];
    if (!actor) throw new Error("Unknown historical identity: " + id);
    actor.identity = identity;
  }
  const claimedOpeningRegions = new Set();
  for (const [id, government] of Object.entries({ ...opening.governments, ...opening.addSubdividedGovernments(result) })) {
    const front = result.conflicts.find(row => row.id === id);
    const sides = front?.sides;
    const party = sides?.findIndex(side => side.includes(government.actorId));
    const actor = result.actors[government.actorId];
    if (!(party >= 0) || !sides[1 - party].includes(government.parentActorId) || !actor ||
        !front.countryKeys.includes(government.parentKey) || actor.countryKey && actor.countryKey !== government.parentKey ||
        !government.provinceKeys.length || !government.sources.length) throw new Error("Invalid opening government " + id);
    for (const key of government.provinceKeys) {
      if (claimedOpeningRegions.has(key)) throw new Error("Conflicting opening province " + key);
      claimedOpeningRegions.add(key);
    }
    front.openingGovernment = government;
    actor.countryKey ??= government.parentKey;
    actor.mapColor = government.color;
    actor.wartimeMapName = government.mapName || actor.shortName || actor.name;
    const regions = new Map((front.regions || []).map(region => [region.key, region]));
    for (const key of government.provinceKeys) {
      regions.set(key, { ...regions.get(key), key, ...(government.provinceNames?.[key] ? { name: government.provinceNames[key] } : {}),
        controller: government.actorId, administrator: government.actorId,
        contested: false, note: "Documented wartime administration at the January 2026 opening." });
    }
    front.regions = [...regions.values()];
    front.sources = [...new Set([...front.sources, ...government.sources])];
  }
  for (const [id, contested] of Object.entries({ ...opening.contested, ...asiaContested })) {
    const front = result.conflicts.find(row => row.id === id);
    if (!front) throw new Error("Unknown contested front " + id);
    const regions = new Map((front.regions || []).map(region => [region.key, region]));
    for (const { key, name, dominantActorId, secondaryActorId, dominance, color, source, note } of contested) {
      if (claimedOpeningRegions.has(key) || ![dominantActorId, secondaryActorId].every(actor => !actor || result.actors[actor])) {
        throw new Error("Invalid contested authority " + id + " / " + key);
      }
      regions.set(key, { ...regions.get(key), key, ...(name ? { name } : {}), contested: true,
        ...(dominantActorId ? { controller: dominantActorId, administrator: dominantActorId } : {}),
        dominantActorId, secondaryActorId, dominance, color: result.actors[dominantActorId]?.mapColor || color, note });
      if (source && !front.sources.includes(source)) front.sources = [...front.sources, source];
    }
    front.regions = [...regions.values()];
  }
  return result;
}

function patchHistoricalConflictsWorker(source, replaceOnce) {
  const catalog = readCatalog();
  const worker = ["historical-victory-government.js", "historical-victory-regions.js", "historical-victory-worker.js",
    "historical-conflicts-worker.js", "historical-war-view.js"].map(file => readFileSync(join(__dirname, file), "utf8")).join("\n");
  const anchors = [
    ["registerPartyCongressSize();\nconst gpmUprisingOfficialNames",
      "registerPartyCongressSize();\nconst gpmHistoricalCatalog = " + JSON.stringify(catalog) + ";\n" +
      worker + "\nconst gpmUprisingOfficialNames"],
    ["this.sim=g,!r&&gpmUprising.captureStartingIdentities(g)",
      "(r?(gpmSudanRestoreIdentity(g),gpmHistoricalRestoreOpeningCapitals(g),gpmHistoricalRestoreNativeWars(g)):await gpmHistoricalInitialize(g,this.commitTransportBoundary)),this.sim=g,!r&&gpmUprising.captureStartingIdentities(g)"],
    ["this.bindDomainEvents(),this.commit();let S=this.status(!0)",
      'this.bindDomainEvents(),gpmCheckWarEntry(g,r?"load":"new"),this.commit();let S=this.status(!0)'],
    ["flushDomainEvents(){if(this.fault||this.sim?._dayJob)return 0;let t=",
      "flushDomainEvents(){if(this.fault||this.sim?._dayJob)return 0;gpmCheckWarEntry(this.sim);let t="],
    ["VZt=Object.freeze({\"war.ai_started\"",
      "VZt=Object.freeze({\"military.support_activated\":Li(\"war\",[\"supportId\",\"conflictId\",\"donorKey\",\"recipientKey\",\"shippedUnits\",\"promisedUnits\",\"shippedAmmunitionLots\",\"promisedAmmunitionLots\"],[\"donorKey\",\"recipientKey\"]),\"military.support_refused\":Li(\"war\",[\"supportId\",\"conflictId\",\"donorKey\",\"recipientKey\",\"modeId\"],[\"donorKey\",\"recipientKey\"]),\"war.ai_started\""],
    ["promisedAmmunitionLots:Math.trunc(Rt(l.ammunitionLots))},{category:\"guerre\",severity:\"info\",interrupt:\"none\"})",
      "promisedAmmunitionLots:Math.trunc(Rt(l.ammunitionLots))},{category:\"guerre\",severity:\"info\",interrupt:\"none\",audience:{countryKeys:[t.donorKey,t.recipientKey]}})"],
    ['responderKey:a.modeId==="request"?a.donorKey:a.recipientKey},{category:"diplomatie",severity:"info",interrupt:"none"})',
      'responderKey:a.modeId==="request"?a.donorKey:a.recipientKey},{category:"diplomatie",severity:"info",interrupt:"none",audience:{countryKeys:[a.donorKey,a.recipientKey]}})'],
    ["V(e,\"war.player_attacked_news\",{aggressorKey:n.key,playerKey:i.key}",
      "V(e,\"war.player_attacked_news\",{warId:\"player:\"+t,aggressorKey:n.key,playerKey:i.key}"],
    ["function Ks(e){return Tde.byCountry&&Tde.byCountry[e]||\"generic\"}",
      "function Ks(e){return Tde.byCountry&&Tde.byCountry[gpmHistoricalCultureCountry(e)]||\"generic\"}"],
    ['role:e.role||null,_station:e._station||null,...$f(e,{people:t})}:null}var mp=',
      'role:e.role||null,_station:e._station||null,...$f(e,{people:t}),...e.gpmHistoricalPerson?{gpmHistoricalPerson:e.gpmHistoricalPerson}:{}}:null}var mp='],
    ['(A==="gpm.uprising"?',
      '(A==="gpm.historicalMap"?gpmHistoricalMapView(a):A==="gpm.historicalConflicts"?gpmHistoricalView(a,t.params||{}):A==="gpm.uprising"?'],
    ['gpmUprisingFlags:gpmUprising.flags(e)', 'gpmUprisingFlags:gpmUprising.flags(e),gpmHistoricalFlags:gpmHistoricalFlags(e)'],
    ["function*s_o(e,t){gpmUprising.settle(e);",
      "function*s_o(e,t){gpmHistoricalAdvance(e);gpmUprising.settle(e);"],
    ["e.domesticSectorAvailability[zn[t]]:1,0,1),D=o?",
      "e.domesticSectorAvailability[zn[t]]:1,0,1)*(q8(e)?.gpmHistoricalSupplyFactor??1),D=o?"],
    ["return e.conflicts.set(t.id,t),z8t(e,t),t}function VOA",
      "return e.conflicts.set(t.id,t),gpmHistoricalLinkNativeWar(e,t),z8t(e,t),t}function VOA"],
    ["function cb(e,t){let A=t?.id;if(!A)return!1;",
      "function cb(e,t){let A=t?.id;if(!A)return!1;gpmHistoricalCloseNative(e,t);"],
    ["if(!Ao(r,s)||!c||l?.side===c.side)return{ok:!1,reasonId:\"combatant\"};",
      "if(!Ao(r,s)||!Ao(r,n.__countryKey)||!c||l?.side===c.side)return{ok:!1,reasonId:\"combatant\"};if(!gpmHistoricalCheckOccupation(e,r,n))return{ok:!1,reasonId:\"regional_war_scope\"};"],
    ["y&&t.has(h)&&v&&b&&r(v)&&v.side!==b.side||(Lzt(p,f)",
      "y&&t.has(h)&&v&&b&&r(v)&&r(b)&&v.side!==b.side||(Lzt(p,f)"],
    ['if(n&&e.countries?.has?.(i)&&a(s)&&l&&s.side!==l.side)continue;',
      'if(n&&e.countries?.has?.(i)&&a(s)&&l&&a(l)&&s.side!==l.side)continue;'],
    ["function Rua(e,t,A){let a=e.world.provinces||[],r=new Set,o=new Set,n=0;for(let i=0;i<a.length;i++){let s=a[i];if(!(!s||!t.has(kua(s))))for(let l of s.__adjAll||[]){let c=a[l];!c||!A.has(kua(c))||(r.add(i),o.add(l),n++)}}",
      "function Rua(e,t,A,controller=kua){let a=e.world.provinces||[],r=new Set,o=new Set,n=0;for(let i=0;i<a.length;i++){let s=a[i];if(!(!s||!t.has(controller(s))))for(let l of s.__adjAll||[]){let c=a[l];!c||!A.has(controller(c))||(r.add(i),o.add(l),n++)}}"],
    ['e._onWarEnd&&e._onWarEnd(c),gpmUprising.record(e,i,A)',
      'e._onWarEnd&&e._onWarEnd(c),gpmUprising.record(e,i,A),gpmHistoricalCloseNative(e,i,A)'],
  ];
  return anchors.reduce((code, [anchor, replacement]) => replaceOnce(code, anchor, replacement), source);
}

module.exports = { readCatalog, patchHistoricalConflictsWorker };
