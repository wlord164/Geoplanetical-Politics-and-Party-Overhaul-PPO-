"use strict";

// Keep each origin country's contributions together and in their original
// order. Disjoint rows can be copied directly without parallel reductions.
function gpmTourismMatrix(input) {
  if (input.proximity !== EKt || input.from.length*input.to.length < 2000000 ||
      typeof require !== "function" || typeof SharedArrayBuffer !== "function") return BKt(input);
  const jobs = [];
  try {
    const count = Math.min(4, Math.floor(require("node:os").availableParallelism()/2));
    if (count < 2) return BKt(input);
    const { Worker } = require("node:worker_threads");
    const { n, to, from, breakEvenKm } = input;
    const rows = Array.from({length:n},()=>[]);
    for (const point of from) rows[point.country].push(point);
    const groups = Array.from({length:count},()=>({points:[],origins:[]}));
    for (const row of rows.sort((a,b)=>b.length-a.length)) {
      if (!row.length) break;
      const group = groups.reduce((a,b)=>a.points.length<=b.points.length?a:b);
      group.origins.push(row[0].country);
      for (const point of row) group.points.push(point);
    }
    const code = "const Q1n=6371,f1n=600,g1n=2.1,EKt="+EKt.toString()+";"+BKt.toString()+
      ';const {workerData:d}=require("node:worker_threads");const r=BKt({...d.input,proximity:EKt});'+
      '[r.proximity,r.airShare,r.airKm].forEach((v,i)=>d.values.set(v,i*v.length));'+
      'Atomics.store(d.done,0,1);Atomics.notify(d.done,0);';
    for (const {points,origins} of groups.slice(1)) {
      if (!points.length) continue;
      const done = new Int32Array(new SharedArrayBuffer(4));
      const values = new Float64Array(new SharedArrayBuffer(24*n*n));
      const worker = new Worker(code,{eval:true,workerData:{input:{n,to,from:points,breakEvenKm},done,values}});
      worker.on("error",()=>{Atomics.store(done,0,-1);Atomics.notify(done,0);});
      jobs.push({worker,done,values,origins});
    }
    const result = BKt({...input,from:groups[0].points});
    const columns = [result.proximity,result.airShare,result.airKm];
    for (const {done,values,origins} of jobs) {
      Atomics.wait(done,0,0,700);
      if (Atomics.load(done,0)!==1) throw Error("Tourism worker unavailable");
      for (const origin of origins) for (let i=0;i<columns.length;i++) {
        const offset = (i*n+origin)*n;
        columns[i].set(values.subarray(offset,offset+n),origin*n);
      }
    }
    return result;
  } catch (error) {
    console.warn("[PPO] Using serial tourism calculation",error.name);
    return BKt(input);
  } finally {
    for (const {worker} of jobs) void worker.terminate();
  }
}

function patchTourism(source,replace) {
  if (!source.includes("f1n=600,g1n=2.1,EKt=e=>1/(1+Math.pow(e/f1n,g1n))") || !source.includes("Q1n=6371,")) {
    throw Error("Unexpected native tourism constants");
  }
  source=replace(source,"function BKt(",gpmTourismMatrix+"\nfunction BKt(");
  source=replace(source,"n_a(e,BKt(r))","n_a(e,gpmTourismMatrix(r))");
  return replace(source,"a=BKt(r),n_a","a=gpmTourismMatrix(r),n_a");
}
module.exports={patchTourism};
