"use strict";
// Insertions are PPO-owned. Matching fails at build time if the upstream code moves.
function reconcileEra(e) {
  const removed = e.eu?.parliament?.delegations?.filter(d=>!e.eu.members.has(d.countryKey)) || [];
  for (const d of removed) ioo(e,d.countryKey);
  for (const org of e.organizations?.values() || []) {
    if (P3t(e,org)) hL(e,org);
  }
  // The transfer has already moved the assets. Only retire empty records.
  const h=e.safeHavens, crypto=h?.crypto;
  const empty=(row,keys)=>row && keys.every(k=>row[k]==null || row[k]===0);
  for (const id of Object.keys(h?.cb||{})) {
    if(e.countries.has(id)) continue;
    const bank=h.cb[id];
    if(!empty(bank,["goldT","goldBookBn","goldCostBn","saleT","frozenBn","pendingBn","sellToT"]) ||
       bank.forcedSale || bank.fix || crypto?.cb?.[id]) continue;
    const hh=crypto?.hh?.[id], miner=crypto?.mining?.byCountry?.[id];
    if(hh&&!empty(hh,["btc","eth","bookBn","stableBn"])) continue;
    if(miner&&(!empty(miner,["twh","heldBtc","stateTWh","twhJ0"])||miner.stateCut)) continue;
    if(miner) delete crypto.mining.byCountry[id];
    if(hh) delete crypto.hh[id];
    if(crypto?.adoption) delete crypto.adoption[id];
    delete h.cb[id];
  }
}

function permittedGeoRead(command,args) {
  // Unclassified commands fail closed outside the government. Dashboard polling
  // and story/UI preferences must still work when leading an opposition party.
  switch(command) {
    case "era": return !args.length || ["skip","state","status"].includes(args[0]);
    case "gsaga": return !args.length || ["journal","state","close","reopen","off","on","lang"].includes(args[0]);
    case "era_poll": case "gsaga_poll": case "gui_goods": case "gui_labels": case "gui_news":
    case "gui_hist": case "unrest_state": case "unrest_sep_state": case "sector_invest_list":
    case "blocs_state": case "tech_list": case "focus_tree": case "focus_state": case "leader_list":
    case "leader_info": case "dip_state": case "dip_sanc": case "dip_inbox": case "dip_poll":
    case "mod_state": case "gpm_lists": case "company_table": case "company_list": case "company_hist":
    case "invest_abroad_quote": case "invest_abroad_list": case "defense_quote": case "world_leaders":
    case "hist_get": case "prov_info": case "whoami": case "inspect_province": return true;
    case "gcm_state": case "gcm_wars": case "gcm_units": case "gcm_reports": case "gcm_ustats":
    case "gcm_ws": case "gcm_forms": case "gcm_auto": case "gcm_ammo": case "gcm_arms":
    case "gcm_svc": case "gcm_ems": case "gcm_nuke": case "gcm_modern": return !args.length;
    default: return false;
  }
}

function contested(e,key) {
  // The PPO case helper lives inside the uprising module closure. Resolve
  // its saved parent link here without calling across that private scope.
  const id=String(key), country=e.countries.get(id);
  const parent=country?.gpmUprisingParentKey ||
    (id.startsWith("ppo-uprising-")?e.world.byKey.get(id)?.__parentKey:id);
  const state=e.countries.get(parent)?.gpmUprising;
  if(state?.phase==="active") return true;
  // A live PPO historical conflict already owns these provinces.
  for(const war of e.wars?.values()||[]) {
    if(war.status!=="ended" && war.participants?.[key] && war.participants[key].role!=="support" &&
       (war.gpmHistorical || String(war.id).startsWith("t0:"))) return true;
  }
  return false;
}
// Avoid rebuilding a political snapshot for every formation at a front.
function commandAuthority() {
  const cache=new WeakMap();
  return sim=>{
    const state=sim.player?.pol?.institutionState;
    const day=sim.day, role=sim._playerControlRevision, cabinet=state?.governmentRevision;
    let last=cache.get(sim);
    if(!last || last.day!==day || last.role!==role || last.cabinet!==cabinet ||
       last.player!==sim.player || last.control!==sim.playerControl) {
      const allowed=!!sim.playerControlSnapshot?.()?.controlsExecutive;
      last={day,role,cabinet,player:sim.player,control:sim.playerControl,allowed};
      cache.set(sim,last);
    }
    return last.allowed;
  };
}
// GeoEconomy posts in millionths of a billion. Its regular installment is
// rounded down. Include only that accumulated remainder on the last payment.
function finalInstallment(p,balance,scheduled) {
  if(p.monthsLeft>1)return scheduled;
  const scale=1e6, total=Math.round(p.total*scale);
  const remaining=total-Math.round(p.paid*scale);
  const last=total-Math.floor(p.total/p.months*scale)*(p.months-1);
  if(remaining<=0||remaining>last||remaining/scale>balance)return scheduled;
  return remaining/scale;
}
// A territory transfer can leave an empty allocation after moving all funds.
// Never discard a claim, a budget with a balance, or an unknown row format.
function retireAllocation(gold,key) {
  if(!/^(gpm-historical-|ppo-uprising-)/.test(key))return;
  const row=gold?.plan?.buyers?.[key];
  if(!row||row.valueBn!==0||row.fxBn!==0||row.domesticBn!==0||
     gold.debts?.[key]||gold.credits?.[key]||
     Object.keys(row).some(k=>!["valueBn","fxBn","domesticBn","budgets"].includes(k))||
     Object.values(row.budgets||{}).some(v=>v!==0))return;
  delete gold.plan.buyers[key];
}
// GeoLeaders affects strength, not equipment or the underlying headcount.
// Accumulate once per action. Host projections may run many times a day.
function applyLeaderEffect(sim,actor,reduction,project) {
  if(!actor.baseline?.v3 || !actor.cellsByProvince || !(reduction>0 && reduction<=1)) return;
  actor.ppoLeaderScale=(actor.ppoLeaderScale ?? 1)*(1-reduction);
  project(sim,actor);
}
function migrateCounterinsurgency(world,actors,project) {
  for(const actor of actors) {
    if(actor.status!=="active" || !actor.baseline?.v3 || !actor.cellsByProvince ||
       actor.ppoLeaderScale!==undefined || !(actor.strength>0)) continue;
    const leader=world.countries.get(actor.hostKey)?._gp;
    const count=leader?.skb?.["mi3:ins"];
    if(leader?.ok!==actor.hostKey || !leader?.sk?.got?.includes("mi3") ||
       !Number.isInteger(count) || count<1 || count>18) continue;
    // The old reader lost a pending 1% effect at the monthly checkpoint.
    // Require the exact saved multiplier and the matching skill receipt.
    // Projection also clamps nested cell counts. Leave those to the validator.
    if(project(world,JSON.parse(JSON.stringify(actor))).strength*.99===actor.strength) actor.ppoLeaderScale=.99;
  }
}
function rules(names,reader) {
  const checks=[
    ["e.countries.delete(t),cVe(e,t);let m=l.map(f=>f.actorKey)","e.countries.delete(t),cVe(e,t);",
      "("+retireAllocation.toString()+")(e.safeHavens?.gold,t);"],
    ["function gpmSaveRetiredBanks(sim,data) {","function gpmSaveRetiredBanks(sim,data) {",
      "for(const id of Object.keys(data.gold?.plan?.buyers||{}))if(!sim.countries.has(id)&&sim.graveyard?.has(id))("+retireAllocation.toString()+")(data.gold,id);"],
    ["saveVersion:h7e,gameVersion:Cwr,seed0:", "saveVersion:h7e,", 'ppoGeoReader:'+JSON.stringify(reader)+','],
    ["this.applyInto(g,o)}catch", "", 'if((o.manifest||o).ppoGeoReader!=='+JSON.stringify(reader)+')throw Error("Use the matching PPO and GeoMods selection for this campaign.");']
  ];
  if(names.includes("geoeconomy")){
    // The network builder treats an unset pool as disabled. On first tick
    // record that equivalent state without scheduling a second world rebuild.
    // Restore and mode changes still pass through the upstream comparison.
    checks.push(["let w=ports(e);if(G.__gcmPortPool!==w){","let w=ports(e);",
      "if(G.__gcmPortPool===undefined&&w===0)G.__gcmPortPool=0;"]);
    const regular="x=Math.floor(Math.min(due,bal)*1e6)/1e6;";
    checks.push([regular+'if(x>0){Oe(e.finance,{day:e.day||0,kind:"geo_sector_investment_built"',regular,
      "x=("+finalInstallment.toString()+")(p,bal,x);"]);
    // The host already aggregated company assets earlier this month.
    const booked="co.productiveCapitalBn=(co.productiveCapitalBn||0)+x;";
    checks.push([booked+"let b=x/p.K;",booked,
      "{let owner=e.countries.get(co.headquartersCountryKey);if(owner&&Number.isFinite(owner.capital))owner.capital+=x;}"]);
  }
  if(names.includes("geocommand")){
    checks.push(["const mode=(e,k)=>{let m=st(e)?.auto","const mode=(e,k)=>{",'if(!e.playerControlSnapshot?.()?.controlsExecutive)return "manual";']);
    // Read through a masked view on loss of office. Never clear saved orders.
    checks.push(["const S=A=>globalThis.__gcmS(A);","",
      'const ppoOffice=('+commandAuthority.toString()+')(),ppoEmpty={};']);
    checks.push(["const S=A=>globalThis.__gcmS(A);","const S=A=>",
      '!ppoOffice(A) ? {...globalThis.__gcmS(A),pins:ppoEmpty,arrows:ppoEmpty,lines:ppoEmpty,air:ppoEmpty,navy:ppoEmpty} : ']);
  }
  if(names.includes("geoera")){
    checks.push(["leaders1950(e,log);e.cheats.gera.log=log","leaders1950(e,log);","("+reconcileEra.toString()+")(e);"]);
  }
  if(names.includes("geoleaders")){
    const effect="x.strength=x.strength*(1-v)";
    checks.push([effect+")}",effect,",("+applyLeaderEffect.toString()+")(e,x,v,q4)"]);
    const strength="t.strength=$i(ea(a.strength)*c,0,100)";
    checks.push([strength+",t.armament=",strength,
      "*(Number.isFinite(t.ppoLeaderScale)&&t.ppoLeaderScale>=0&&t.ppoLeaderScale<=1?t.ppoLeaderScale:1)"]);
    checks.push(["O8t(E,t),k7t(E,r),N8t(E)","","("+migrateCounterinsurgency.toString()+")(E,t.actors,q4);"]);
  }
  if(names.includes("geounrest")){
    // Strength and presence are derived from personnel and equipment.
    // Keep the event's political effects and project the surviving cells
    // with the same host function used during load.
    const crackdown="x.strength=Math.max(1,Number(x.strength)-6*f);";
    checks.push([crackdown+"x.cohesion=",crackdown,"q4(e,x);"]);
    const separation="x&&(x.strength=Math.max(1,Number(x.strength)*.5),";
    checks.push([separation+"x.grievance=",separation,"q4(e,x),"]);
    checks.push(["function __gunrBirth(e,S,R,o,mode,fw){","function __gunrBirth(e,S,R,o,mode,fw){",
      "if(("+contested.toString()+")(e,o.hk))return null;"]);
    checks.push(["function __gunrAllowed(e,S,hk,day){","function __gunrAllowed(e,S,hk,day){",
      "if(("+contested.toString()+")(e,hk))return false;"]);
    checks.push(["function __gunrAllowedVote(e,S,hk,day){","function __gunrAllowedVote(e,S,hk,day){",
      "if(("+contested.toString()+")(e,hk))return false;"]);
  }
  if(names.some(x=>!["geolanguages","geomusic","geointerface"].includes(x))){
    checks.push(["A=cln.has(a);if(n?.devOnly","A=cln.has(a);",
      'if(!('+permittedGeoRead.toString()+')(a,o)&&!e.playerControlSnapshot?.()?.controlsExecutive)return Ne(a,!1,"player_authority");']);
  }
  return checks;
}
module.exports={rules,reconcileEra,contested,permittedGeoRead,finalInstallment,retireAllocation};
