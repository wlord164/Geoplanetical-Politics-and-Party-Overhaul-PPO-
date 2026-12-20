"use strict";

function gpmCampaignOfficer(sim,country,party) {
  const person = gpmFactionPartyLeader(sim,country,party);
  if (!person?.alive || person.party !== party.id || person.inExileFrom || person.countryKey !== country.key) return null;
  return {id:person.id,name:person.styledName||person.name||person.id,role:person.role};
}

function gpmCampaignStop(sim,country,party,officer) {
  const mandate = party.gpmDomestic?.campaignOfficer;
  if (!mandate) return null;
  if (officer?.id !== mandate.id || officer?.role !== mandate.role) return "Campaign officer changed. Save the plan again to delegate to the current officer.";
  const target = party.gpmDomestic?.plan?.targetContestId;
  if (target && !gpmDomesticContestList(sim,country).some(c=>c.id===target && c.nextDay===mandate.electionDay)) {
    return "The target election changed. Review the campaign plan.";
  }
  return null;
}

function gpmIssueBinding(sim,country,party,issue) {
  const topics = {
    public_services:["health_coverage_entitlement","free_public_education","compulsory_schooling","paid_parental_leave"],
    jobs_wages:["minimum_wage","paid_annual_leave","union_freedom","strike_right","unemployment_insurance"],
    purchasing_power:["social_housing_target","pension_indexation","wage_indexation","minimum_wage_indexation"],
    civil_liberties:["assembly_right","voting_rights","union_freedom","strike_right","religion_in_education","home_schooling"]
  };
  const schedule = gpmDomesticContestList(sim,country,gpmDomesticPlanFor(country,party));
  const election = schedule[0];
  const officer = gpmCampaignOfficer(sim,country,party);
  const binding = {partyId:party.id,officer,contestId:election?.id,electionDay:election?.nextDay};
  if (!officer || phr(sim,country,party.id)) return binding;
  const choices = Ovo(sim,country,party.id,false);
  for (const id of topics[issue] || []) {
    const entry = choices.find(row=>row.law.id===id);
    if (!entry || !wAe(country,entry.law).ok || country.procedures?.some(p=>p.kind==="law" && p.lawId===id)) continue;
    const value = hr(entry.choice.value);
    const forecast = sim.forecastBillFor(country,entry.law,value,{sponsorKind:"party",sponsorPartyId:party.id});
    if (forecast?.fc && forecast.procedureKind && !forecast.decreed) {
      return {...binding,lawId:id,value,choiceId:entry.choice.id,current:hr(country.laws[id])};
    }
  }
  return binding;
}

function gpmIssueResult(sim,country,party,project) {
  const old = project.binding;
  if (!old) return null;
  const now = gpmIssueBinding(sim,country,party,project.issue);
  if (now.partyId!==old.partyId || !old.officer || now.officer?.id!==old.officer.id ||
      now.officer.role!==old.officer.role) return "Sponsor unavailable";
  if (now.contestId!==old.contestId || now.electionDay!==old.electionDay) return "Election changed";
  if (!old.lawId) return "Community campaign only";
  if (old.lawId!==now.lawId || now.choiceId!==old.choiceId || !Ur(now.value,old.value) || !Ur(now.current,old.current)) {
    return "Proposal no longer available";
  }
  return "Review proposal in Law Shortlist";
}

function gpmIssueSummary(binding,ui) {
  if (!binding) return "";
  const law = binding.lawId ? rn(binding.lawId) : "Community campaign only";
  return [law,binding.officer?.name,Number.isFinite(binding.electionDay) ? "Election "+ui.gameDate(binding.electionDay) : "",
    "Campaigns do not file or enact bills."].filter(Boolean).join(" · ");
}

function patchCampaign(source,replace,renderer) {
  function change(a,b){source=replace(source,a,b);}
  if (renderer) {
    const marker="function gpmIssueCampaignMarkup(view, ui) {";
    change(marker,gpmIssueSummary+"\n"+marker);
    change('const status = enabled ? "Staff automation is on." : "Staff automation is off.";','const status = enabled ? data.stopReason || ("Staff automation is on. "+(data.officer ? "Campaign officer · "+data.officer.name : "Legacy staff plan")) : "Staff automation is off.";');
    change("partyId: state.partyId, plan }", "partyId: state.partyId, plan, officerId:state.data.officer?.id }");
    change('contest: "The target contest has changed. Choose another contest.",','officer:"The campaign officer changed or is unavailable. Refresh the plan.", contest: "The target contest has changed. Choose another contest.",');
    const quote='form.querySelector("[data-gpm-issue-confirm]").disabled =';
    change(quote,'if (quote?.binding) { const note = document.createElement("small"); note.textContent = gpmIssueSummary(quote.binding,ui); form.querySelector("[data-gpm-issue-quote]").append(note); }\n    '+quote);
    change('recent.reason ? "Drive ended" : "Drive completed",','recent.reason ? "Drive ended" : "Drive completed", recent.outcome, recent.binding?.lawId ? rn(recent.binding.lawId) : "",');
    change("const name = rn(law.lawId);",'const name = rn(law.lawId) + (law.campaign ? " · Issue Campaign" : "");');
  } else {
    const marker = "function registerPartyDomestic() {";
    change(marker,[gpmCampaignOfficer,gpmCampaignStop,gpmIssueBinding,gpmIssueResult,marker].join("\n"));
    change("if (P3e(sim, country, party.id)) return plan.enabled ? plan : null;",
      "if (P3e(sim, country, party.id)) return plan.enabled && !gpmCampaignStop(sim,country,party,gpmCampaignOfficer(sim,country,party)) ? plan : null;");
    change("partyId, plan, contests, membership:", "partyId, plan, contests, officer:gpmCampaignOfficer(sim,country,party),stopReason:gpmCampaignStop(sim,country,party,gpmCampaignOfficer(sim,country,party)), membership:");
    const save="const state = gpmDomesticState(party);\n      state.plan = gpmDomesticNormalizePlan(input.plan);";
    change(save,`const plan = gpmDomesticNormalizePlan(input.plan);
      const officer = plan.enabled && gpmCampaignOfficer(sim,country,party);
      if (plan.enabled && (!officer || input.officerId!=null && input.officerId!==officer.id)) return {ok:false,reason:"officer"};
      const election = plan.targetContestId && gpmDomesticContestList(sim,country).find(c=>c.id===plan.targetContestId);
      if (plan.enabled && plan.targetContestId && !election) return {ok:false,reason:"contest"};
      const state = gpmDomesticState(party);
      state.campaignOfficer = officer ? {...officer,electionDay:election?.nextDay} : null;
      state.plan = plan;`);
    const quote="return { ...quote, token: !reason ? gpmIssueCampaignToken(quote) : null };";
    change(quote,"if (!reason && arguments.length <= 4) quote.binding = gpmIssueBinding(sim,country,party,issue);\n  "+quote);
    change("JSON.stringify([quote.issue, quote.method,", "JSON.stringify([quote.binding,quote.startDay,quote.issue, quote.method,");
    change('return { kind: "issue-campaign", issue, method, scope, targetId, startDay,','return { kind: "issue-campaign", binding:quote.binding, issue, method, scope, targetId, startDay,');
    change("Object.assign(recent, details, { contacts, regionalGain });","Object.assign(recent, details, { contacts, regionalGain, binding:project.binding, outcome:reason ? null : gpmIssueResult(sim,country,party,project) });");
    const sort="const margin = law => law.yes - (law.requiredVotes ?? Math.floor(law.total / 2) + 1);";
    change(sort,`for (const drive of party?.gpmOrganizing?.recent || []) {
    if (drive.outcome !== "Review proposal in Law Shortlist" || day-drive.finishedDay>90 || (drive.binding.electionDay??Infinity)<=day) continue;
    const row = laws.find(l=>l.lawId===drive.binding.lawId && Ur(l.value,drive.binding.value));
    if (row && !reason) row.campaign = drive.issue;
  }
  `+sort);
    change('laws.sort((a, b) => Number(b.passes)', 'laws.sort((a, b) => Number(!!b.campaign)-Number(!!a.campaign) || Number(b.passes)');
  }
  return source;
}
module.exports={patchCampaign};

