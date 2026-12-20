"use strict";

function gpmTruceEligible(sim,parent,opponent,war) {
  const other = sim.countries.get(opponent);
  if (!other || other===parent || !war || fg(parent,other) || !(sim.militaryTreaties instanceof Map)) return false;
  for (const treaty of sim.militaryTreaties.values()) {
    if (treaty.members?.includes(parent.key) && treaty.members.includes(opponent) &&
        treaty.clauses?.nonAggression && (treaty.endDay??Infinity)>sim.day) return false;
  }
  for (const active of sim.conflicts.values()) {
    if (active===war) continue;
    const a=active.participants?.[parent.key]?.side,b=active.participants?.[opponent]?.side;
    if (a && b && a!==b) return false;
  }
  return true;
}

function patchSettlement(source,replace,renderer) {
  function change(a,b){source=replace(source,a,b);}
  if (renderer) {
    change('(!hasCurrentQuote && (action === "review" || action === "declare"))',
      '(!hasCurrentQuote && (action === "review" || action === "reviewBills" || action === "declare"))');
    change('actions(button("review", "Review Declaration"), button("refresh", "Refresh"))',
      'actions(button("review", "Review Declaration"), button("reviewBills", "Review with postwar bills"), button("refresh", "Refresh"))');
    change('} else if (action === "review" || action === "cancel") {',`} else if (action === "review" || action === "reviewBills" || action === "cancel") {
      state.reviewBills = action === "reviewBills";
`);
    change('if (action === "review" && !quoteIsCurrent())','if ((action === "review" || state.reviewBills) && !quoteIsCurrent())');
    change('state.confirm = action === "review";','state.confirm = action === "review" || state.reviewBills;');
    change('verb: "gpm.party.uprising.declare", quoteId, name, flag:', 'verb: "gpm.party.uprising.declare", reviewBills:state.reviewBills===true, quoteId, name, flag:');
    change('+ " The founding charter takes effect nationwide.</p>"','+ (state.reviewBills ? " The wartime charter stays local. After victory, review proposed laws individually in the legislature.</p>" : " The founding charter takes effect nationwide.</p>")');
    change('+ ". The founding laws are in effect.</p>" + charter',`+ (data.reviewBills ? ". Review each proposal in Laws. The ordinary legislative rules apply.</p>" :
            ". The founding laws are in effect.</p>") + charter`);

    change(' + "</li>").join("") + "</ul></details>"', ' + (data.reviewBills && data.phase==="settled" ? button("proposal-"+law.lawId,"Review bill") : "") + "</li>").join("") + "</ul></details>"');
    change('} else if (action === "war") {',`} else if (action.startsWith("proposal-")) {
      const law=state.data?.charterLaws?.find(row=>"proposal-"+row.lawId===action);
      if (!law || !state.data.reviewBills || state.data.result!=="breakaway" || !isCurrent()) return;
      (ui._sel ||= {})["law:"+law.lawId]=structuredClone(law.value);
      ui.openLaws(session,{focusLawId:law.lawId});
    } else if (action === "war") {`);
  } else {
    const terms="function gpmInheritedPeaceTerms(sim, parent, record, entry) {";
    change(terms,gpmTruceEligible+"\n"+terms);
    const token="const token = JSON.stringify([record.key, record.startDay, countryKey, opponents, stays, releases, transfers, payment]);";
    change(token,`const truceYears = opponents.length===1 && !allies.length && gpmTruceEligible(sim,parent,opponent,war) ? 5 : 0;
  if (truceYears) consequences.push("A five-year non-aggression treaty with "+name(opponent)+" begins at signature.");
  const token = JSON.stringify([record.key, record.startDay, countryKey, opponents, stays, releases, transfers, payment,...(truceYears?[truceYears]:[])]);`);
    change("return { token, heading, consequences, counterparties, opponent, allies, transfers, payment, rejectReason,", "return { token, heading, consequences, counterparties, opponent, allies, transfers, payment, truceYears, rejectReason,");
    const signed='record.choice = "peace";';
    change(signed,`if (offer.truceYears && offer.opponent && !Array.from(sim.militaryTreaties.values()).some(t=>
      t.members?.includes(country.key) && t.members.includes(offer.opponent) && t.clauses?.nonAggression && (t.endDay??Infinity)>sim.day)) {
    const treaty = kf(sim,{kind:rgA,members:[country.key,offer.opponent],proposerKey:country.key,
      startedDay:sim.day,endDay:Br(sim.day,12*offer.truceYears),clauses:{nonAggression:{}}});
    record.truceId = treaty?.id;
  }
  `+signed);
    change("preparedDivisionCount: divisions.length, deployedCount:", "reviewBills:input.reviewBills===true, preparedDivisionCount: divisions.length, deployedCount:");
    change("charterLaws: state ? state.appliedLaws", "reviewBills:state?.reviewBills===true, charterLaws: state ? state.appliedLaws");
    change("state.appliedLaws = gpmApplyUprisingCharter(sim, parent, state.charter);","if (!state.reviewBills) state.appliedLaws = gpmApplyUprisingCharter(sim, parent, state.charter);");
  }
  return source;
}
module.exports={patchSettlement};

