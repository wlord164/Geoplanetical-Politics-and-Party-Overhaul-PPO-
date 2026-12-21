"use strict";
function gpmCloseBlocs(globe) {
  const state=globe?._gpmBlocs;
  if(!state)return;
  document.getElementById("gpm-bloc-map")?.setAttribute("aria-pressed","false");
  state.box.remove();
  for(const {mesh} of state.nativeLabels?.values()||[])gpmDropHistoricalLabel(mesh);
  state.nativeLabelLayer?.removeFromParent();
  delete globe._gpmBlocs;
  globe._nlOpacityApplied=NaN;
}

async function gpmShowBlocs(globe,session) {
  gpmCloseBlocs(globe);
  const box=document.createElement("section");
  box.className="mcard";box.dataset.gpmBlocs="";
  box.setAttribute("aria-label","Bloc organizations");
  document.getElementById("gpm-bloc-map")?.setAttribute("aria-pressed","true");
  const state=globe._gpmBlocs={box,session,day:session.day};
  document.body.appendChild(box);
  const current=()=>globe._gpmBlocs===state && session===Ze;
  const element=(tag,text)=>{
    const node=document.createElement(tag);
    node.textContent=text;
    if(tag==="button"){node.type="button";node.className="k"}
    box.appendChild(node);
    return node;
  };
  element("button","Close bloc map (J)").onclick=()=>gpmCloseBlocs(globe);
  const find=element("input","");
  find.placeholder="Search blocs or member countries";
  find.setAttribute("aria-label",find.placeholder);
  find.className="k-input";
  const choice=element("select","");
  choice.className="k";
  choice.setAttribute("aria-label","Active bloc");
  const note=element("small","Loading current memberships…");
  try{
    const view=await session.queryView("organization.registry");
    if(!current())return;
    const rows=(view.organizations||[]).filter(x=>x.status==="active"&&x.memberKeys?.length)
      .map(tFt).sort((a,b)=>a.label.localeCompare(b.label));
    let drawn;
    const draw=()=>{
      const revision=session.status?.commitRevision;
      if(drawn && drawn.id===choice.value && drawn.revision===revision && drawn.borders===globe.world.borders)return;
      drawn={id:choice.value,revision,borders:globe.world.borders};
      for(const {mesh} of state.nativeLabels?.values()||[])gpmDropHistoricalLabel(mesh);
      state.nativeLabels?.clear();
      state.labelPaths?.clear();
      const row=rows.find(x=>x.id===choice.value);
      state.members=new Set(row?.memberKeys||[]);
      globe._nlOpacityApplied=NaN;
      if(!row){note.textContent="No active groups match.";return}
      note.textContent=row.memberKeys.map(key=>j(key,key)).sort().join(" · ");
      const members=globe.world.provinces.filter(p=>p.geometry&&p.__centroid&&state.members.has(p.__countryKey));
      const groups=gpmHistoricalProvinceGroups(members).sort((a,b)=>b.length-a.length);
      const title=row.acronym||row.label;
      for(const group of groups.slice(0,12)){
        const area=gpmHistoricalAreaLabel(group,row.id,title,[],null);
        const path=gpmHistoricalLabelPath(globe,state,area,row.id,title);
        if(!path)continue;
        gpmHistoricalLabelMesh(globe,state,area.id,title,path);
      }
      for(const {mesh} of state.nativeLabels?.values()||[])mesh.material.opacity=1;
      if(!state.nativeLabels?.size)state.members.clear();
    };
    find.oninput=()=>{
      const term=ut(find.value.trim()),old=choice.value;
      const matches=rows.filter(row=>row.searchText.includes(term));
      choice.replaceChildren(...matches.map(row=>new Option(row.label+" ("+row.memberKeys.length+")",row.id)));
      choice.value=matches.find(row=>row.id===old)?.id||matches.find(row=>row.playerState)?.id||matches[0]?.id||"";
      draw();
    };
    choice.onchange=draw;
    find.oninput();
  }catch(error){
    if(current()){
      note.textContent="Could not display this bloc. Close and reopen to refresh.";
      console.warn("[PPO] Bloc map",error.message);
    }
  }
}

function patchBlocs(source,replace){
  function change(a,b){source=replace(source,a,b)}
  const start='function gpmClearHistoricalMap(globe) {';
  change(start,[gpmCloseBlocs,gpmShowBlocs,start,'  gpmCloseBlocs(globe);'].join("\n"));
  const found='<button type="button" class="k k-hero" data-org-found>';
  change(found,'<button type="button" class="k" data-gpm-show-blocs data-authority-safe>Bloc map (J)</button>'+found);
  const nav='let i=e.querySelector("[data-org-search]"),s=e.querySelector(".org-directory-tabs")';
  change(nav,'e.querySelector("[data-gpm-show-blocs]").onclick=()=>gpmShowBlocs(Me,Ze);'+nav);
  const keys='window.addEventListener("keydown",e=>{if(Qf.markActivity(),';
  change(keys,'window.addEventListener("keydown",e=>{'+
    'if(e.code==="KeyJ"&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.target?.closest?.("input,select,textarea,[contenteditable=true]")&&Ze&&Me?.activeBody==="earth"&&document.querySelector("#screen-game.active")&&!ME()&&!BJ()&&!Se?.leFilActive){e.preventDefault();if(Me._gpmBlocs)gpmCloseBlocs(Me);else void gpmShowBlocs(Me,Ze);return}'+
    'if(e.key==="Escape"&&Me?._gpmBlocs){gpmCloseBlocs(Me);e.preventDefault();return}if(Qf.markActivity(),');
  change('_updateNationLabels(e){let t=this._nlGroup;', '_updateNationLabels(e){if(this._gpmBlocs&&(this._gpmBlocs.session!==Ze||this._gpmBlocs.day!==Ze?.day||this.activeBody!=="earth"))gpmCloseBlocs(this);let t=this._nlGroup;');
  change('for(let o of this._nlNodes.values())o.mesh.visible||(o.mesh.visible=!0),','for(let [key,o] of this._nlNodes)o.mesh.visible=!this._gpmBlocs?.members?.has(key.split("#")[0]),');
  return source;
}
module.exports={patchBlocs};
