using System;
using System.Linq;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Security.Cryptography;

namespace PPO {
internal sealed partial class Geo {
    internal sealed class Item {
        public string id,title;
        public Dictionary<string,string> files,legacy;
    }
    internal sealed class Profile {
        public string reader;
        public string[] names,target;
        public bool command;
        public Dictionary<string,string> media=new Dictionary<string,string>(),borrowed=new Dictionary<string,string>();
        internal Dictionary<string,string> inputs=new Dictionary<string,string>();
        internal byte[] app,sim;
        public string Key=>String.Join("+",names);
    }
    sealed class Mod { public string id,version; public string[] authors; public object dependencies; }
    sealed class Bundle { public string prefix,suffix,path; public string[][] patches; }
    sealed class Spec { public Bundle app,sim; public string modId,version,gameVersion; public int? order; }
    public int exeOffset,headerSize,saveSize,appSize;
    public long saveOffset,appOffset;
    public string saveHash,baseHeader,appHash;
    public int[] moves;
    public Dictionary<string,Item> modules;
    public Profile[] profiles;
    public Dictionary<string,string> delta;
    static JavaScriptSerializer Json=>new JavaScriptSerializer{MaxJsonLength=64000000,RecursionLimit=32};
    public static readonly Geo Data=Load();
    static Geo Load(){
        using(var s=new GZipStream(Release.Asset("geo.gz"),CompressionMode.Decompress))
        using(var r=new StreamReader(s))return Json.Deserialize<Geo>(r.ReadToEnd());
    }
    static readonly UTF8Encoding Utf=new UTF8Encoding(false,true);
    static string Hash(byte[] b){using(var h=new SHA256Cng())return Engine.Hex(h.ComputeHash(b));}
    public static Profile Find(string key){
        if(key==null||key=="off")return null;
        return Data.profiles.SingleOrDefault(x=>x.Key==key)??throw new IOException("Unknown GeoMods selection.");
    }
    public static string Source(string game,string name){
        string dir=Path.GetFullPath(Path.Combine(game,@"..\..\workshop\content\940230",Data.modules[name].id));
        Engine.Guard(dir);return dir;
    }
    public static string Label(string name)=>Data.modules[name].title.Split(':')[0];
    public static bool Ready(string status)=>status=="Build matches";
    public const string Pending="Awaiting GeoMods update";
    static void Require(bool ok){if(!ok)throw new InvalidDataException("Unsupported GeoMods format");}
    static void Validate(Bundle b,string path){
        Require(b!=null&&(b.path==null||b.path==path)&&b.patches!=null&&b.patches.Length<=2048&&
            b.patches.All(x=>x!=null&&x.Length==2&&!String.IsNullOrEmpty(x[0])&&x[1]!=null));
    }
    static List<Spec> LoadItem(string game,string name,Profile result,StringBuilder identity){
        var item=Data.modules[name];var dir=Source(game,name);
        if(!File.Exists(Path.Combine(dir,"mod.json")))throw new IOException("Missing");
        var workshop=new Workshop(game,item.id);
        string text(string key){
            var b=workshop.Verified(dir,key);
            identity.Append("|").Append(key).Append("=").Append(Hash(b));
            return Utf.GetString(b).TrimStart('\uFEFF');
        }
        identity.Append("|").Append(item.id).Append("/").Append(workshop.manifest);
        var m=Json.Deserialize<Mod>(text("mod.json"));
        Require(m.id==name&&m.authors.Contains("OmagaGod")&&!String.IsNullOrWhiteSpace(m.version)&&m.dependencies==null);
        var list=new List<Spec>();
        foreach(var f in item.files.OrderBy(x=>x.Key,StringComparer.Ordinal)){
            var raw=text(f.Key);
            var spec=Json.Deserialize<Spec>(raw);
            Require(spec.modId==f.Value&&!String.IsNullOrWhiteSpace(spec.version)&&(item.files.Count>1||spec.version==m.version));
            if(spec.gameVersion!=Release.Current.game+" (Steam build "+Release.Current.build+")")throw new IOException(Pending);
            var keys=Json.Deserialize<Dictionary<string,object>>(raw);
            Require(!keys.Keys.Except(new[]{"modId","name","version","order","gameVersion","app","sim","blockSize","drop"}).Any());
            foreach(var part in new[]{"app","sim"})
                Require(!((Dictionary<string,object>)keys[part]).Keys.Except(new[]{"prefix","suffix","path","patches"}).Any());
            Require(spec.order.HasValue);
            Validate(spec.app,"renderer/app.bundle.js");Validate(spec.sim,"renderer/simulation-worker.bundle.js");
            list.Add(spec);
        }
        Require(!workshop.files.Keys.Any(k=>!k.Contains("/")&&k.EndsWith(".json")&&k!="mod.json"&&!item.files.ContainsKey(k)));
        if(result!=null){
            string prefix=name=="geolanguages"||name=="geomods-complete"?"lang/":name=="geomusic"?"music/":name=="geosaga"?"media/":null;
            if(prefix!=null){
                int count=0;
                foreach(var key in workshop.files.Keys.Where(k=>k.StartsWith(prefix,StringComparison.Ordinal)).OrderBy(k=>k,StringComparer.Ordinal)){
                    if(workshop.files[key]==new string('0',40))continue;
                    string rel=(prefix=="lang/"?"geolang/":prefix=="music/"?"geomusic/":"geosaga/")+key.Substring(prefix.Length);
                    Require(MediaPath(rel));
                    var pin=Hash(workshop.Verified(dir,key));count++;
                    result.media.Add(rel,pin);result.inputs.Add(rel,Path.Combine(dir,key));
                    identity.Append("|").Append(rel).Append("=").Append(pin);
                }
                Require(count>0);
            }
        }
        return list;
    }
    public static string Check(string game,string name){
        try{LoadItem(game,name,null,new StringBuilder());return "Build matches";}
        catch(IOException e)when(new[]{"Missing",Pending,"Check subscription","Check Steam files","Steam update pending"}.Contains(e.Message)){return e.Message;}
        catch(Exception){return "Check Steam files";}
    }
    public static bool MediaPath(string rel)=>Regex.IsMatch(rel,@"\A(?:geolang/[\w-]+\.js|geomusic/[\w .()-]+\.ogg|geosaga/(?:img|video)/[\w .()-]+\.(?:jpg|webm))\z")&&!rel.Contains("..");
    public static Dictionary<string,string> Media(Profile p)=>p?.media??new Dictionary<string,string>();
    public static void PrepareMedia(Profile p,string game,string stage){
        foreach(var m in Media(p)){
            string input=p.inputs[m.Key],output=Path.Combine(stage,"media",m.Key);
            Engine.Guard(input);Engine.Guard(output);Directory.CreateDirectory(Path.GetDirectoryName(output));
            File.Copy(input,output);
            if(Engine.Hash(output)!=m.Value)throw new IOException("Workshop media changed.");
        }
    }
    static string Receipt(string game,string reader){
        Require(Regex.IsMatch(reader,@"\A[a-f0-9]{24}\z"));
        var path=Path.Combine(game,"resources",".ppo-profiles",reader+".json");
        Engine.Guard(path);return path;
    }
    public static Profile Record(string game,string reader){
        if(reader==null)return null;
        // Journals from the old launcher store a selection key instead of a reader.
        var prior=Data.profiles.SingleOrDefault(x=>x.Key==reader);
        if(prior!=null)return new Profile{names=prior.names,reader=prior.reader,media=prior.names.SelectMany(n=>Data.modules[n].legacy).ToDictionary(x=>x.Key,x=>x.Value)};
        var file=Receipt(game,reader);
        if(new FileInfo(file).Length>2000000)throw new IOException("Invalid GeoMods receipt.");
        var p=Json.Deserialize<Profile>(File.ReadAllText(file));
        var template=Find(p.Key);
        Require(p.reader==reader&&p.names.SequenceEqual(template.names)&&p.command==template.command&&p.target.Length==4&&
            p.media.Keys.Concat(p.borrowed.Keys).All(MediaPath)&&
            p.target.Concat(p.media.Values).Concat(p.borrowed.Values).All(h=>Regex.IsMatch(h,@"\A[a-f0-9]{64}\z")));
        return p;
    }
    public static IEnumerable<Profile> Records(string game){
        var dir=Path.Combine(game,"resources",".ppo-profiles");Engine.Guard(dir);
        if(Directory.Exists(dir))foreach(string path in Directory.GetFiles(dir,"*.json"))yield return Record(game,Path.GetFileNameWithoutExtension(path));
    }
    public static void Save(string game,Profile p){
        string file=Receipt(game,p.reader);
        if(File.Exists(file)){
            var old=Record(game,p.reader);
            if(!old.target.SequenceEqual(p.target)||!old.media.OrderBy(x=>x.Key).SequenceEqual(p.media.OrderBy(x=>x.Key))||
                !old.borrowed.OrderBy(x=>x.Key).SequenceEqual(p.borrowed.OrderBy(x=>x.Key)))throw new IOException("GeoMods profile differs. Keep the original setup.");
            return;
        }
        Directory.CreateDirectory(Path.GetDirectoryName(file));
        var tmp=file+"."+Guid.NewGuid().ToString("N");
        try{using(var s=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write)){
            var b=Utf.GetBytes(Json.Serialize(p));s.Write(b,0,b.Length);s.Flush(true);
        }File.Move(tmp,file);}finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
}
}
