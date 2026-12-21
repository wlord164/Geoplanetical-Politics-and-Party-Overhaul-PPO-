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
  bar.classList.toggle("negative",value<0);
  node.lastElementChild.hidden=range.low>=0;
  node.lastElementChild.style.left=range.zero+"%";
}

function gpmResearchStages(view,state) {
  const stages=[...new Set(view.nodes.map(n=>n.stage))].sort((a,b)=>a-b);
  if (!stages.some(n=>String(n)===state.gpmStage)) state.gpmStage="";
  if (state.researchView==="tree") return "";
  return '<label class="k-search" data-gpm-era-control><span>Era</span><select data-tech-era data-authority-safe data-focus-key="era" aria-label="Research era">'+
    '<option value="">All eras</option>'+stages.map(id=>'<option value="'+ot(String(id))+'"'+
      (String(id)===state.gpmStage?' selected':'')+'>'+ot(r("technology.horizon."+id+".name"))+'</option>').join("")+'</select></label>';
}

function patchIndicators(source,replace) {
  function change(a,b){source=replace(source,a,b);}
  const marker="function DCa(e){";
  change(marker,[gpmMetricRange,gpmMetricBar,marker].join("\n"));
  change('class="reg-metric"><b></b>', 'class="reg-metric"><b></b><s class="reg-rail" aria-hidden="true"><s></s><u></u></s>');
  change('n.stats=f2t(n.rows,p.id)','n.gpmRange=gpmMetricRange(n.rows,p.field),n.stats=f2t(n.rows,p.id)');
  change('let E=!1;a.columns.forEach','gpmMetricBar(c[2].nextElementSibling,t[a.columns[2].field],a.gpmRange);let E=!1;a.columns.forEach');
  // The research room reuses its list until the scope changes. Carry the
  // era with the other navigation state so refresh and Back agree.
  change('JIe=e=>TN(e.researchQuery)?"all":e.domainId||"all";',
    'JIe=e=>(TN(e.researchQuery)?"all":e.domainId||"all")+"|"+(e.gpmStage||"");');
  change('function Y6t(e){let t=e?._techState?.()||{};return{domainId:',
    'function Y6t(e){let t=e?._techState?.()||{};return{gpmStage:typeof t.gpmStage==="string"?t.gpmStage:"",domainId:');
  change('function W6t(e,t){if(!e||!t?._techState)return;let a=t._techState();a.domainId=',
    'function W6t(e,t){if(!e||!t?._techState)return;let a=t._techState();a.gpmStage=typeof e.gpmStage==="string"?e.gpmStage:"";a.domainId=');
  change('Object.assign(t,{domainId:n.domainId,researchFilter:"all",researchQuery:""})',
    'Object.assign(t,{domainId:n.domainId,researchFilter:"all",researchQuery:"",gpmStage:""})');
  change('s.researchView=d.dataset.techView,this.refreshTab(this.sim)',
    's.researchView=d.dataset.techView,s.researchView==="tree"&&(s.gpmStage=""),this.refreshTab(this.sim)');
  change("function uTa(e,t){",gpmResearchStages+"\nfunction uTa(e,t){");
  change('data-tech-search data-focus-key="search"></label>','data-tech-search data-focus-key="search"></label>${gpmResearchStages(e,t)}');
  change('if(!s&&t?.domainId&&l.domainId!==t.domainId||t?.researchFilter===',
    'if(t?.researchView!=="tree"&&t?.gpmStage&&String(l.stage)!==t.gpmStage||!s&&t?.domainId&&l.domainId!==t.domainId||t?.researchFilter===');
  change('l.addEventListener("input",u=>{let d=u.target.closest?.("[data-tech-search]");',
    'l.addEventListener("change",u=>{if(u.target.matches?.("[data-tech-era]")){s.gpmStage=u.target.value;s.nodeId=null;this._techResearchApplySearch(l)}}),l.addEventListener("input",u=>{let d=u.target.closest?.("[data-tech-search]");');
  change('<span>${ot(l)}</span></div>\n    ${c.map(u=>svt','<span>${ot(l)}</span> <b data-tech-band-count>${c.length}</b></div>\n    ${c.map(u=>svt');
  change('s.domainId=p.dataset.techDomain||null,s.nodeId=null,s.researchQuery=""','s.domainId=p.dataset.techDomain||null,s.nodeId=null,s.gpmStage="",s.researchQuery=""');
  return source;
}
module.exports={patchIndicators};
