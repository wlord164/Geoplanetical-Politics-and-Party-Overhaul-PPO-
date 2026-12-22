"use strict";
// Run on an isolated installation made with install.cjs. Store PPO additions
// and references into the player's verified originals. Never package a game file.
const fs=require("fs"), path=require("path"), crypto=require("crypto"), assert=require("assert/strict");
const spec=require("./release.json"), f=require("../install.cjs").getFiles(process.argv[2]);
const output=process.argv[3], entries=[], parts=[];
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
function digest(file) {
  const fd=fs.openSync(file,"r"), h=crypto.createHash("sha256"), b=Buffer.allocUnsafe(8388608);
  try { for(let n;(n=fs.readSync(fd,b));) h.update(b.subarray(0,n)); }
  finally { fs.closeSync(fd); }
  return h.digest("hex");
}
function range(file,start,length) {
  const fd=fs.openSync(file,"r"), b=Buffer.allocUnsafe(length);
  try { assert.equal(fs.readSync(fd,b,0,length,start),length); }
  finally { fs.closeSync(fd); }
  return b;
}
function header(file) {return range(file,0,range(file,0,16).readUInt32LE(4)+8);}
function literal(bytes) {
  if(!bytes.length)return;
  const n=Buffer.alloc(4); n.writeInt32LE(-bytes.length);
  parts.push(n,bytes); entries.push(bytes.length);
}
function copy(start,size) {
  while(size>0) {
    const length=Math.min(size,1024*1024*1024),b=Buffer.alloc(12);
    b.writeInt32LE(length); b.writeBigInt64LE(BigInt(start),4);
    parts.push(b); start+=length; size-=length;
  }
}
function changes(source,target,base=0) {
  // Sparse index of source bytes. Extend matches in both directions so short
  // changes don't require including the surrounding application code.
  const table=new Uint32Array(1<<23);
  const slot=(b,i)=>Math.imul(b.readUInt32LE(i)^Math.imul(b.readUInt32LE(i+4),131),0x9e3779b1)>>>9;
  for(let i=0;i+8<=source.length;i+=8)table[slot(source,i)]=i+1;
  let from=0;
  for(let i=0;i+8<=target.length;) {
    let k=table[slot(target,i)]-1;
    if(k<0 || source.readUInt32LE(k)!==target.readUInt32LE(i) || source.readUInt32LE(k+4)!==target.readUInt32LE(i+4)){i++;continue;}
    let j=i;
    while(j>from&&k&&source[k-1]===target[j-1]){j--;k--;}
    let end=i+8;
    while(end<target.length&&k+end-j<source.length&&source[k+end-j]===target[end])end++;
    literal(target.subarray(from,j));copy(base+k,end-j);i=from=end;
  }
  literal(target.subarray(from));
}
const originals=[f.backupArchive,f.backupWorker,f.backupExecutable], modified=[f.archive,f.worker,f.executable,f.renderer];
originals.forEach((p,i)=>assert.equal(digest(p),spec.original[i]));
modified.forEach((p,i)=>assert.equal(digest(p),spec.target[i]));
const a=header(f.backupArchive), b=header(f.archive), size=fs.statSync(f.backupArchive).size-a.length;
const end=()=>parts.push(Buffer.alloc(4));
changes(a,b);
copy(a.length,size);
literal(range(f.archive,b.length+size,fs.statSync(f.archive).size-b.length-size));end();
changes(fs.readFileSync(f.backupWorker),fs.readFileSync(f.worker));end();
const ex=fs.readFileSync(f.backupExecutable), patched=fs.readFileSync(f.executable);
const at=ex.indexOf(sha(a.subarray(16,16+a.readUInt32LE(12))));
assert(at>0);copy(0,at);literal(patched.subarray(at,at+64));copy(at+64,ex.length-at-64);end();
const renderer=JSON.parse(a.subarray(16,16+a.readUInt32LE(12))).files.renderer.files["app.bundle.js"];
const start=a.length+Number(renderer.offset);
changes(range(f.backupArchive,start,renderer.size),fs.readFileSync(f.renderer),start);end();
const bytes=Buffer.concat(parts);
console.log({commands:parts.length-entries.length,added:entries.reduce((n,v)=>n+v,0),sha256:sha(bytes)});
fs.writeFileSync(output,require("zlib").gzipSync(bytes,{level:7}));
