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
const {changes,literal,copy}=require("./delta.cjs")(parts,entries);
const originals=[f.backupArchive,f.backupWorker,f.backupExecutable], modified=[f.archive,f.worker,f.executable,f.renderer];
originals.forEach((p,i)=>assert.equal(digest(p),spec.original[i]));
modified.forEach((p,i)=>assert.equal(digest(p),spec.target[i]));
const a=header(f.backupArchive), b=header(f.archive), size=fs.statSync(f.backupArchive).size-a.length;
const end=()=>parts.push(Buffer.alloc(4));
changes(a,b);
copy(a.length,size);
literal(range(f.archive,b.length+size,require("../installer/media.cjs").size));
const entriesOf=h=>JSON.parse(h.subarray(16,16+h.readUInt32LE(12))).files.electron.files;
for(const name of require("../installer/startup.cjs").names) {
  const old=entriesOf(a)[name], next=entriesOf(b)[name], start=a.length+Number(old.offset);
  changes(range(f.backupArchive,start,old.size),range(f.archive,b.length+Number(next.offset),next.size),start);
}
end();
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
