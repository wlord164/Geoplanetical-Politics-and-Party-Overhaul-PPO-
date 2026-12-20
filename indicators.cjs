"use strict";

function gpmMetricRange(rows,field) {
  let low=0,high=0;
  for (const row of rows) {
    const x=row[field];
    if (!Number.isFinite(x)) continue;
    low=Math.min(x,low);
    high=Math.max(x,high);
  }
  const span=high-low || 1;
  return {low,high,zero:-100*low/span,span};
}

function gpmMetricBar(node,value,range) {
  if (!node || !range) return;
  node.hidden=!Number.isFinite(value);
  if (node.hidden) return;
  const end=100*(value-range.low)/range.span;
  const bar=node.firstElementChild;
  bar.style.left=Math.min(end,range.zero)+"%";
  bar.style.width=Math.abs(end-range.zero)+"%";
  bar.style.background=value<0 ? "#dc8c72" : "#64b5b4";
  node.lastElementChild.hidden=range.low>=0;
  node.lastElementChild.style.left=range.zero+"%";
}

function gpmResearchStages(view,state) {
  const stages=[...new Set(view.nodes.map(n=>n.stage))].sort((a,b)=>a-b);
  if (!stages.some(n=>String(n)===state.gpmStage)) state.gpmStage="";
  if (state.researchView==="tree") return "";
  return '<select class="k" data-tech-era data-authority-safe data-focus-key="era" aria-label="Research era">'+
    '<option value="">All eras</option>'+stages.map(id=>'<option value="'+ot(String(id))+'"'+
      (String(id)===state.gpmStage?' selected':'')+'>'+ot(r("technology.horizon."+id+".name"))+'</option>').join("")+'</select>';
}

function patchIndicators(source,replace) {
  function change(a,b){source=replace(source,a,b);}
  const marker="function DCa(e){";
  change(marker,[gpmMetricRange,gpmMetricBar,marker].join("\n"));
  change('class="reg-metric"><b></b>', 'class="reg-metric"><b></b><span aria-hidden="true" style="display:block;position:relative;height:4px;min-width:64px;margin-top:3px;background:#8795a33d"><i style="position:absolute;height:100%"></i><i style="position:absolute;top:-1px;height:6px;width:1px;background:currentColor"></i></span>');
  change('n.stats=f2t(n.rows,p.id)','n.gpmRange=gpmMetricRange(n.rows,p.field),n.stats=f2t(n.rows,p.id)');
  change('let E=!1;a.columns.forEach','gpmMetricBar(c[2].nextElementSibling,t[a.columns[2].field],a.gpmRange);let E=!1;a.columns.forEach');
  change("function uTa(e,t){",gpmResearchStages+"\nfunction uTa(e,t){");
  change('data-tech-search data-focus-key="search"></label>','data-tech-search data-focus-key="search"></label>${gpmResearchStages(e,t)}');
  change('if(!s&&t?.domainId&&l.domainId!==t.domainId||t?.researchFilter===',
    'if(t?.researchView!=="tree"&&t?.gpmStage&&String(l.stage)!==t.gpmStage||!s&&t?.domainId&&l.domainId!==t.domainId||t?.researchFilter===');
  change('l.addEventListener("input",u=>{let d=u.target.closest?.("[data-tech-search]");',
    'l.addEventListener("change",u=>{if(u.target.matches?.("[data-tech-era]")){s.gpmStage=u.target.value;s.nodeId=null;this.refreshTab(this.sim)}}),l.addEventListener("input",u=>{let d=u.target.closest?.("[data-tech-search]");');
  change('<span>${ot(l)}</span></div>\n    ${c.map(u=>svt','<span>${ot(l)}</span> <b>${c.length}</b></div>\n    ${c.map(u=>svt');
  change('s.domainId=p.dataset.techDomain||null,s.nodeId=null,s.researchQuery=""','s.domainId=p.dataset.techDomain||null,s.nodeId=null,s.gpmStage="",s.researchQuery=""');
  return source;
}
module.exports={patchIndicators};
