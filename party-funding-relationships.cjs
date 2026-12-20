"use strict";

// The relationship is permission to ask again. Each payment still requires
// a fresh donor decision, an offer and an acceptance in the ordinary ledger.
function gpmFundingAction(sim,country,party,input,action) {
  const state = party.gpmForeignFunding;
  const link = state?.relationship;
  const day = sim.day || 0;
  if (!link || link.id!==input.requestId || link.revision!==input.revision) return {ok:false,reason:"expired"};
  if (action==="withdraw") {
    if (state.pending?.linkId===link.id) state.pending=null;
    if (state.offer?.linkId===link.id) state.offer=null;
    state.relationship=null;
    state.previousRelationship={...link,closedDay:day,reason:"withdrawn"};
    return {ok:true,changed:true};
  }
  if (link.remaining<=0 || day>=link.untilDay) return {ok:false,reason:"expired"};
  const terms = {donorCountryKey:link.donor.countryKey,donorPartyId:link.donor.partyId,amountM:link.limitM,
    visibility:link.visibility,linkId:link.id};
  const result = partyForeignFundingRequest(sim,country,party,terms);
  if (result.ok) link.revision++;
  return result;
}

function gpmFundingReview(sim,country,party,state,day) {
  const link = state.relationship;
  if (!link) return;
  const donor = partyForeignFundingDonor(sim,country,link.donor.countryKey,link.donor.partyId);
  const foreign = sim.countries.get(link.donor.countryKey);
  const reason = day>=link.untilDay ? "expired" : !link.remaining ? "limit" :
    !partyForeignFundingParticipant(party) || !gpmCampaignRulesFor(sim).foreignFunding ? "ineligible" :
    !donor || !gpmDomesticAllowsDonation(sim,foreign,donor) ? "donor" : null;
  if (!reason) return;
  if (state.pending?.linkId===link.id) state.pending=null;
  if (state.offer?.linkId===link.id) state.offer=null;
  state.previousRelationship={...link,closedDay:day,reason};
  state.relationship=null;
}

function gpmFundingRecord(state,offer,day) {
  if (offer.continuing) {
    state.relationship={id:offer.requestId,revision:0,donor:offer.donor,visibility:offer.visibility,
      limitM:offer.requestedM,remaining:3,untilDay:day+730,receivedM:0};
  }
  const link = state.relationship;
  if (link && (offer.linkId===link.id || offer.requestId===link.id)) {
    link.remaining--;
    link.revision++;
    link.receivedM=gpmDomesticMoney(link.receivedM+offer.amountM);
  }
}

function gpmFundingRelationship(state,ui) {
  const data=state.data, link=data.relationship;
  const button=(action,label)=>'<button type="button" class="k" data-gpm-funding-action="'+action+'"'+(state.busy?" disabled":"")+'>'+label+'</button>';
  const returns=(data.refunds||[]).map(row=>'<small>Returned '+h(gpmForeignFundingMoney(row.amountM))+' · '+h(ui.gameDate(row.day))+'</small>').join("");
  if (!link) return returns+(data.closedFunding ? "<small>Funding relationship closed · "+h(data.closedFunding)+"</small>" : "");
  const ready=!data.grant && !data.pending && !data.offer && data.day>=data.nextRequestDay && link.remaining>0;
  return returns+'<div class="sh-inset"><b>'+h(gpmForeignFundingDonorName(link.donor))+'</b><p>'+
    h(link.visibility+" · "+link.remaining+" grants remaining · up to "+gpmForeignFundingMoney(link.limitM)+" each · ends "+ui.gameDate(link.untilDay))+
    '</p><small>Each new request needs approval. Withdrawal stops future requests. Accepted grants keep their terms.</small>'+
    (ready?button("renew","Request next grant"):"")+button("withdraw","End relationship")+'</div>';
}

function patchFunding(source,replace,renderer) {
  function change(a,b){ source=replace(source,a,b); }
  if (renderer) {
    const marker="function gpmForeignFundingPanel(state, ui) {";
    change(marker,gpmFundingRelationship+"\n"+marker);
    change("const html = gpmForeignFundingPanel(state, ui);","const html = gpmFundingRelationship(state,ui) + gpmForeignFundingPanel(state, ui);");
    change('return receipt + gpmForeignFundingRequestFields(state, ui);','return data.relationship ? receipt : receipt + gpmForeignFundingRequestFields(state, ui);');
    change("</div>${detail}\n    <div class=\"gpm-funding-actions\">",'<label>Duration <select data-gpm-funding-field="duration" class="k"><option value="once">One grant</option><option value="repeat"${state.repeat ? " selected" : ""}>Up to three grants over two years</option></select></label></div>${detail}\n    <div class="gpm-funding-actions">');
    change('case "visibility": state.visibility = value; break;', 'case "duration": state.repeat = value === "repeat"; break; case "visibility": state.visibility = value; break;');
    change('amountM: state.amountM, visibility: state.visibility,','amountM: state.amountM, visibility: state.visibility, continuing:state.repeat===true,');
    change('} : { requestId: (data.grant || data.offer)?.requestId };','} : ["renew","withdraw"].includes(action) ? {requestId:data.relationship?.id,revision:data.relationship?.revision} : { requestId: (data.grant || data.offer)?.requestId };');
    change('one-time grant${offer.amountM','${offer.continuing ? "first of up to three grants over two years" : "grant"}${offer.amountM');
  } else {
    const marker="function registerPartyForeignFunding() {";
    change(marker,[gpmFundingAction,gpmFundingReview,gpmFundingRecord,marker].join("\n"));
    change('["request", "accept", "decline", "return", "keep"]','["request", "accept", "decline", "return", "keep","renew","withdraw"]');
    const action='return action === "request"\n          ? partyForeignFundingRequest';
    change(action,'if (action==="renew" || action==="withdraw") return gpmFundingAction(sim,country,party,input,action);\n        if (action==="request" && (party.gpmForeignFunding?.relationship || input.linkId)) return {ok:false,reason:"active"};\n        '+action);
    change("requestId, responseDay, amountM, visibility, domesticBudgeted: true,", "requestId, responseDay, amountM, visibility, continuing:!input.linkId && input.continuing===true,linkId:input.linkId||null, domesticBudgeted: true,");
    change("requestId: pending.requestId, donor: pending.donor, amountM,", "requestId: pending.requestId, continuing:pending.continuing,linkId:pending.linkId, donor: pending.donor, amountM,");
    // Keep paid obligations on succession. The new donor must approve new business.
    const merged="const state = partyForeignFundingState(survivor);";
    change(merged,merged+`
    if (previous.refunds?.length) state.refunds = [...(state.refunds||[]),...previous.refunds]
      .sort((a,b)=>b.day-a.day).slice(0,12);
    if (previous.relationship) state.previousRelationship = {...previous.relationship,reason:"merged",closedDay:sim.day};`);
    const deals="for (const deal of [funding?.pending, funding?.offer, ...partyForeignFundingGrants(funding)]) {";
    change(deals,`if (!funding) continue;
      const retired = deal => deal?.donor?.countryKey===country.key && deal.donor.partyId===absorbedId;
      if (retired(funding.relationship)) {
        funding.previousRelationship={...funding.relationship,reason:"merged",closedDay:sim.day};
        funding.relationship=null;
      }
      for (const key of ["pending","offer"]) if (retired(funding[key])) {
        partyForeignFundingReceipt(funding,funding[key],"refused",sim.day,{reason:"donor"});
        funding[key]=null;
      }
      for (const deal of partyForeignFundingGrants(funding)) {`);
    const elig="const eligible = partyForeignFundingParticipant(party, true);";
    change(elig,elig+"\n  if (state.relationship) gpmFundingReview(sim,country,party,state,day);");
    const accept="if (!partyForeignFundingTransfer(donor, party, offer.amountM))";
    change(accept,`if (offer.linkId && (offer.linkId!==state.relationship?.id || offer.amountM>state.relationship.limitM || !state.relationship.remaining)) return {ok:false,reason:"expired"};
  if ((offer.linkId || offer.continuing) && (!gpmCampaignRulesFor(sim).foreignFunding || !gpmDomesticAllowsDonation(sim,foreign,donor))) return {ok:false,reason:"donor"};
  `+accept);
    const paid='gpmDomesticReceipt(sim, country, party, "foreign-funding-received"';
    change(paid,'gpmFundingRecord(state,offer,day);\n  '+paid);
    const refund='gpmDomesticReceipt(sim, country, party, "foreign-funding-return"';
    change(refund,'state.refunds = [{day,amountM:returnedM,requestId:grant.requestId},...(state.refunds||[])].slice(0,12);\n    '+refund);
    change("enabled: rules.foreignFunding,", "relationship:state?.relationship||null, refunds:state?.refunds||[],closedFunding:state?.previousRelationship?.reason,enabled: rules.foreignFunding,");
    change('if (state?.pending || grant || day < (state?.nextRequestDay', 'if (state?.relationship || state?.pending || grant || day < (state?.nextRequestDay');
  }
  return source;
}
module.exports={patchFunding};

