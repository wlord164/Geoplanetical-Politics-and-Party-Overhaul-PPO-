using System;
using System.Linq;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Security.Cryptography;

namespace PPO {
// Only coordinates, PPO's Frontline removal delta and pinned identities ship.
// All GeoMods strings and media come from the selected local Workshop files.
internal sealed class Geo {
    internal sealed class Item {
        public string id, title, version;
        public Dictionary<string,string> files, media;
    }
    internal sealed class Edit { public int pos,len; public string text; }
    internal sealed class Service {
        public long offset;
        public int size;
        public Edit[] moves;
    }
    internal sealed class Profile {
        public string reader,steamRenderer;
        public string[] guard;
        public Service service;
        public string[] names,target;
        public string[][] previous;
        public string[][] sources;
        public bool command;
        public int[][] app,sim;
        public Edit[] edits;
        public string exeHeader;
        public string Key=>String.Join("+",names);
        public override string ToString()=>Key=="geomods-complete+geomusic+geosaga+geoera" ? "All 14 · Complete + GeoMusic + GeoSaga + GeoEra" : String.Join(" + ",names.Select(n=>Data.modules[n].title.Split(':')[0]+" "+Data.modules[n].version));
    }
    sealed class Bundle { public string prefix,suffix; public string[][] patches; }
    sealed class Spec { public Bundle app,sim; }
    public Dictionary<string,Dictionary<string,Dictionary<string,Edit[]>>> updates;
    static string Bind(string value,Edit[] changes) {
        var text=new StringBuilder(value.Length);
        int start=0;
        foreach(var change in changes) {
            text.Append(value,start,change.pos-start);
            text.Append(change.text);
            start=change.pos+change.len;
        }
        return text.Append(value,start,value.Length-start).ToString();
    }
    public int exeOffset,headerSize;
    public Dictionary<string,Item> modules;
    public Profile[] profiles;
    public Dictionary<string,string> delta;
    static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=64000000};
    public static readonly Geo Data=Load();
    static Geo Load(){
        using(var s=new GZipStream(Release.Asset("geo.gz"),CompressionMode.Decompress))
        using(var r=new StreamReader(s))return Json.Deserialize<Geo>(r.ReadToEnd());
    }
    public static Profile Known(string[] v){
        // Require a profile-specific file. A renderer may be shared by several
        // selections. Never infer a selection from mixed release hashes.
        if(v.Take(3).All(h=>h==null))return null;
        Func<string[],bool> match=pin=>pin!=null&&v.Length==4&&pin.Length==4&&
            v.Select((h,i)=>h==null||h==pin[i]).All(x=>x);
        var found=Data.profiles.Where(x=>match(x.target)||x.previous?.Any(match)==true).Take(2).ToArray();
        return found.Length==1?found[0]:null;
    }
    public static Profile Find(string key){
        if(key==null||key=="off")return null;
        return Data.profiles.SingleOrDefault(x=>x.Key==key)??throw new IOException("Unknown GeoMods selection. Keep the current version.");
    }
    public static string Source(string game,string name){
        var item=Data.modules[name];
        string dir=Path.GetFullPath(Path.Combine(game,@"..\..\workshop\content\940230",item.id));
        Engine.Guard(dir);
        return dir;
    }
    public static byte[] Read(string file,string pin){
        Engine.Guard(file);
        if(!File.Exists(file)||new FileInfo(file).Length>64000000)throw new IOException("Missing or unsupported GeoMods file "+Path.GetFileName(file));
        var b=File.ReadAllBytes(file);
        using(var h=new SHA256Cng())if(Engine.Hex(h.ComputeHash(b))!=pin)
            throw new IOException("GeoMods changed. Keep the matching reader and check for a tested PPO update. File "+Path.GetFileName(file));
        return b;
    }
    // Cache only hash-pinned patch specifications on the player's own computer.
    // A missing Workshop item or a media mismatch is never bypassed.
    static byte[] Input(string game,string dir,string key,string pin,bool keep,out bool saved){
        string src=Path.Combine(dir,key),cache=Path.Combine(game,"resources",".ppo-verified",pin+".json");
        Engine.Guard(src);Engine.Guard(cache);saved=false;
        if(!File.Exists(src))throw new IOException("Wait for Steam to finish downloading "+key);
        byte[] data;
        try{data=Read(src,pin);}
        catch(IOException)when(File.Exists(cache)){saved=true;return Read(cache,pin);}
        if(keep&&!File.Exists(cache)){
            Directory.CreateDirectory(Path.GetDirectoryName(cache));
            string tmp=cache+"."+Guid.NewGuid().ToString("N");
            try{
                File.WriteAllBytes(tmp,data);
                if(Engine.Hash(tmp)!=pin)throw new IOException("Could not verify the saved Workshop copy.");
                File.Move(tmp,cache);
            }finally{if(File.Exists(tmp))File.Delete(tmp);}
        }
        return data;
    }
    public static string Label(string name)=>Data.modules[name].title.Split(':')[0]+" "+Data.modules[name].version;
    public static bool Ready(string status)=>status=="Verified"||status=="Verified copy";
    public static string Check(string game,string name){
        try{
            var m=Data.modules[name];var dir=Source(game,name);
            if(!Directory.Exists(dir))return "Missing";
            bool saved=false;
            foreach(var pair in m.files){
                Engine.Guard(Path.Combine(dir,pair.Key));
                if(!File.Exists(Path.Combine(dir,pair.Key)))return "Downloading or missing";
                Input(game,dir,pair.Key,pair.Value,false,out bool fallback);saved|=fallback;
            }
            foreach(var pair in m.media){
                var path=MediaSource(dir,pair.Key);
                Engine.Guard(path);
                if(!File.Exists(path))return "Missing media";
                if(Engine.Hash(path)!=pair.Value)return "Changed media";
            }
            return saved?"Verified copy":"Verified";
        }catch(UnauthorizedAccessException){return "Access denied";}catch(IOException){return "Changed";}
    }
    static string MediaSource(string dir,string rel){
        var folder=rel.StartsWith("geolang/")?"lang":rel.StartsWith("geomusic/")?"music":"media";
        return Path.Combine(dir,folder,rel.Substring(rel.IndexOf('/')+1));
    }
    public static Dictionary<string,string> Media(Profile p){
        var result=new Dictionary<string,string>();
        if(p!=null)foreach(var name in p.names)foreach(var m in Data.modules[name].media)result.Add(m.Key,m.Value);
        return result;
    }
    public static void PrepareMedia(Profile p,string game,string stage){
        if(p==null)return;
        foreach(var name in p.names)foreach(var m in Data.modules[name].media){
            var input=MediaSource(Source(game,name),m.Key);
            var output=Path.Combine(stage,"media",m.Key);
            Engine.Guard(output);Directory.CreateDirectory(Path.GetDirectoryName(output));
            using(var dst=new FileStream(output,FileMode.CreateNew)) {
                var bytes=Read(input,m.Value);dst.Write(bytes,0,bytes.Length);dst.Flush(true);
            }
        }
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
    public static void Compose(Profile p,string game,string file,int number){
        if(number==2){
            using(var s=File.OpenWrite(file)){s.Position=Data.exeOffset;var b=Encoding.ASCII.GetBytes(p.exeHeader);s.Write(b,0,b.Length);s.Flush(true);}
            return;
        }
        bool worker=number==1;
        byte[] bytes=File.ReadAllBytes(file);
        if(p.command)bytes=Reduced(bytes,worker?"sim":"app");
        var parts=new List<string>{Encoding.UTF8.GetString(bytes)};
        foreach(var src in p.sources){
            string dir=Source(game,src[0]);
            var spec=Json.Deserialize<Spec>(Encoding.UTF8.GetString(Input(game,dir,src[1],Data.modules[src[0]].files[src[1]],true,out _)));
            var set=worker?spec.sim:spec.app;
            parts.Add(set.prefix);parts.Add(set.suffix);
            string name=src[1]=="patches.json"?"geomods":Path.GetFileNameWithoutExtension(src[1]);
            var changes=Data.updates[worker?"sim":"app"][name];
            for(int i=0;i<set.patches.Length;i++) {
                string input=set.patches[i][1];
                parts.Add(changes.TryGetValue(i.ToString(System.Globalization.CultureInfo.InvariantCulture),out var edits)?Bind(input,edits):input);
            }
        }
        if(worker)parts.AddRange(p.guard);
        using(var s=new StreamWriter(file,false,new UTF8Encoding(false,true),131072)){
            foreach(var x in worker?p.sim:p.app)s.Write(parts[x[0]].Substring(x[1],x[2]));
        }
    }
    // Extend the player's original save service locally. Existing file offsets
    // and all other archive content stay in place.
    public static void AppendService(Profile p, FileStream archive, int headerSize) {
        AppendLocal(p.service,archive,headerSize);
    }
    static void AppendLocal(Service svc,FileStream archive,int headerSize) {
        archive.Position=headerSize+svc.offset;
        byte[] src=new byte[svc.size];
        for(int n=0;n<src.Length;){
            int count=archive.Read(src,n,src.Length-n);
            if(count<=0)throw new EndOfStreamException("Missing local save service.");
            n+=count;
        }
        archive.Position=archive.Length;
        int pos=0;
        foreach(var edit in svc.moves) {
            archive.Write(src,pos,edit.pos-pos);
            var value=Encoding.UTF8.GetBytes(edit.text);
            archive.Write(value,0,value.Length);
            pos=edit.pos+edit.len;
        }
        archive.Write(src,pos,src.Length-pos);
    }
    public static byte[] Header(Profile p,byte[] src){
        using(var ms=new MemoryStream())using(var w=new BinaryWriter(ms)){
            ms.Position=16;int pos=0;
            foreach(var e in p.edits.OrderBy(x=>x.pos)){
                w.Write(src,16+pos,e.pos-pos);w.Write(Encoding.UTF8.GetBytes(e.text));pos=e.pos+e.len;
            }
            w.Write(src,16+pos,BitConverter.ToInt32(src,12)-pos);
            int len=(int)ms.Length-16,pad=(len+3)&~3;ms.SetLength(16+pad);
            ms.Position=0;w.Write(4);w.Write(pad+8);w.Write(pad+4);w.Write(len);
            return ms.ToArray();
        }
    }
}
}
