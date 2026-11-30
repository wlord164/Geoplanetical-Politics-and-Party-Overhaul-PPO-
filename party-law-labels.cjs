function partyLawResultContext(event, context) {
  const snapshot = Xh(context);
  const countryKey = event.payload?.countryKey || snapshot?.countryKey;
  const sim = context?.sim;
  if (!countryKey || !sim) return snapshot;

  const player = sim.readView?.(G.POLITICS)?.player;
  const parliament = sim.readView?.(G.SITROOM)?.parliament;
  const savedParties = (player?.key === countryKey ? player.pol?.parties : null)
    || (parliament?.countryKey === countryKey ? parliament.parties : null);
  return { ...snapshot, countryKey, savedParties };
}

function partyLawResultIdeology(row, snapshot, saved) {
  const atVote = row.gpmVoteProfile;
  for (const profile of [atVote, snapshot, saved]) {
    if (estimatePartyIdeology(profile?.ideology)) return partyIdeologyLabel(profile);
  }

  const recorded = atVote?.view?.family || snapshot?.view?.family || row.family || saved?.view?.family || saved?.family;
  if (typeof recorded !== 'string' || !recorded) return '';
  const key = recorded.startsWith('pol.family.') ? recorded : `pol.family.${recorded}`;
  return Ze(key) ? o(key) : recorded;
}

function partyLawVoteDetail(country, rows) {
  const parties = new Map((country.pol?.parties || []).map(party => [party.id, party]));
  return (rows || []).map(row => {
    const party = parties.get(row.id);
    if (!party) return row;
    const gpmVoteProfile = {
      id: party.id,
      ideology: party.ideology ? { ...party.ideology } : null,
      nameDesc: party.nameDesc ? { ...party.nameDesc } : null,
      view: { family: vm(party), color: p9(party) },
    };
    return { ...row, gpmVoteProfile };
  });
}

function patchLawLabels(js, replaceOnce) {
  const formatter = "function KN(e=[],t={}){";
  js = replaceOnce(js, formatter, `${partyLawResultContext}\n${partyLawResultIdeology}\n${formatter}`);
  js = replaceOnce(js,
    "let a=(t?.parties||[]).map(i=>({...i,countryKey:i.countryKey||t.countryKey})),n=y5(a,t?.countryKey),r=t?.institutionState?.government||t||{};return e.map(i=>{let s=i.partyId??i.id,l=a.find(p=>p.id===s),",
    `let a=(t?.parties||[]).map(i=>({...i,countryKey:i.countryKey||t.countryKey}));
    const snapshots=new Map(a.map(party=>[party.id,party]));
    const saved=new Map((t?.savedParties||[]).map(party=>[party.id,party]));
    const named=new Set(snapshots.keys());
    for (const row of e) {
      const id=row.partyId??row.id;
      const profile=row.gpmVoteProfile||saved.get(id);
      if (named.has(id)||!profile) continue;
      named.add(id);
      a.push({...profile,id,countryKey:t?.countryKey});
    }
    let n=y5(a,t?.countryKey),r=t?.institutionState?.government||t||{};return e.map(i=>{let s=i.partyId??i.id,l=snapshots.get(s)||i.gpmVoteProfile||saved.get(s),`);
  js = replaceOnce(js,
    'u=l?.view?.family?`pol.family.${l.view.family}`:null,d=`pol.role.${c==="partner"?"coalition":c}`;',
    'u=partyLawResultIdeology(i,snapshots.get(s),saved.get(s)),d=`pol.role.${c==="partner"?"coalition":c}`;');
  js = replaceOnce(js,
    "identity:[u,d].filter(p=>p&&Ze(p)).map(p=>o(p)).join(\" \\xB7 \"),family:u&&Ze(u)?o(u):\"\",",
    "identity:[u,Ze(d)?o(d):\"\"].filter(Boolean).join(\" \\xB7 \"),family:u,");
  js = replaceOnce(js, "cV(e.payload,Xh(t),{ccy:", "cV(e.payload,partyLawResultContext(e,t),{ccy:");
  js = replaceOnce(js,
    "parties:KN(a.parties,Xh(t)),stages:JP(a.history,Xh(t)),approvalCost:",
    "parties:KN(a.parties,partyLawResultContext(e,t)),stages:JP(a.history,Xh(t)),approvalCost:");
  return replaceOnce(js,
    "parties:KN(a.parties,Xh(t)),stages:JP(a.history,Xh(t))}}});V(\"politics.snap_election_rejected\"",
    "parties:KN(a.parties,partyLawResultContext(e,t)),stages:JP(a.history,Xh(t))}}});V(\"politics.snap_election_rejected\"");
}

function patchLawVoteSnapshots(js, replaceOnce) {
  const law = "function z6e(e,t,A,a=!1,r={}){";
  js = replaceOnce(js, law, `${partyLawVoteDetail}\n${law}`);
  js = replaceOnce(js,
    'if(o)return j6e(e,t,A,null,{passes:!0,decreed:!0,history:[],motiveId:r.motiveId});let l={executiveStages:!1}',
    'if(o)return j6e(e,t,A,null,{passes:!0,decreed:!0,history:[],motiveId:r.motiveId});if(!A.parliamentaryVote)s.detail=partyLawVoteDetail(t,s.detail);let l={executiveStages:!1}');
  js = replaceOnce(js,
    'parties:a.detail.map(f=>({partyId:f.id,seats:f.seats,vote:!!f.vote,yesSeats:f.yesSeats??null,noSeats:f.noSeats??null,role:f.role||null}))',
    'parties:a.detail.map(f=>({partyId:f.id,seats:f.seats,vote:!!f.vote,yesSeats:f.yesSeats??null,noSeats:f.noSeats??null,role:f.role||null,gpmVoteProfile:(a.parliamentaryVote?.detail?.find(row=>row.id===f.id)||f).gpmVoteProfile||null}))');
  js = replaceOnce(js,
    'detail:(o.parliamentaryVote.detail||[]).map(u=>({partyId:u.id,seats:u.seats,vote:!!u.vote,yesSeats:u.yesSeats??null,noSeats:u.noSeats??null,role:u.role||null}))',
    'detail:(o.parliamentaryVote.detail||[]).map(u=>({partyId:u.id,seats:u.seats,vote:!!u.vote,yesSeats:u.yesSeats??null,noSeats:u.noSeats??null,role:u.role||null,gpmVoteProfile:u.gpmVoteProfile||null}))');
  js = replaceOnce(js,
    "let s=A.fc||R9e(n,i,A.params,e._electoralMap(t)),l,c=!1,u=!1,d=[],E=!1,B=null;if(a)l=!0;",
    "let s=A.fc||R9e(n,i,A.params,e._electoralMap(t)),l,c=!1,u=!1,d=[],E=!1,B=null;if(!n)s.detail=partyLawVoteDetail(t,s.detail);if(a)l=!0;");
  js = replaceOnce(js,
    'parties:(s.detail||[]).map(b=>({partyId:b.id,seats:Number(b.seats||0),vote:!!b.vote,yesSeats:b.yesSeats??null,noSeats:b.noSeats??null,role:b.role||null}))',
    'parties:(s.detail||[]).map(b=>({partyId:b.id,seats:Number(b.seats||0),vote:!!b.vote,yesSeats:b.yesSeats??null,noSeats:b.noSeats??null,role:b.role||null,gpmVoteProfile:b.gpmVoteProfile||null}))');
  return replaceOnce(js,
    "d={currencyCode:A.ccy?.code||null,leadPartyId:gt(A)?.government?.leadPartyId||null,coalitionPartyIds:(gt(A)?.government?.coalitionPartyIds||[]).map(String),parties:(c.parties||[]).map(E=>({id:String(E.id),countryKey:A.key,nameDesc:Nb(E.nameDesc),view:{color:p9(E),family:vm(E)}}))",
    "d={countryKey:A.key,currencyCode:A.ccy?.code||null,leadPartyId:gt(A)?.government?.leadPartyId||null,coalitionPartyIds:(gt(A)?.government?.coalitionPartyIds||[]).map(String),parties:(c.parties||[]).map(E=>({id:String(E.id),countryKey:A.key,nameDesc:Nb(E.nameDesc),ideology:Nb(E.ideology||null),view:{color:p9(E),family:vm(E)}}))");
}

module.exports = { patchLawLabels, patchLawVoteSnapshots };
