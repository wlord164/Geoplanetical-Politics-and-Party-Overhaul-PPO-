"use strict";

function gpmAidPackage(sim,country,party,label,credits) {
  const foreign = sim.countries.get(label.countryKey);
  const donor = partyForeignFundingDonor(sim,country,label.countryKey,label.partyId);
  if (!foreign?.forces || !donor || !gpmDomesticAllowsDonation(sim,foreign,donor) ||
      sim.playerControlsGovernment?.(foreign) || !gpmUprisingSupplyHeadquarters(sim,country,party) ||
      vt(foreign)?.government?.leadPartyId!==donor.id) return null;
  const limit = Math.min(2,Math.max(0,Math.floor(credits)));
  const requested = Object.fromEntries(gpmUprisingDivisionEquipment("infantry","basic")
    .map(({id,units})=>[id,Math.floor(units*limit/4)]));
  const spare = hme(sim,foreign.key,{equipmentOnce:requested},{spareOnly:true}).equipmentOnce;
  return Object.keys(spare).length ? spare : null;
}

function gpmAidDispatch(sim,country,party,offer,input) {
  const state = party.gpmUprisingPreparations;
  const aid = state.aid;
  const equipment = gpmAidPackage(sim,country,party,offer.donor,offer.credits);
  if (aid.shipment || !equipment || JSON.stringify(equipment)!==JSON.stringify(offer.equipment) ||
      input.packageToken!==JSON.stringify([offer.requestId,equipment])) return {ok:false,reason:"stale"};
  const foreign = sim.countries.get(offer.donor.countryKey);
  const shipment = {id:offer.requestId,donor:offer.donor,dispatchDay:sim.day,deliveryDay:sim.day+7,
    cargo:{pendingLotsByClass:{},committedByClass:{}}};
  if (!x$t(sim,shipment,foreign,equipment)) return {ok:false,reason:"donor"};
  aid.shipment=shipment;
  aid.last={status:"dispatched",day:sim.day,donor:offer.donor};
  aid.offer=null;
  return {ok:true,changed:true};
}

function gpmAidArrive(sim,country,party,aid) {
  const shipment = aid.shipment;
  if (!shipment || sim.day<shipment.deliveryDay || !gpmUprisingSupplyHeadquarters(sim,country,party)) return;
  const reserve = aid.reserve ??= {};
  for (const [id,lots] of Object.entries(shipment.cargo.pendingLotsByClass)) {
    (reserve[id] ??= []).push(...lots);
  }
  aid.last={status:"delivered",day:sim.day,donor:shipment.donor,requestId:shipment.id};
  aid.shipment=null;
}

function gpmAidDeploy(sim,child,aid) {
  if (!aid?.reserve) return;
  for (const [id,lots] of Object.entries(aid.reserve)) XO(child.forces,id,lots);
  delete aid.reserve;
  LN(sim,child);
}

function gpmAidReadout(aid) {
  const inventory = items=>Object.entries(items).map(([id,count])=>h(id.replaceAll("_"," "))+" × "+Math.floor(count)).join(", ");
  if (aid.shipment) return "<small>In transit · "+inventory(aid.shipment.equipment)+" · "+(aid.shipment.paused ?
    "Waiting for eligible headquarters" : "Arrival on day "+aid.shipment.deliveryDay)+". Delivery must finish before declaration.</small>";
  if (aid.reserve) return "<small>HQ reserve for declaration · "+inventory(aid.reserve)+"</small>";
  return "";
}

function patchAid(source,replace,renderer) {
  function change(a,b){source=replace(source,a,b);}
  if (renderer) {
    const marker="function gpmRegionalActionName(kind) {";
    change(marker,gpmAidReadout+"\n"+marker);
    change('button("aidAccept", "Accept Offer")','button("aidAccept", "Accept credits")}\${offer.equipment ? button("aidEquipment", "Receive equipment in 7 days · "+Object.entries(offer.equipment).map(([id,n])=>h(id)+" × "+n).join(", ")) : ""');
    change('action === "aidAccept" || action === "aidDecline"', 'action === "aidAccept" || action === "aidEquipment" || action === "aidDecline"');
    change('payload.requestId = prep.foreignAid.offer.requestId;',`payload.requestId = prep.foreignAid.offer.requestId;
      if (action==="aidEquipment") {
        payload.verb="gpm.party.uprising.aidAccept";
        payload.packageToken=JSON.stringify([payload.requestId,prep.foreignAid.offer.equipment]);
      }`);
    change('aidAccept: "Foreign aid accepted.",','aidEquipment:"Equipment dispatched.",aidAccept: "Foreign aid accepted.",');
    change('Aid credits reduce the treasury cost of preparing divisions.</small>', 'Aid credits reduce the treasury cost of preparing divisions. Equipment instead joins the new army reserve.</small>${gpmAidReadout(foreignAid)}');
    change('accepted: "Aid accepted.",','dispatched:"Shipment dispatched.",delivered:"Shipment delivered.",accepted: "Aid accepted.",');
    change('headquarters_required: "Establish an eligible party headquarters to receive equipment.",','shipment:"Wait for the equipment delivery at an eligible headquarters.", headquarters_required: "Establish an eligible party headquarters to receive equipment.",');
  } else {
    const marker="function gpmUprisingAidAction(sim, country, party, input, action) {";
    change(marker,[gpmAidPackage,gpmAidDispatch,gpmAidArrive,gpmAidDeploy,marker].join("\n"));
    change("aid.offer = { requestId, donor: label, credits:", "aid.offer = { requestId, donor: label, equipment:gpmAidPackage(sim,country,party,label,Math.min(quote.credits,label.credits)), credits:");
    const spend="gpmUprisingSpend(donor, offer.credits * uprisingPreparationRules.aidDiscount);";
    change(spend,'if (input.packageToken!=null) return gpmAidDispatch(sim,country,party,offer,input);\n    '+spend);
    const check="if (aid.pending && sim.day >= aid.pending.responseDay) {";
    change(check,"gpmAidArrive(sim,country,party,aid);\n  "+check);
    const view="offer: aid?.offer || null, last: aid?.last || null,";
    change(view,`shipment:aid?.shipment ? {deliveryDay:aid.shipment.deliveryDay,equipment:aid.shipment.cargo.committedByClass,paused:sim.day>=aid.shipment.deliveryDay} : null,
      reserve:aid?.reserve ? Object.fromEntries(Object.entries(aid.reserve).map(([id,lots])=>[id,uut(lots)])) : null,
      `+view);
    const guard="const preparations = founder.gpmUprisingPreparations;";
    change(guard,guard+'\n  if (preparations?.aid?.shipment) return {reason:"shipment",territoryPlan};');
    change("territoryPlan.manpower,\n    ", "territoryPlan.manpower, preparations?.aid?.reserve || null,\n    ");
    change("delete founder.gpmUprisingPreparations;", "gpmAidDeploy(sim,child,founder.gpmUprisingPreparations?.aid);\n  delete founder.gpmUprisingPreparations;");
  }
  return source;
}
module.exports={patchAid};
