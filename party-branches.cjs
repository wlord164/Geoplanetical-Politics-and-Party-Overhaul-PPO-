"use strict";

function gpmBranchPlan(sim, country, party, region, currents) {
  const day = sim.day || 0;
  const regional = party.gpmRegional;
  const local = regional?.regions?.[region.key];
  const branch = local?.branch;
  const contacts = branch?.contacts || 0;
  const projects = regional?.projects || [];
  const pending = projects.find(p => p.kind === "branch" && p.key === region.key);
  const options = [];
  const add = (action, label, cash, activistsK, days, doctrineId = null) => {
    const cancel = action === "cancel";
    const reason = cancel ? null :
      !gpmDomesticEligibleParty(country, party, true) || party.legal === false ? "Branch suspended" :
      projects.length >= gpmCampaignRulesFor(sim).maxRegionalProjects || projects.some(p => p.key === region.key) ? "Regional projects busy" :
      gpmIssueCampaignOverlap(party, [], region.key) ? "Issue campaign in progress" :
      party.organization.treasuryM < cash ? "Insufficient funds" :
      party.organization.activistsK < activistsK ? "Insufficient free activists" :
      action === "recruit" && !gpmDomesticMemberEstimate(country, party, "current", activistsK, day) ? "Membership at capacity" : null;
    const token = JSON.stringify([country.key,party.id,region.key,day,action,doctrineId,contacts,
      local?.branchRevision || 0, pending?.startDay, cash, activistsK, days]);
    options.push({ok:!reason, reason, token, label, action, cash, activistsK, endDay:day+days, doctrineId});
  };
  if (pending) add("cancel","Cancel work and return activists",0,0,0);
  else if (!branch) add("register","Register local branch",.005,.05,7);
  else {
    if (contacts < 500) add("contacts","Meet local residents",.002,.05,7);
    if (contacts > 0) {
      for (const current of currents) add("recruit","Recruit into "+current.label,.003,.05,14,current.id);
      if (!currents.length) add("recruit","Recruit unaffiliated members",.003,.05,14);
    }
  }
  return {registered:!!branch,contacts,options};
}

function gpmBranchApply(sim,country,input) {
  if (country.key !== sim.playerKey || mA(country) !== input.partyId) return {ok:false,reason:"party"};
  const party = _O(country,input.partyId);
  const province = partyRegionalProvince(sim,country,input.provinceId,input.provinceKey);
  if (!province || !party?.organization) return {ok:false,reason:"region"};
  const key = province.__provKey;
  const currents = gpmCongressCurrentDoctrines(gpmPartyIdentity(party));
  const quote = gpmBranchPlan(sim,country,party,{key},currents).options.find(o=>o.token===input.quoteToken);
  if (!quote?.ok) return {ok:false,reason:"stale"};
  const record = party.gpmRegional ??= {regions:{},projects:[],headquarters:null};
  const local = record.regions[key] ??= {presence:0};
  local.branchRevision = (local.branchRevision || 0) + 1;
  if (quote.action === "cancel") {
    const project = record.projects.find(p=>p.kind==="branch" && p.key===key);
    project.cancelled = true;
    advancePartyRegionalCampaign(sim,country,party);
  } else {
    const org = party.organization;
    org.activistsK = ap(org.activistsK - quote.activistsK);
    org.treasuryM = partyForeignFundingTreasury(party,gpmDomesticMoney(org.treasuryM - quote.cash));
    record.projects.push({kind:"branch",key,id:province.__provId,action:quote.action,doctrineId:quote.doctrineId,
      startDay:sim.day,endDay:quote.endDay,activistsK:quote.activistsK});
    gpmDomesticReceipt(sim,country,party,"branch",{cashM:-quote.cash,activistsK:-quote.activistsK,details:key});
  }
  return {ok:true,changed:true,endDay:quote.endDay,action:quote.action};
}

function gpmBranchFinish(sim,country,party,project,local) {
  if (project.action === "register" && !local.branch) {
    local.branch = {registeredDay:project.endDay,contacts:0};
    return "registered";
  }
  const branch = local.branch;
  if (!branch) return "cancelled";
  if (project.action === "contacts") {
    const contacts = Math.min(500-branch.contacts,90);
    branch.contacts += contacts;
    gpmDomesticReceipt(sim,country,party,"branch-contacts",{contacts,details:project.key});
    return "contacts";
  }
  const id = project.doctrineId;
  if (project.action !== "recruit" || branch.contacts <= 0 ||
      id && !gpmCongressCurrentDoctrines(gpmPartyIdentity(party)).some(row=>row.id===id)) return "cancelled";
  const members = gpmDomesticEarnMembers(sim,country,party,"current",Math.min(project.activistsK,branch.contacts/1800),project.endDay);
  if (!members) return "capacity";
  branch.contacts -= members;
  if (id) {
    const counts = gpmCongressCurrentState(party).affiliations;
    counts[id] = (counts[id] || 0) + members;
  }
  gpmDomesticReceipt(sim,country,party,"branch-recruitment",{members,contacts:-members,details:id||project.key});
  return "recruited";
}

function gpmBranchTools(region,state,ui) {
  const plan = region.branch;
  if (!plan) return "";
  const title = plan.registered ? "Local branch · "+plan.contacts+" contacts" : "No registered branch";
  return '<article><strong>'+h(title)+'</strong>'+plan.options.map((option,i)=>{
    const kind = "branch-"+i;
    const disabled = !option.ok || state.busy || state.pending.has(kind);
    const cost = option.action === "cancel" ? "Spent funds are retained by the project." :
      "$"+Math.round(option.cash*1e6)+" · "+Math.round(option.activistsK*1000)+" activists until "+ui.gameDate(option.endDay);
    return '<div><button type="button" class="k" data-gpm-region-action="'+kind+'" aria-disabled="'+disabled+'">'+
      h(option.label)+'</button> <small>'+h(option.reason || cost)+'</small></div>';
  }).join("")+'</article>';
}

function patchBranches(source,replace,renderer) {
  function change(a,b) { source=replace(source,a,b); }
  if (renderer) {
    const name = "function gpmRegionalActionName(kind) {";
    change(name,gpmBranchTools+"\n"+name+'\n  if (kind === "branch") return "Local branch";');
    const paint = "tools.innerHTML = gpmRegionalInlineTools(current, state.data, state, state.view, ui)";
    change(paint,paint+" + gpmBranchTools(current,state,ui)");
    change("const quote = region?.quotes[kind];",'const branch = kind.startsWith("branch-"); const quote = branch ? region?.branch?.options[Number(kind.slice(7))] : region?.quotes[kind];');
    change('verb: "gpm.party.regional." + kind','verb: "gpm.party.regional." + (branch ? "branch" : kind)');
    change('state.pending.set(kind, result.endDay);','if (!branch) state.pending.set(kind, result.endDay);');
    change('state.status = result?.ok ? "Project scheduled for "', 'state.status = result?.action === "cancel" ? "Branch work cancelled." : result?.ok ? "Project scheduled for "');
  } else {
    const start = "function registerPartyRegionalCampaign() {";
    change(start,[gpmBranchPlan,gpmBranchApply,gpmBranchFinish,start,'  Ktr("gpm.party.regional.branch",{apply:gpmBranchApply});'].join("\n"));
    const eligible = "const eligible = partyRegionalProjectEligible(sim, country, party, project, hadHeadquarters);";
    change(eligible,'const eligible = (project.kind !== "branch" || !project.cancelled && gpmDomesticEligibleParty(country,party,true)) && partyRegionalProjectEligible(sim, country, party, project, hadHeadquarters);');
    const finish = 'let result = "completed";\n    if (project.kind === "rally")';
    change(finish,'let result = "completed";\n    if (project.kind === "branch") result = gpmBranchFinish(sim,country,party,project,local);\n    else if (project.kind === "rally")');
    const totals = "const population = forecast.totalsAt(day).population;";
    change(totals,totals+"\n  const branchCurrents = gpmCongressCurrentDoctrines(gpmPartyIdentity(party));");
    const row = "id: region.id, key: region.key, name: region.name, pop: region.pop,";
    change(row,row+"\n        branch: gpmBranchPlan(sim,country,party,region,branchCurrents),");
  }
  return source;
}
module.exports={patchBranches};
