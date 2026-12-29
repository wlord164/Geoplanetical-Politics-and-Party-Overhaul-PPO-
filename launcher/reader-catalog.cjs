"use strict";
// Run with output file and a clean, verified standalone PPO stage. Only offsets,
// pins and PPO's own optional Frontline removal delta go into the launcher.
const fs=require("node:fs"),a=require("node:assert/strict"),crypto=require("node:crypto"),z=require("node:zlib");
const {packages,media}=require("./geo-inputs.json"), r=require("./release.json"), old=require("./geo-1302.json");
const f=require("../install.cjs").getFiles(process.argv[3]),sha=b=>crypto.hash("sha256",b);
function read(file,n,at){
  const fd=fs.openSync(file,"r"),b=Buffer.alloc(n);
  try{a.equal(fs.readSync(fd,b,0,n,at),n);return b}finally{fs.closeSync(fd)}
}
function header(file){return read(file,16,0).readUInt32LE(4)+8}
const headerSize=header(f.archive),raw=read(f.archive,headerSize,0),json=raw.subarray(16,16+raw.readUInt32LE(12)),h=JSON.parse(json).files;
const exe=fs.readFileSync(f.executable),exeOffset=exe.indexOf(sha(json));
a.equal(sha(exe),r.target[2]);a(exeOffset>0);
const original=read(f.backupArchive,header(f.backupArchive),0),e=JSON.parse(original.subarray(16,16+original.readUInt32LE(12))).files.renderer.files["app.bundle.js"];
const base=read(f.backupArchive,e.size,original.length+Number(e.offset)),delta={};
const {patchRenderer,patchWorker}=require("../patch.cjs");
for(const [k,bytes,out,pin] of [
 ["app",fs.readFileSync(f.renderer),patchRenderer(base,{geoCommand:true}),r.target[3]],
 ["sim",fs.readFileSync(f.worker),patchWorker(fs.readFileSync(f.backupWorker),{geoCommand:true}),r.target[1]]]){
  a.equal(sha(bytes),pin);new (require("node:vm").Script)(out.toString());
  const parts=[];require("./delta.cjs")(parts,[]).changes(bytes,out);delta[k]=Buffer.concat(parts).toString("base64");
}
const host=h.electron.files["save-io.js"],save=read(f.archive,host.size,headerSize+Number(host.offset));
a.equal(sha(save),host.integrity.hash);
const entries=[host,h.renderer.files["simulation-worker.bundle.js"],h.renderer.files["app.bundle.js"]].map(x=>{
  const b=Buffer.from(JSON.stringify(x)),pos=json.indexOf(b);
  a(pos>0&&pos===json.lastIndexOf(b));return {pos,len:b.length,block:x.integrity.blockSize}
});
const moves=["GEOSAV\\0\\0","'saves'","LOCAL_AUTOSAVES_DIR"].map((name,i)=>{
  const key=i?"app.getPath('userData'), "+name:"const MAGIC = '"+name;
  const at=save.indexOf(key);a(at>=0&&at===save.lastIndexOf(key));return at+key.length-name.length;
});
const modules=Object.fromEntries(packages.map(({module,id,title,specs})=>[module,{id,title,legacy:media[module]||{},files:Object.fromEntries(specs.map(s=>[s.n,s.name]))}]));
const profiles=old.map(({names,reader})=>({names,reader,command:names.some(n=>n==="geomods-complete"||n==="geocommand")}));
const plan={profiles,modules,delta,headerSize,exeOffset,entries,moves,saveOffset:Number(host.offset),saveSize:host.size,saveHash:sha(save),baseHeader:sha(json),appOffset:original.length+Number(e.offset),appSize:e.size,appHash:sha(base)};
fs.writeFileSync(process.argv[2],z.gzipSync(JSON.stringify(plan)));
