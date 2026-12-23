"use strict";
// Developer build tool. Run after pack.cjs against a verified disposable PPO install.
// Inputs: staged game, local Steam Workshop content/940230, empty output directory.
// Coordinates refer to UTF-16 code units, matching the launcher's string indexing.
// The emitted plan contains no copies of game bundles or third-party replacements.
const fs=require('fs'),a=require('assert/strict'),path=require('path'),crypto=require('crypto'),vm=require('vm'),z=require('zlib');
const [game, workshop, out] = process.argv.slice(2).map(n=>fs.realpathSync(n));
const r=require('./release.json'),p=require('../install.cjs').getFiles(game);
const {packages:list,media}=require('./geo-inputs.json');
const {patchWorker,patchRenderer}=require('../patch.cjs');
function mod(name){return path.join(workshop,list.find(x=>x.module===name).id)}
function hash(file){
  const fd=fs.openSync(file,'r'),b=Buffer.alloc(4194304),h=crypto.createHash('sha256');
  try {for(let n;n=fs.readSync(fd,b);)h.update(b.subarray(0,n));return h.digest('hex')}
  finally{fs.closeSync(fd)}
}
function stockRenderer(){
  const fd=fs.openSync(p.backupArchive,'r');
  function get(n,at){const b=Buffer.alloc(n);a.equal(fs.readSync(fd,b,0,n,at),n);return b}
  try{
    let h=get(16,0),entry=JSON.parse(get(h.readUInt32LE(12),16)).files.renderer.files['app.bundle.js'];
    return get(entry.size,8+h.readUInt32LE(4)+Number(entry.offset));
  }finally{fs.closeSync(fd)}
}
a.deepEqual([p.archive,p.worker,p.executable,p.renderer].map(hash),r.target);
a.deepEqual([p.backupArchive,p.backupWorker,p.backupExecutable].map(hash),r.original);
for(const item of list)for(const spec of item.specs)
  a.equal(hash(path.join(mod(item.module),spec.n)),spec.hash,item.module);
const mods=list.filter(x=>x.specs.length===1).map(x=>({
  ...JSON.parse(fs.readFileSync(path.join(mod(x.module),x.specs[0].n),'utf8')),name:x.module
})).sort((x,y)=>(x.order||1)-(y.order||1));
const sha=b=>crypto.hash('sha256',b),q=JSON.stringify;
const asar=fs.openSync(p.archive,'r'),hb=Buffer.alloc(16);fs.readSync(asar,hb);let orig=Buffer.alloc(hb.readUInt32LE(12));fs.readSync(asar,orig);const start=8+hb.readUInt32LE(4),exe=fs.readFileSync(p.executable),at=exe.indexOf(sha(orig));a(at>0);
let base={app:fs.readFileSync(p.renderer,'utf8'),sim:fs.readFileSync(p.worker,'utf8')},reduced={};
function delta(source,target){
  const parts=[];
  require('./delta.cjs')(parts,[]).changes(source,target);
  return Buffer.concat(parts).toString('base64');
}
let plan={modules:{},profiles:[],exeOffset:at,headerSize:start,delta:{}};
for(let k of ['sim','app']){let b=k==='sim'?patchWorker(fs.readFileSync(p.backupWorker),{geoCommand:true}):patchRenderer(stockRenderer(),{geoCommand:true});reduced[k]=b.toString();plan.delta[k]=delta(Buffer.from(base[k]),b);console.log(k,'PPO only delta',plan.delta[k].length)}
for(let x of list){
let media={};for(let [folder,dest,pattern] of [['lang','geolang',/\.js$/],['music','geomusic',/\.ogg$/],['media','geosaga',/\.(jpg|webm|mp4)$/]]){
 let base=mod(x.module)+'/'+folder;if(!fs.existsSync(base))continue;
 for(let n of fs.readdirSync(base,{recursive:true}).filter(n=>pattern.test(n)).sort())media[dest+'/'+n.replaceAll('\\','/')]=hash(base+'/'+n)
}
a.deepEqual(media,require('./geo-inputs.json').media[x.module]||{},x.module);
plan.modules[x.module]={id:x.id,version:x.version,title:x.title,files:Object.fromEntries(x.specs.map(s=>[s.n,s.hash])),media};
}
const complete=mods.filter(m=>list.find(x=>x.module==='geomods-complete').specs.some(s=>s.name===m.name)).sort((a,b)=>a.order-b.order);
a.equal(complete.length,11);
const profiles=[...mods.map(m=>[m.name]),['geointerface','georesearch'],['geointerface','geolanguages','geomusic'],['geocommand','geointerface'],['geomods-complete'],['geomods-complete','geomusic'],['geomods-complete','geomusic','geosaga','geoera']];
// Each exact selection has a separate local namespace and an independent
// container signature. Preserve the normal game and save version checks.
const readerSignatures=new Set(), tails=[];
// A slow first paint under contention can trip the ten-second fallback
// even while the renderer is compiling shaders. Only combined profiles get
// a longer paint deadline. Leave the WebGL and menu recovery paths intact.
function startupGuard(profile,header){
 const entry=header.files.electron.files["startup-guard.js"],old=Buffer.from(q(entry));
 a(!entry.unpacked&&entry.integrity.blockSize>entry.size);
 const buf=Buffer.alloc(entry.size),pos=orig.indexOf(old);
 a(pos>=0&&pos===orig.lastIndexOf(old));
 a.equal(fs.readSync(asar,buf,0,buf.length,start+Number(entry.offset)),buf.length);
 a.equal(sha(buf),entry.integrity.hash);
 const prefix="const FIRST_FRAME_DEADLINE_MS = ",anchor=prefix+"10000;";
 const off=buf.indexOf(anchor);a(off>=0&&off===buf.lastIndexOf(anchor));
 const byte=off+prefix.length;
 buf[byte]=54; // 10000 -> 60000 ms, same byte count and ASAR offsets
 profile.paintOffset=Number(entry.offset)+byte;
 new vm.Script(buf.toString());
 entry.integrity.hash=sha(buf);entry.integrity.blocks=[entry.integrity.hash];
 profile.edits.push({pos,len:old.length,text:q(entry)});
}
function localService(profile,header,window){
 const entry=header.files.electron.files[window?"main.js":"save-io.js"],old=Buffer.from(q(entry));
 a(!entry.unpacked && entry.integrity && entry.integrity.blockSize>entry.size);
 const src=Buffer.alloc(entry.size),pos=orig.indexOf(old);a(pos>=0);
 a.equal(fs.readSync(asar,src,0,src.length,start+Number(entry.offset)),src.length);
 a.equal(sha(src),entry.integrity.hash);
 const edit=(key,skip,len,text)=>{
   const at=src.indexOf(key);a(at>=0&&at===src.lastIndexOf(key),key);
   return {pos:at+skip,len,text};
 };
 let moves;
 if(window){
  // The renderer can reach the menu without ready-to-show. Consume either
  // signal once. Keep the guarded IPC and native monitor/fullscreen logic.
  const ready="win.once('ready-to-show', () => {\n    startupGuard.markFirstFrame();\n    showAtLaunch();\n  });";
  const done="() => startupGuard.markBootDone()";
  moves=[
   edit(ready,0,ready.length,[
     "const launchWindow=win;",
     "  const revealOnFrame=()=>{",
     "    if(win!==launchWindow||win.isDestroyed())return;",
     "    startupGuard.markFirstFrame();",
     "    showAtLaunch();",
     "  };",
     "  win.once('ready-to-show',revealOnFrame);",
     "  win.ppoMenuReady=()=>{",
     "    delete launchWindow.ppoMenuReady;",
     "    launchWindow.removeListener('ready-to-show',revealOnFrame);",
     "    if(win!==launchWindow||win.isDestroyed()||win.isVisible()||win.isMinimized())return;",
     "    diagnostics.write('info','ppo.menu-reveal','Showing the loaded menu');",
     "    revealOnFrame();",
     "  };"].join('\n')),
   edit(done,0,done.length,"()=>{startupGuard.markBootDone();win?.ppoMenuReady?.()}")
  ];
 }else{
 const magic="PG"+profile.reader.slice(0,6);
 a(!readerSignatures.has(magic));readerSignatures.add(magic);
 const folder=JSON.stringify('ppo-geomods/'+profile.reader)+', ';
 moves=[
   edit("const MAGIC = 'GEOSAV",15,10,magic),
   edit("app.getPath('userData'), 'saves'",25,0,folder),
   edit("app.getPath('userData'), LOCAL_AUTOSAVES_DIR",25,0,folder)
 ];
 a.equal(src.subarray(moves[0].pos,moves[0].pos+10).toString(),"GEOSAV\\0\\0");
 }
 profile[window?'windowService':'service']={offset:Number(entry.offset),size:entry.size,moves};
 let spans=[],cursor=0;
 for(const m of moves){a(m.pos>=cursor);spans.push(src.subarray(cursor,m.pos),Buffer.from(m.text));cursor=m.pos+m.len}
 const bytes=Buffer.concat([...spans,src.subarray(cursor)]);new vm.Script(require('module').wrap(bytes.toString()));
 const prefix=window?tails.pop():Buffer.alloc(0);
 entry.size=bytes.length;entry.offset=String(fs.fstatSync(asar).size-start+prefix.length);
 entry.integrity.hash=sha(bytes);entry.integrity.blocks=[sha(bytes)];
 profile.edits.push({pos,len:old.length,text:q(entry)});tails.push(Buffer.concat([prefix,bytes]));
}
function compose(k,base,ls,profile){
 let raw=[base],pre=[],post=[],pieces=[[0,0,base.length]];
 const stringOf=([j,off,len])=>raw[j].slice(off,off+len);
 let s=base;
 function cut(pos){let n=0;for(let i=0;i<pieces.length;i++){let [id,start,len]=pieces[i];if(pos===n)return i;if(pos<n+len){let l=pos-n;pieces.splice(i,1,[id,start,l],[id,start+l,len-l]);return i+1}n+=len}a.equal(n,pos);return pieces.length}
 for(let m of ls){
 let obj=m[k];for(let [v,arr] of [[obj.prefix,pre],[obj.suffix,post]]){raw.push(v||'');if(v)arr.push([raw.length-1,0,v.length])}
 let i=0;for(let [old,val] of obj.patches){
 raw.push(val);let skip=0,len=val.length;
 // Keep the PPO boot migrations before the two GeoMods callbacks. Keep the richer PPO player view.
 if(k==='sim'&&m.name==='geomods'&&i===15){skip=old.indexOf('try{');old=old.slice(skip);len-=skip}
 if(k==='sim'&&m.name==='geocore'&&i===30){len=val.indexOf('player:n');old=old.slice(0,old.indexOf('player:n'))}
 let idx=s.indexOf(old);a(idx>=0&&s.indexOf(old,idx+1)<0,m.name+' '+k+' '+i);
 let l=cut(idx),end=cut(idx+old.length);pieces.splice(l,end-l,...(len?[[raw.length-1,skip,len]]:[]));
 s=s.slice(0,idx)+val.slice(skip,skip+len)+s.slice(idx+old.length);i++
 }}

 if(k==='sim'){
    const guards=require('./geo-rules.cjs').rules(ls.map(m=>m.name),profile.reader);
    profile.guard=guards.map(x=>x[2]);
    for(const [anchor,before,rule] of guards){
        const pos=s.indexOf(anchor);a(pos>=0&&s.indexOf(anchor,pos+1)<0,anchor);
        const off=pos+before.length,at=cut(off);raw.push(rule);
        pieces.splice(at,0,[raw.length-1,0,rule.length]);s=s.slice(0,off)+rule+s.slice(off);
    }
 }
 pieces=[...pre,...pieces,...post];const text=pieces.map(stringOf).join('');a.equal(text,pre.map(stringOf).join('')+s+post.map(stringOf).join(''));new vm.Script(text);
 return {pieces,buf:Buffer.from(text)}
}
let hashes=[];
for(let names of profiles){
 let ls=mods.filter(m=>names.includes(m.name)||names.includes('geomods-complete')&&complete.includes(m)).sort((a,b)=>a.order-b.order),command=ls.some(m=>m.name==='geocommand');
 let profile={names,command,sources:ls.map(m=>[(names.includes('geomods-complete')&&complete.includes(m))?'geomods-complete':m.name,m.name==='geomods'?'patches.json':m.name+'.json']),target:[],edits:[]};
 let header=JSON.parse(orig),entries=header.files.renderer.files;
 profile.reader=sha(q(["ppo-geo-reader-1",r.geoReaderVersion,r.depot,names.map(n=>plan.modules[n])])).slice(0,24);
 const prior=[...require('./geo-lab8.json'),...require('./geo-lab9.json'),...require('./geo-lab10.json'),...require('./geo-lab11.json'),...require('./geo-rc1.json'),...require('./geo-rc2.json'),...require('./geo-rc3.json'),...require('./geo-preflight.json')]
   .filter(x=>x.reader===profile.reader&&q(x.names)===q(names));
 if(prior.length)profile.previous=prior.map(x=>x.target);
 localService(profile,header,false);
 localService(profile,header,true);
 startupGuard(profile,header);
 for(let [k,name,number] of [['app','app.bundle.js',3],['sim','simulation-worker.bundle.js',1]]){
 let {pieces,buf}=compose(k,command?reduced[k]:base[k],ls,profile);profile[k]=pieces;
 let entry=entries[name],i=entry.integrity,old=Buffer.from(q(entry)),pos=orig.indexOf(old);a(pos>0);entry.size=buf.length;profile.target[number]=i.hash=sha(buf);i.blocks=[];for(let n=0;n<buf.length;n+=i.blockSize)i.blocks.push(sha(buf.subarray(n,n+i.blockSize)));
 profile.edits.push({pos,len:old.length,text:q(entry)});

 }
 let b=Buffer.from(q(header)),pad=Math.ceil(b.length/4)*4,out=Buffer.alloc(16+pad);[4,pad+8,pad+4,b.length].forEach((n,i)=>out.writeUInt32LE(n,i*4));b.copy(out,16);
 exe.write(sha(b),at,'ascii');profile.exeHeader=sha(b);profile.target[2]=sha(exe);hashes.push(crypto.createHash('sha256').update(out));plan.profiles.push(profile);
 console.log(names.join('+'),profile.target[1].slice(0,10));
}
const paint=start+plan.profiles[0].paintOffset;
a(plan.profiles.every(p=>start+p.paintOffset===paint));
let buf=Buffer.alloc(8388608),edited=false;
for(let pos=start,n;(n=fs.readSync(asar,buf,0,buf.length,pos));pos+=n){
 if(paint>=pos&&paint<pos+n){a.equal(buf[paint-pos],49);buf[paint-pos]=54;edited=true}
 for(let h of hashes)h.update(buf.subarray(0,n));
}
a(edited);
hashes.forEach((h,i)=>plan.profiles[i].target[0]=h.update(tails[i]).digest('hex'));
fs.closeSync(asar);
fs.writeFileSync(path.join(out,'geo.gz'),z.gzipSync(q(plan)),{flag:'wx'});
