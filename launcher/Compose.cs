using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using System.Security.Cryptography;

namespace PPO {
internal sealed partial class Geo {
    internal sealed class Entry {public int pos,len,block;}
    public Entry[] entries;
    static readonly Release R=Release.Current;
    static byte[] ReadAt(Stream s,long offset,int size){
        s.Position=offset;
        var b=new BinaryReader(s).ReadBytes(size);
        if(b.Length!=size)throw new EndOfStreamException();
        return b;
    }
    static byte[] Reduced(byte[] src,string key){
        using(var plan=new BinaryReader(new MemoryStream(Convert.FromBase64String(Data.delta[key]))))
        using(var result=new MemoryStream(src.Length)){
            while(plan.BaseStream.Position<plan.BaseStream.Length){
                int n=plan.ReadInt32();
                if(n>0)result.Write(src,checked((int)plan.ReadInt64()),n);
                else result.Write(plan.ReadBytes(-n),0,-n);
            }
            return result.ToArray();
        }
    }
    // Replay only PPO's two script deltas. No files or Workshop code are run.
    static byte[][] Scripts(Stream archive,Stream worker){
        var results=new byte[4][];
        using(var zip=new GZipStream(Release.Asset("changes.gz"),CompressionMode.Decompress))
        using(var plan=new BinaryReader(new BufferedStream(zip,131072))){
            for(int i=0;i<4;i++)using(var dst=new MemoryStream()){
                for(int n;(n=plan.ReadInt32())!=0;){
                    if(n<0){var s=plan.ReadBytes(-n);if(i%2==1)dst.Write(s,0,s.Length);}
                    else{
                        var offset=plan.ReadInt64();
                        if(i%2==1)dst.Write(ReadAt(i==1?worker:archive,offset,n),0,n);
                    }
                }
                if(i%2==1){results[i]=dst.ToArray();Require(Hash(results[i])==R.target[i]);}
            }
        }
        return results;
    }
    static string Replace(string s,string old,string value,string error){
        int pos=s.IndexOf(old,StringComparison.Ordinal);
        if(pos<0||s.IndexOf(old,pos+1,StringComparison.Ordinal)>=0)throw new IOException(error);
        return s.Substring(0,pos)+value+s.Substring(pos+old.Length);
    }
    static byte[] Merge(byte[] stock,byte[] host,Bundle[] parts,string reader){
        var original=Utf.GetString(stock);var result=Utf.GetString(host);
        foreach(var b in parts)foreach(var edit in b.patches){
            original=Replace(original,edit[0],edit[1],"GeoMods edits conflict on the base game. Try a different selection.");
            result=Replace(result,edit[0],edit[1],"PPO conflict in this selection. Try another setup or check for a PPO fix.");
            Require(result.Length<96000000);
        }
        result=String.Concat(parts.Select(x=>x.prefix))+result+String.Concat(parts.Select(x=>x.suffix));
        if(reader!=null){
            const string error="This selection conflicts with PPO save protection.";
            result=Replace(result,"saveVersion:QIe,gameVersion:gOr,seed0:","saveVersion:QIe,ppoGeoReader:\""+reader+"\",gameVersion:gOr,seed0:",error);
            const string load="this.applyInto(g,o)}catch";
            result=Replace(result,load,"if((o.manifest||o).ppoGeoReader!==\""+reader+"\")throw Error(\"Use the matching PPO and GeoMods selection for this campaign.\");"+load,error);
        }
        return Utf.GetBytes(result);
    }
    static Profile ReadSelection(string game,Profile template,out Spec[] edits){
        var p=new Profile{names=template.names,command=template.command};
        var identity=new StringBuilder("ppo-geo-auto-v1|"+R.build+"|"+R.target[1]+"|"+R.target[3]+"|"+p.Key);
        edits=p.names.SelectMany(n=>LoadItem(game,n,p,identity)).OrderBy(x=>x.order).ToArray();
        Require(edits.Select(x=>x.order).Distinct().Count()==edits.Length&&edits.Select(x=>x.modId).Distinct().Count()==edits.Length);
        p.reader=Hash(Utf.GetBytes(identity.ToString())).Substring(0,24);
        return p;
    }
    public static void Recheck(string game,Profile p){
        if(p!=null&&ReadSelection(game,p,out _).reader!=p.reader)throw new IOException("Workshop changed. Review your selection again.");
    }
    public static Profile Preview(string game,Profile template,Profile active){
        var p=ReadSelection(game,template,out var edits);
        foreach(var m in p.media.ToArray()){
            var file=Path.Combine(game,"resources",m.Key);Engine.Guard(file);
            if(!Media(active).ContainsKey(m.Key)&&File.Exists(file)){
                if(Engine.Hash(file)!=m.Value)throw new IOException("Existing media differs. Preserve your original GeoMods media before switching.");
                p.media.Remove(m.Key);p.borrowed.Add(m.Key,m.Value);
            }
        }
        string original(string rel,string hash){
            string file=Path.Combine(game,"resources",rel),bak=file+".party-mod-original";
            Engine.Guard(file);Engine.Guard(bak);
            return File.Exists(bak)&&Engine.Hash(bak)==hash?bak:file;
        }
        var sim=original(@"app.asar.unpacked\renderer\simulation-worker.bundle.js",R.original[1]);
        var archive=Path.Combine(game,"resources","app.asar")+(sim.EndsWith(".party-mod-original")?".party-mod-original":"");
        Engine.Guard(archive);
        using(var a=File.OpenRead(archive))using(var w=File.OpenRead(sim)){
            var stock=ReadAt(a,Data.appOffset,Data.appSize);
            var worker=ReadAt(w,0,checked((int)w.Length));
            Require(Hash(stock)==Data.appHash&&Hash(worker)==R.original[1]);
            var host=Scripts(a,w);
            p.app=Merge(stock,p.command?Reduced(host[3],"app"):host[3],edits.Select(x=>x.app).ToArray(),null);
            p.sim=Merge(worker,p.command?Reduced(host[1],"sim"):host[1],edits.Select(x=>x.sim).ToArray(),p.reader);
        }
        return p;
    }
    static byte[] FileInfoBytes(byte[] bytes,Entry entry,long offset){
        var blocks=new List<string>();
        using(var h=new SHA256Cng())for(int i=0;i<bytes.Length;i+=entry.block)
            blocks.Add(Engine.Hex(h.ComputeHash(bytes,i,Math.Min(entry.block,bytes.Length-i))));
        var obj=new Dictionary<string,object>{{"size",bytes.Length}};
        if(offset<0)obj.Add("unpacked",true);else obj.Add("offset",offset.ToString(System.Globalization.CultureInfo.InvariantCulture));
        obj.Add("integrity",new {algorithm="SHA256",hash=Hash(bytes),blockSize=entry.block,blocks});
        return Utf.GetBytes(Json.Serialize(obj));
    }
    static byte[] Splice(byte[] src,Entry[] fields,byte[][] values){
        using(var s=new MemoryStream()){
            int prev=0;
            foreach(int i in Enumerable.Range(0,fields.Length).OrderBy(i=>fields[i].pos)){
                var e=fields[i];s.Write(src,prev,e.pos-prev);s.Write(values[i],0,values[i].Length);prev=e.pos+e.len;
            }
            s.Write(src,prev,src.Length-prev);return s.ToArray();
        }
    }
    public static void Activate(string game,Profile p,Func<int,string> file){
        string tmp=Path.Combine(Path.GetDirectoryName(file(0)),"combined");
        byte[] header;
        using(var a=File.OpenRead(file(0))){
            var json=ReadAt(a,16,BitConverter.ToInt32(ReadAt(a,12,4),0));
            var service=ReadAt(a,Data.headerSize+Data.saveOffset,Data.saveSize);
            Require(Hash(json)==Data.baseHeader&&Hash(service)==Data.saveHash);
            var folder=Utf.GetBytes("\"ppo-geomods/"+p.reader+"\", ");
            service=Splice(service,Data.moves.Select((pos,i)=>new Entry{pos=pos,len=i==0?10:0}).ToArray(),
                new[]{Utf.GetBytes("PG"+p.reader.Substring(0,6)),folder,folder});
            header=Splice(json,Data.entries,new[]{FileInfoBytes(service,Data.entries[0],a.Length-Data.headerSize),
                FileInfoBytes(p.sim,Data.entries[1],-1),FileInfoBytes(p.app,Data.entries[2],-1)});
            using(var dst=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write)){
                int padded=(header.Length+3)&~3;
                var writer=new BinaryWriter(dst);
                writer.Write(4);writer.Write(padded+8);writer.Write(padded+4);writer.Write(header.Length);
                writer.Write(header);writer.Write(new byte[padded-header.Length]);
                a.Position=Data.headerSize;a.CopyTo(dst,1048576);writer.Write(service);dst.Flush(true);
            }
        }
        File.Delete(file(0));File.Move(tmp,file(0));
        using(var exe=File.Open(file(2),FileMode.Open,FileAccess.ReadWrite)){
            Require(Utf.GetString(ReadAt(exe,Data.exeOffset,64))==Data.baseHeader);
            exe.Position=Data.exeOffset;exe.Write(Utf.GetBytes(Hash(header)),0,64);exe.Flush(true);
        }
        File.WriteAllBytes(file(1),p.sim);File.WriteAllBytes(file(3),p.app);
        p.target=new[]{Engine.Hash(file(0)),Hash(p.sim),Engine.Hash(file(2)),Hash(p.app)};
        p.app=p.sim=null;
        Save(game,p);
    }
}
}
