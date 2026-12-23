"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {rules,contested,reconcileEra,permittedGeoRead}=require("./geo-rules.cjs");

test("Funded projects finish on schedule and never draw more than the balance",()=>{
  const {finalInstallment}=require("./geo-rules.cjs");
  for(const total of [0.1,0.101,1,10,99999.999,100000])for(let months=6;months<=120;months++){
    const p={total,paid:0,months,monthsLeft:months};
    const scheduled=Math.floor(total/months*1e6)/1e6;
    while(p.monthsLeft>0){
      const x=finalInstallment(p,total,scheduled);
      if(p.monthsLeft>1)assert.equal(x,scheduled);
      p.paid+=x;p.monthsLeft--;
    }
    assert.equal(Math.round(p.paid*1e6),Math.round(total*1e6),total+" / "+months);
  }
  const p={total:1,months:6,monthsLeft:1,paid:0.83333};
  assert.equal(finalInstallment(p,1,.166666),.16667);
  assert.equal(finalInstallment(p,.1,.1),.1);
  assert.equal(finalInstallment({...p,paid:0},1,.166666),.166666);
});

test("Retired PPO factions relinquish only empty allocations",()=>{
  const key="gpm-historical-sdn-rsf",zero={valueBn:0,fxBn:0,domesticBn:0,budgets:{a:0}};
  for(const x of [{},{valueBn:.01},{domesticBn:1},{fxBn:1},{budgets:{a:0,b:1}},{unknown:0}]){
    for(const extra of [{},{credits:{[key]:1}},{debts:{[key]:1}}]){
      const gold={plan:{buyers:{[key]:{...zero,...x},392:zero}},...extra};
      require("./geo-rules.cjs").retireAllocation(gold,key);
      assert.equal(!!gold.plan.buyers[key],!!(Object.keys(extra).length||Object.keys(x).length));
      assert.equal(gold.plan.buyers[392],zero);
    }
  }
});

test("Port pooling skips only the initial disabled transition",()=>{
  const edits=rules(["geoeconomy"],"fixture");
  const init=edits.find(x=>x[0].includes("ports(e)"))[2];
  const tick=Function("G","w",init+"if(G.__gcmPortPool!==w){G.__gcmPortPool=w;return 1}return 0");
  const g={};
  assert.deepEqual([0,0,"392","392",1,0,0].map(w=>tick(g,w)),[0,0,1,0,1,1,0]);
  assert.equal(tick({},"392"),1);
  assert.equal(tick({},1),1);
  assert(!rules(["geocommand"],"fixture").some(x=>x[0].includes("ports(e)")));
});

test("Geopolitical commands stay read-only in opposition",()=>{
  for(const name of ["sector_invest","dip_action","tech_start","focus_start","carve","create_country","unknown"])
    assert.equal(permittedGeoRead(name,[]),false);
  for(const name of ["gcm_auto","gcm_arms","gcm_nuke"]){
    assert.equal(permittedGeoRead(name,[]),true);
    assert.equal(permittedGeoRead(name,["all","semi"]),false);
  }
  assert.equal(permittedGeoRead("gsaga",["answer","hope"]),false);
  assert.equal(permittedGeoRead("gsaga",["journal"]),true);
  assert.equal(permittedGeoRead("era",["skip"]),true);
  assert.equal(permittedGeoRead("era",["start"]),false);
});

test("Active uprising and historical war participants cannot start a parallel breakaway",()=>{
  const sim={wars:new Map([["id",{id:"t0:war",status:"active",participants:{one:{role:"principal"},ally:{role:"support"}}}]])};
  sim.countries=new Map([["two",{gpmUprising:{phase:"active"}}],["child",{gpmUprisingParentKey:"two"}]]);
  sim.world={byKey:new Map([["ppo-uprising-test",{__parentKey:"two"}]])};
  const check=Function("return ("+contested+")")();
  assert(check(sim,"child")&&check(sim,"ppo-uprising-test"));
  assert(check(sim,"one")&&check(sim,"two"));
  assert(!check(sim,"neutral"));assert(!check(sim,"ally"));
  sim.wars.get("id").status="ended";
  assert(!check(sim,"one"));
});

test("GeoEra drops only orphaned, empty accounts",()=>{
  const cb={live:{},empty:{},gold:{goldT:1},owner:{},pending:{pendingBn:0.01},trade:{forcedSale:true},miner:{}};
  const crypto={hh:{empty:{btc:0},owner:{eth:1}},mining:{byCountry:{miner:{twh:4}}},adoption:{empty:1,live:1}};
  reconcileEra({countries:new Map([["live",{}]]),safeHavens:{cb,crypto}});
  assert.deepEqual(Object.keys(cb),["live","gold","owner","pending","trade","miner"]);
  assert.deepEqual(crypto.hh,{owner:{eth:1}});
  assert.deepEqual(crypto.adoption,{live:1});
});

test("Losing office masks saved orders and regaining it restores the same objects",()=>{
  const moves=rules(["geocommand"],"fixture");
  const source=moves.find(x=>x[2].startsWith("const ppoOffice"))[2];
  const mask=moves.find(x=>x[1]==="const S=A=>")[2];
  const sim={player:{pol:{institutionState:{governmentRevision:1}}},day:1,playerControl:{},
    playerControlSnapshot(){return {controlsExecutive:this.allowed}},allowed:true};
  const state={pins:{p:1},lines:{l:2},air:{a:3},arrows:{x:4},navy:{n:5}};
  const view=Function("globalThis",source+"return A=>"+mask+"globalThis.__gcmS(A)")({__gcmS:()=>state});
  assert.equal(view(sim),state);
  sim.allowed=false;sim.player.pol.institutionState.governmentRevision++;
  for(const key of Object.keys(state))assert.deepEqual(view(sim)[key],{});
  sim.allowed=true;sim._playerControlRevision=2;
  assert.equal(view(sim),state);
  assert.equal(state.lines.l,2);
});
