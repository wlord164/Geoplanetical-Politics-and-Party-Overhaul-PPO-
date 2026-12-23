"use strict";

// Keep each origin country's contributions together and in their original
// order. Disjoint rows can be copied directly without parallel reductions.
function gpmTourismMatrix(input) {
  if (input.proximity !== VLt || input.from.length*input.to.length < 2000000 ||
      typeof require !== "function" || typeof SharedArrayBuffer !== "function") return JLt(input);
  const jobs = [];
  try {
    const count = Math.min(4, Math.floor(require("node:os").availableParallelism()/2));
    if (count < 2) return JLt(input);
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
    const code = "const y6n=6371,b6n=600,v6n=2.1,VLt="+VLt.toString()+";"+JLt.toString()+
      ';const {workerData:d}=require("node:worker_threads");const r=JLt({...d.input,proximity:VLt});'+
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
    const result = JLt({...input,from:groups[0].points});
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
    return JLt(input);
  } finally {
    for (const {worker} of jobs) void worker.terminate();
  }
}

function patchTourism(source,replace) {
  if (!source.includes("l7n=600,c7n=2.1,nUt=e=>1/(1+Math.pow(e/l7n,c7n))") || !source.includes("s7n=6371,")) {
    throw Error("Unexpected native tourism constants");
  }
  source=replace(source,"function JLt(",gpmTourismMatrix+"\nfunction JLt(");
  source=replace(source,"OLa(e,JLt(r))","OLa(e,gpmTourismMatrix(r))");
  return replace(source,"a=JLt(r),OLa","a=gpmTourismMatrix(r),OLa");
}
module.exports={patchTourism};
