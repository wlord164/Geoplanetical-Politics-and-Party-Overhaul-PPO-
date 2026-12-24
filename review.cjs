"use strict";

function gpmLawNumber(field) {
  const raw=field.value.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(raw)) return null;
  const number=Number(raw.replace(",","."));
  if (!Number.isFinite(number)) return null;
  const probe=document.createElement("input");
  probe.type="number";
  for (const attr of ["min","max","step"]) if (field.hasAttribute(attr)) probe.setAttribute(attr,field.getAttribute(attr));
  probe.value=String(number);
  return probe;
}

function gpmLawStep(event) {
  const field=event.currentTarget;
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || field.disabled ||
      field.step==="any" || !["ArrowUp","ArrowDown"].includes(event.key)) return;
  const probe=gpmLawNumber(field);
  if (!probe) return;
  event.preventDefault();
  if (event.key==="ArrowUp") probe.stepUp();
  else probe.stepDown();
  if (Number.isFinite(probe.valueAsNumber)) {
    field.value=probe.value;
    field.dispatchEvent(new Event("input",{bubbles:true}));
  }
}

function gpmDepositPoint(sim,request,country,site) {
  if (!(site?.reserveQty>0)) return null;
  const province=sim.world.provByKey.get(site.provKey);
  if (!province) return null;
  function verify(lat,lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const point=request.subjectKey ? ZHo(sim,country,{...site,lat,lon}) : {lat,lon};
    if (!Number.isFinite(point?.lat) || !Number.isFinite(point?.lon)) return null;
    const match=DSe(sim,site.resource,point.lat,point.lon);
    return match?.countryKey===country.key && match.site?.provKey===site.provKey &&
      match.site.drainReserveQty>0 ? point : null;
  }
  const original=verify(site.lat,site.lon);
  if (original) return original;
  const centers=province.__rw?.[site.resource]?.find(Array.isArray) || [];
  for (const center of centers) {
    if (!Array.isArray(center)) continue;
    const point=verify(center[2],center[1]);
    if (point) return point;
  }
  return verify(province.__centroid?.[1],province.__centroid?.[0]);
}

function gpmSaveRetiredBanks(sim,data) {
  // Native restore drops accounts for dissolved countries. Omit only empty
  // PPO records on the serialized copy and leave all asset recovery to stock.
  for (const key of Object.keys(data.cb)) {
    if (!key.startsWith("gpm-historical-") && !key.startsWith("ppo-uprising-")) continue;
    if (sim.countries.has(key) || !sim.graveyard?.has(key)) continue;
    const bank=data.cb[key], crypto=data.crypto;
    const account=crypto?.hh?.[key], farm=crypto?.mining?.byCountry?.[key];
    const retiredDay=sim.graveyard.get(key)?.deadDay;
    // Fixes and forced sales are dated receipts for completed transactions.
    // A receipt may outlive the country. Pending orders and claims must stay.
    const past=day=>Number.isInteger(day)&&day>=0&&day<=retiredDay&&retiredDay<=sim.day;
    const receipt=(row,fields)=>row==null || (past(row.day) &&
      Object.keys(row).every(k=>k==="day" || fields.includes(k)) &&
      fields.every(k=>Number.isFinite(row[k])&&row[k]>=0));
    if (!bank || bank.orders || bank.sellActive || data.gold?.debts?.[key] || data.gold?.credits?.[key] ||
        !receipt(bank.fix,["boughtT","boughtBn","soldT","soldBn"]) ||
        !receipt(bank.forcedSale,["goldT","goldBookBn","bitcoinCoins","bitcoinBookBn"]) ||
        (bank.forcedSince!=null&&(!bank.forcedSale||!past(bank.forcedSince)||bank.forcedSince>bank.forcedSale.day)) ||
        ["goldT","goldBookBn","goldCostBn","pendingBn","frozenBn","saleT","sellToT"].some(k=>bank[k]!==0) ||
        crypto?.cb?.[key] || (account && ["btc","eth","bookBn","stableBn"].some(k=>account[k]!==0)) ||
        (farm && (farm.heldBtc!==0 || farm.twh!==0 || farm.twhJ0!==0 || farm.stateTWh || farm.stateCut || farm.stateMargins))) continue;
    delete data.cb[key];
    delete crypto?.adoption?.[key];
    delete crypto?.hh?.[key];
    delete crypto?.mining?.byCountry?.[key];
  }
  return data;
}

function patchReview(source,replace,renderer) {
  function change(a,b){source=replace(source,a,b);}
  if (!renderer) {
    change('function HWr(e){',gpmSaveRetiredBanks+"\nfunction HWr(e){");
    const capture="return{schema:bWr,gold:structuredClone(t.gold),cb:r,crypto:pWr(t.crypto)}";
    change(capture,"return gpmSaveRetiredBanks(e,"+capture.slice(6)+")");
    // Keep a receipt on the filing when the native decision leaves the active list.
    const status='function $ye(e,t,r,a){';
    change(status,status+`
      const pact=e.gpmSupportAgreement?.current;
      if (pact?.version===2 && pact.filing?.procedureId===t && t && pact.filing.resolvedDay==null) {
        pact.filing.result=r;
        pact.filing.resolvedDay=a;
      }
    `);
    change('billStatus: agreement.procedureId ? country.procedures?.find',
      'billStatus: agreement.procedureId ? agreement.filing?.result || country.procedures?.find');
    change('gpmFactionObserveLaw(e,t,r,i,t.laws[r.lawId])','gpmFactionObserveLaw(e,t,r,A,t.laws[r.lawId])');
    const anchor="return f?.reserveQty>0?t.subjectKey?ZHo(e,Q,f):{lat:f.lat,lon:f.lon}:null";
    change(anchor,"return gpmDepositPoint(e,t,Q,f)");
    change("function aYo(",""+gpmDepositPoint+"\nfunction aYo(");
    return source;
  }
  for (const branch of ['n==="lawui.months"','e.id==="max_pretrial_detention"']) {
    change(branch+"?Yt(t):",branch+'?r("unit.months",{n:us(t,2)}):');
  }
  const start=source.indexOf("function AF("), end=source.indexOf("function lF(",start);
  const editor=source.slice(start,end);
  const control='class="sh-idline lc-amount-control"><input class="k-input" type="number"';
  if (start<0 || end<=start || editor.split(control).length!==3) throw Error("Unexpected law controls");
  change(editor,[gpmLawNumber,gpmLawStep,editor.replaceAll(control,control.replace('type="number"','type="text" inputmode="decimal" autocomplete="off" spellcheck="false"'))].join("\n"));
  const fields='for(let b of t.querySelectorAll("[data-law-value], [data-rule-field]"))';
  change(fields,fields+'if(b.type==="text")b.addEventListener("keydown",gpmLawStep);'+fields);
  change("m=(b,v)=>f1t(b.value,h_e(v,p(b)),b.validity?.badInput)||(a.automatic&&b.validity?.stepMismatch",
    'm=(b,v)=>!gpmLawNumber(b)||!Number.isFinite(v?.step??1)||(v?.step??1)<=0||!Number.isFinite(p(b))||p(b)<=0||!Number.isFinite(Number(b.value.replace(",","."))/p(b)/(v?.step??1))?r("lawui.dossier.numberRequired"):f1t(b.value,h_e(v,p(b)),b.validity?.badInput)||(a.automatic&&gpmLawNumber(b).validity.stepMismatch');
  change("let w=TSt(f,b.valueEditor,p(f)),k=", "let w=B?.checked?0:TSt(f,{...b.valueEditor,step:b.valueEditor.step??1},p(f)),k=");
  change("function qQ(e){e??=odt;let t=", "function qQ(e){e??=odt;if(e?.code&&e.code===odt?.code&&e.perEngineUnit==null&&Number.isFinite(odt.perEngineUnit)&&odt.perEngineUnit>0)e=odt;let t=");
  change('m=y?k.amountBn:0,o.textContent=r("budget.synth.ui.repayAction",{amount:O(m)})',
    'm=y?k.amountBn:0,e._set("repay_amount",O(m)),n.setAttribute("aria-valuetext",O(m)),o.textContent=r("budget.synth.ui.repayAction",{amount:O(m)})');
  change("s=!!identity.customName,A=hu(identity.key,identity.name),l=t.headOfStateRoleId","s=!!identity.customName,A=(s&&gpmOfficialCountryName(identity.key))||hu(identity.key,identity.name),l=t.headOfStateRoleId");
  return source;
}
module.exports={patchReview};
