"use strict";

function patchPrograms(source,replace,renderer) {
  function change(a,b){source=replace(source,a,b);}
  if(!renderer){
    change('memberCount:x7r(o,"member"),candidateCount:', 'memberKeys:o.filter(n=>n.state==="member").map(n=>n.key),memberCount:x7r(o,"member"),candidateCount:');
    change('function Upt(e){return e.free_trade&&e.customs_union?"trade_parties":null}',
      'function Upt(e){return e.free_trade&&e.customs_union?"trade_pillar_conflict":null}');
    return source;
  }
  const detail='<details class="wx-program-detail"';
  change(detail,'<button type="button" class="k" data-wx-apply="plan" data-gpm-fund="${e}">${rt().startsWith("fr")?"Appliquer ce programme":"Apply this program"}</button>'+detail);
  const locked='E.disabled=a.pending.plan||l===0||c&&E.dataset.wxApply==="plan"';
  change(locked,'E.disabled=E.dataset.gpmFund?a.pending.plan||!a.touched?.[E.dataset.gpmFund]||a.invalidBudgets[E.dataset.gpmFund]!=null:a.pending.plan||l===0||c&&E.dataset.wxApply==="plan"');
  change('let S=k.currentTarget,C=S.dataset.wxApply;if(!(', 'let S=k.currentTarget,C=S.dataset.wxApply,fund=S.dataset.gpmFund;if(fund&&(!o.touched?.[fund]||o.invalidBudgets[fund]!=null))return;if(!(');
  change('let I=M9t(o,C),M=await Te(t,"setBuildingEnergyPolicy",[I]);','let I=M9t(o,C);if(fund)I.programs={[fund]:I.programs[fund]};let M=await Te(t,"setBuildingEnergyPolicy",[I]);');
  change('function mA(e,t={}){if(e==="amount")','function mA(e,t={}){if(e==="trade_pillar_conflict")return rt().startsWith("fr")?"Choisissez le libre-échange ou une union douanière.":"Choose either free trade or a customs union.";if(e==="amount")');
  change('return oe===1&&!Object.keys(R).length?"pillars":null','return oe===1&&R.free_trade&&R.customs_union?"trade_pillar_conflict":oe===1&&!Object.keys(R).length?"pillars":null');
  change('a?.key?n("org.guide.chair.name",j(a.key),a.untilDay!=null?', 'a?.key?n("org.guide.chair.name",j(a.key),Number.isSafeInteger(a.untilDay)&&a.untilDay>=0&&a.untilDay<3650000?');
  change('searchText:ut([...a,...o].filter(Boolean)', 'searchText:ut([...a,...o,...(e.memberKeys||[]).map(key=>j(key,key))].filter(Boolean)');
  return source;
}
module.exports={patchPrograms};
