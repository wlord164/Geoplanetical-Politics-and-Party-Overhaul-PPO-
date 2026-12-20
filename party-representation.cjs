"use strict";

function gpmRepresentationKey(faction,charter) {
  const term = faction.leadership;
  return JSON.stringify([faction.id, term?.personId, term?.sinceDay, term?.termEndDay, charter.key, charter.method]);
}

function gpmRepresentation(sim,country,party,faction) {
  const term = faction?.leadership;
  const charter = gpmFactionLeadershipCharter(sim,party);
  const last = faction?.lastSelection;
  if (!term?.personId || !(term.termEndDay > sim.day) || charter.method === "none" ||
      faction.seats < partyCongressRecognitionSeats(partyCongressResolvedSize(party))) return {last};
  const key = gpmRepresentationKey(faction,charter);
  const pending = faction.nomination?.key === key ? faction.nomination : null;
  const election = charter.method === "election";
  const opens = Math.max(term.sinceDay,term.termEndDay-Math.max(1,charter.electionDelayDays));
  const result = {last,election,opens,closes:term.termEndDay,pending,choices:[]};
  if (sim.day < opens) return result;
  const used = new Set(Object.values(party.gpmFactionPolitics.factions)
    .filter(other=>other!==faction).map(other=>other.leadership?.personId));
  used.add(gpmFactionPartyLeader(sim,country,party)?.id);
  const people = partyCongressPlanningData(sim,country).people;
  const candidates = people.filter(p=>p.party===party.id && sim.people.get(p.id)===p &&
    (p.id!==term.personId || charter.allowReappointment || term.status==="acting") &&
    gpmFactionLeaderEligibility(sim,country,party,charter,p,used).eligible);
  candidates.sort((a,b)=>a.id.localeCompare(b.id));
  const token = JSON.stringify([country.key,party.id,key,sim.day,faction.seats,faction.nominationRevision||0]);
  result.choices = candidates.map(p=>({id:p.id,name:p.styledName||p.name||p.id}));
  result.token = token;
  return result;
}

function gpmNominate(sim,country,party,input) {
  const faction = Object.values(party.gpmFactionPolitics?.factions || {}).find(f=>f.id===input.factionId);
  if (!faction) return {ok:false,reason:"stale"};
  const ballot = gpmRepresentation(sim,country,party,faction);
  if (!ballot.token || input.token!==ballot.token) return {ok:false,reason:"stale"};
  const choice = ballot.choices.find(c=>c.id===input.personId);
  if (!choice && !(input.personId===null && ballot.pending)) return {ok:false,reason:"stale"};
  const charter = gpmFactionLeadershipCharter(sim,party);
  faction.nomination = choice ? {...choice,key:gpmRepresentationKey(faction,charter),day:sim.day} : null;
  faction.nominationRevision = (faction.nominationRevision||0)+1;
  return {ok:true,changed:true};
}

// Resolve only at the existing term boundary. Eligibility and the exclusion
// of officials already serving another faction come from the leadership owner.
function gpmChooseRepresentative(sim,faction,charter,available,ideology) {
  const term = faction.leadership;
  if (!term?.personId || sim.day < term.termEndDay) return available[0] || null;
  const key = gpmRepresentationKey(faction,charter);
  const candidate = faction.nomination?.key===key && available.find(p=>p.id===faction.nomination.id);
  const election = charter.method==="election";
  const slate = available.slice(0,3);
  if (candidate && !slate.includes(candidate)) slate.push(candidate);
  const count = faction.seats;
  const votes = [];
  let winner = candidate || available[0];
  if (election && slate.length) {
    const scores = slate.map(p=>Math.exp(gpmFactionLeaderRank(p,ideology)+(candidate===p ? .25 : 0)));
    const total = scores.reduce((a,b)=>a+b,0);
    let remaining = count;
    slate.forEach((p,i)=>{
      const exact = count*scores[i]/total;
      const seats = Math.floor(exact);
      remaining -= seats;
      votes.push({id:p.id,name:p.styledName||p.name||p.id,seats,fraction:exact-seats});
    });
    votes.sort((a,b)=>b.fraction-a.fraction || a.id.localeCompare(b.id));
    for (const row of votes) if (remaining-->0) row.seats++;
    votes.sort((a,b)=>b.seats-a.seats || b.fraction-a.fraction || a.id.localeCompare(b.id));
    winner = slate.find(p=>p.id===votes[0].id);
  }
  faction.lastSelection = {key,day:sim.day,method:charter.method,winner:winner?.id||null,
    nominee:candidate?.id||null,votes:votes.map(({fraction,...row})=>row)};
  faction.nomination = null;
  return winner || null;
}
function gpmRepresentativeControls(faction,ui) {
  const ballot = faction.representation;
  if (!ballot) return "";
  const last = ballot.last?.votes?.length ? "<small>Last vote · "+h(ballot.last.votes.map(v=>v.name+" "+v.seats).join(", "))+"</small>" : "";
  if (!ballot.closes) return last;
  const timing = (ballot.election ? "Election" : "Appointment")+" · nominations "+ui.gameDate(ballot.opens)+" to "+ui.gameDate(ballot.closes);
  if (!ballot.token) return last+"<small>"+h(timing)+"</small>";
  const button = (action,label) => '<button class="k" type="button" data-gpm-bargain-action="'+action+'" data-gpm-faction-id="'+h(faction.id)+'">'+label+'</button>';
  const pending = ballot.pending ? "<small>Nominee · "+h(ballot.pending.name)+"</small>"+button("retract","Withdraw nomination") : "";
  const choices = ballot.choices.length ? '<select aria-label="Nominee">'+ballot.choices.map(p=>
    '<option value="'+h(p.id)+'">'+h(p.name)+'</option>').join("")+'</select>'+button("nominate",ballot.election ? "Nominate and endorse" : "Nominate for appointment") :
    "<small>No eligible representative available.</small>";
  return last+'<div data-gpm-selection><small>'+h(timing)+'</small>'+pending+choices+'</div>';
}

function patchRepresentation(source, replace, renderer) {
  function change(a,b) {source=replace(source,a,b);}
  if (renderer) {
    const marker = "function gpmRegionalActionName(kind) {";
    change(marker,gpmRepresentativeControls+"\n"+marker);
    const controls = "leaderAction + select + '</div>' +";
    change(controls,controls+" gpmRepresentativeControls(faction,ui) +");
    const action = "const action = button.dataset.gpmBargainAction;";
    change(action,action+`
    if (action === "nominate" || action === "retract") {
      const faction = state.data.factions.find(f=>f.id===button.dataset.gpmFactionId);
      if (!faction?.representation?.token) return;
      const personId = action==="retract" ? null : button.closest("[data-gpm-selection]").querySelector("select").value;
      return operate(button,"nominate",{factionId:faction.id,personId,token:faction.representation.token});
    }`);
    change('mandate: "Staff bargaining mandate saved.",','nominate: "Nomination updated.", mandate: "Staff bargaining mandate saved.",');
  } else {
    const marker = "function registerPartyFactionBargaining() {";
    change(marker,[gpmRepresentationKey,gpmRepresentation,gpmNominate,gpmChooseRepresentative,marker].join("\n"));
    const review = 'if (input.action === "review") return gpmFactionReview(sim, country, party);';
    change(review,'if (input.action === "nominate" && actor === "player") return gpmNominate(sim,country,party,input);\n  '+review);
    const data = 'leader: gpmFactionLeaderView(sim, { leadership }),';
    change(data,data+'\n      representation: gpmRepresentation(sim,country,party,state.factions[id]),');
    change("leader = available[0] || null;",'leader = gpmChooseRepresentative(sim,faction,charter,available,ideology);');
  }
  return source;
}
module.exports={patchRepresentation};
