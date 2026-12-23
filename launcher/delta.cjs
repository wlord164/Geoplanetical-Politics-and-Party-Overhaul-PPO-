"use strict";
// The same sparse copy/literal encoding is used for the original PPO package
// and the smaller, PPO-only diff which removes the Frontline implementation.
module.exports = function encoder(parts, entries) {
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
  return {changes, literal, copy};
};
