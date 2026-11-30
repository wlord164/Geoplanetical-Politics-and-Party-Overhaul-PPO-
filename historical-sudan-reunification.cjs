"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const worker = readFileSync(join(__dirname, "historical-sudan-reunification.js"), "utf8");

function patchSudanReunificationWorker(source, replaceOnce) {
  const hooks = [
    ['function gpmHistoricalStrength(sim, actorId, kind)', worker + '\nfunction gpmHistoricalStrength(sim, actorId, kind)'],
    ["let l=e.countries.get(t),c=Htt(e,s),u=pF(e,r,i,n,s);",
      "let l=e.countries.get(t),c=Htt(e,s),u=gpmHistoricalCivilWarTerms(e,r,i,n,s,undefined,\"negotiated-concession\");"],
    ["s=gJ(e,t,n.key,i.key),l=Htt(e,s),c=pF(e,t,n.key,i.key,s);",
      "s=gJ(e,t,n.key,i.key),l=Htt(e,s),c=gpmHistoricalCivilWarTerms(e,t,n.key,i.key,s);"],
    ["u=gJ(e,a,s.key,l.key,c),d=Htt(e,u),E=pF(e,a,s.key,l.key,u,c);",
      "u=gJ(e,a,s.key,l.key,c),d=Htt(e,u),E=gpmHistoricalCivilWarTerms(e,a,s.key,l.key,u,c,\"developer-override\");"],
    ["c=gJ(e,r,s.key,l.key,a),u=pF(e,r,s.key,l.key,c,a);",
      "c=gJ(e,r,s.key,l.key,a),u=gpmHistoricalCivilWarTerms(e,r,s.key,l.key,c,a);"],
    ["l=pF(e,t,a.winnerKey,a.loserKey,a.terms);",
      'l=gpmHistoricalCivilWarTerms(e,t,a.winnerKey,a.loserKey,a.terms);'],
    ["t.support.e<=0&&(!e.playerControlsGovernment(A)||gpmUprising.matches(e,t))&&mFt",
      "t.support.e<=0&&(!e.playerControlsGovernment(A)||gpmUprising.matches(e,t)||gpmSudanWarRow(e,t)||gpmHistoricalOpeningWar(e,t))&&mFt"],
    ["function*s_o(e,t){gpmHistoricalAdvance(e);", "function*s_o(e,t){gpmSudanReunify(e);gpmHistoricalSettleOpeningWars(e);gpmHistoricalAdvance(e);"],
    ['gpmUprising.settle(A);await this.commitTransportBoundary(A),this.invalidateDomainCallViews(a)',
      'gpmUprising.settle(A);gpmSudanReunify(A);gpmHistoricalSettleOpeningWars(A);await this.commitTransportBoundary(A),this.invalidateDomainCallViews(a)'],
    ['aidUntil: row.aidUntil, settlement: row.settlement || null',
      'aidUntil: row.aidUntil, settlement: row.settlement || null, administrationName: row.administrationName || null'],
    ["function EFt(e,t,A,a){if(gpmUprising.matches(e,t)&&a?.length)",
      "function EFt(e,t,A,a){if((gpmUprising.matches(e,t)||gpmSudanWarRow(e,t)||gpmHistoricalOpeningWar(e,t))&&a?.length)"],
  ];
  return hooks.reduce((code, [before, after]) => replaceOnce(code, before, after), source);
}

function patchSudanReunificationRenderer(source, replaceOnce) {
  const changes = [
    ['(previous.startsWith("ppo-uprising-") || key.startsWith("ppo-uprising-"))',
      '(previous.startsWith("ppo-uprising-") || key.startsWith("ppo-uprising-") || previous === "gpm-historical-sdn-rsf" || key === "gpm-historical-sdn-rsf")'],
    ['"native-settlement": "War settlement",',
      '"native-settlement": "War settlement", "tasis-reunification": "Reunification under Tasis", "saf-reunification": "Reunification under the Sudanese government",'],
  ];
  return changes.reduce((code, [before, after]) => replaceOnce(code, before, after), source);
}

module.exports = { patchSudanReunificationWorker, patchSudanReunificationRenderer };
