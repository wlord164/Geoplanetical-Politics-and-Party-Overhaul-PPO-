using System;
using System.IO;
using System.Linq;
using System.IO.Compression;
using System.Collections.Generic;
using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;

namespace PPO {
internal sealed class Release {
    public string version, game, depot;
    public int build;
    public string[] original, target, legacyOriginal, legacyRenderers, worldV1;
    public Dictionary<string,string> data;
    public string[][] previous, older;
    public static Stream Asset(string key) {
        return Assembly.GetExecutingAssembly().GetManifestResourceStream(key) ?? throw new InvalidDataException("Missing resource " + key);
    }
    public static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
    public static readonly Release Current=Load();
    static Release Load() {
        using(var reader=new StreamReader(Asset("release.json")))return Json.Deserialize<Release>(reader.ReadToEnd());
    }
}

internal sealed class Engine {
    static readonly Release R=Release.Current;
    public readonly string Root;
    readonly string resources,stage,marker;
    readonly string[] live,backup;
    readonly Action<string> tell;
    static readonly string[] names={"app.asar","simulation-worker.bundle.js","Geoplanetical.exe","app.bundle.js"};
    string New(int n)=>Path.Combine(stage,"new"+n);
    string Hold(int n)=>Path.Combine(stage,"old"+n);
    public Engine(string root,Action<string> status) {
        Root=Path.GetFullPath(root);
        resources=Path.Combine(Root,"resources");
        var scripts=Path.Combine(resources,"app.asar.unpacked","renderer");
        live=new[]{Path.Combine(resources,names[0]),Path.Combine(scripts,names[1]),Path.Combine(Root,names[2]),Path.Combine(scripts,names[3])};
        backup=live.Take(3).Select(p=>p+".party-mod-original").ToArray();
        stage=Path.Combine(resources,".ppo-setup");
        marker=Path.Combine(stage,"pending");
        tell=status;
    }
    public static string Hex(byte[] bytes)=>BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant();
    public static string Hash(string file) {
        if(!File.Exists(file))return null;
        using(var s=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read,1048576,FileOptions.SequentialScan))
        using(var h=new SHA256Cng())return Hex(h.ComputeHash(s));
    }
    public static void Guard(string path) {
        for(var f=Path.GetFullPath(path);f!=null;f=Path.GetDirectoryName(f)){
            try {
                if((File.GetAttributes(f)&FileAttributes.ReparsePoint)!=0)
                    throw new IOException("Choose the real folder. A file or folder link was found at "+f);
            }catch(FileNotFoundException){}catch(DirectoryNotFoundException){}
        }
    }
    public static void Space(string path,long bytes) {
        if(new DriveInfo(Path.GetPathRoot(path)).AvailableFreeSpace<bytes)
            throw new IOException("Free at least "+Math.Ceiling(bytes/1073741824d)+" GB on the destination drive and try again.");
    }
    void Closed() {
        foreach(var p in Process.GetProcessesByName("Geoplanetical"))using(p){
            string name;
            try {name=p.MainModule.FileName;}catch(InvalidOperationException){continue;}
            if(String.Equals(name,live[2],StringComparison.OrdinalIgnoreCase))
                throw new IOException("Close Geoplanetical first, then try again.");
        }
        if(Directory.Exists(Path.Combine(resources,".party-mod-transaction"))||
           Directory.GetDirectories(resources,".party-mod-lock-*").Any())
            throw new IOException("An older CMD install is unfinished. Complete its recovery first.");
    }
    void CheckPaths() {
        if(!Directory.Exists(resources))throw new IOException("Select the Geoplanetical folder in your Steam library.");
        foreach(var f in live.Concat(backup).Concat(new[]{stage})) Guard(f);
        if(Directory.Exists(stage)){
            var known=new HashSet<string>(new[]{"pending","prepared","done","owner","new0","new1","new2","new3","old0","old1","old2","old3","old4","old5","old6"});
            foreach(var f in Directory.GetFileSystemEntries(stage)){
                Guard(f);
                if(!known.Contains(Path.GetFileName(f))||Directory.Exists(f))throw new IOException("Unrecognized setup files. Preserve "+stage);
            }
            var id=Path.Combine(stage,"owner");
            if(!File.Exists(id)||File.ReadAllText(id)!="PPO setup 1")throw new IOException("Unrecognized setup folder. Preserve "+stage);
        }
    }
    void CheckData() {
        foreach(var item in R.data){
            var file=Path.Combine(resources,item.Key);Guard(file);
            if(Hash(file)!=item.Value)throw new IOException("Game data differs from "+R.game+". Check Steam updates and the latest PPO release.");
        }
    }
    bool OlderOriginals(string[] b) {
        var possible=R.older.Where(x=>(b[1]==null||b[1]==x[1])&&(b[2]==null||b[2]==x[2])).ToArray();
        if(possible.Length==0||b[0]==null)return possible.Length!=0;
        using(var input=File.OpenRead(backup[0]))
        using(var reader=new BinaryReader(input))
        using(var sha=new SHA256Cng()){
            if(input.Length<16||reader.ReadUInt32()!=4)return false;
            long offset=8L+reader.ReadUInt32();
            reader.ReadUInt32();
            int length=reader.ReadInt32();
            if(length<1||length>33554432||offset!=16L+((length+3)&~3)||offset>=input.Length)return false;
            string header=Hex(sha.ComputeHash(reader.ReadBytes(length)));
            input.Position=offset;
            return possible.Any(x=>x[0]==header&&x[3]==Hex(sha.ComputeHash(input)));
        }
    }
    public string Inspect(out string[] values) {
        values=null;
        CheckPaths();
        if(Directory.Exists(stage))return "Recover";
        tell("Checking Geoplanetical and its backups…");
        CheckData();
        values=live.Concat(backup).Select(Hash).ToArray();
        var v=values.Take(4).ToArray();
        var b=values.Skip(4).ToArray();
        bool original=v.Take(3).SequenceEqual(R.original), backups=b.SequenceEqual(R.original);
        bool allKnown=b.Select((h,i)=>h==null||h==R.original[i]).All(x=>x)||
                      b.Select((h,i)=>h==null||h==R.legacyOriginal[i]).All(x=>x);
        if(!allKnown&&!OlderOriginals(b))throw new IOException("Unrecognized original backups. Keep them and check the game folder before installing.");
        if(original && (v[3]==null||v[3]==R.target[3]||R.legacyRenderers.Contains(v[3])))
            return v[3]!=null||b.Any(x=>x!=null)?"Update":"Install";
        if(backups&&v.SequenceEqual(R.target))return "Play";
        if(backups&&R.previous.Any(old=>v.SequenceEqual(old)))return "Update";
        if(backups&&v.Select((h,i)=>h==null||h==R.target[i]||(i<3&&h==R.original[i])).All(x=>x))return "Repair";
        throw new IOException("Unsupported game build or mixed files. No changes made. Check for a PPO update. Keep your backups before verifying the game in Steam.");
    }
    void Build(string[] originals) {
        Space(Root,4600000000L);
        var buffer=new byte[4194304];
        using(var zip=new GZipStream(Release.Asset("changes.gz"),CompressionMode.Decompress))
        using(var plan=new BinaryReader(new BufferedStream(zip,131072))){
            for(int i=0;i<4;i++){
                tell("Preparing "+(i+1)+" of 4 · "+names[i]);
                using(var src=File.OpenRead(originals[i==3?0:i]))
                using(var dst=new FileStream(New(i),FileMode.CreateNew,FileAccess.Write,FileShare.None,1048576)){
                    for(int n;(n=plan.ReadInt32())!=0;){
                        Stream input;
                        if(n>0){src.Position=plan.ReadInt64();input=src;}
                        else{n=checked(-n);input=plan.BaseStream;}
                        while(n>0){
                            int read=input.Read(buffer,0,Math.Min(buffer.Length,n));
                            if(read<=0)throw new EndOfStreamException("Incomplete PPO package or game files.");
                            dst.Write(buffer,0,read);n-=read;
                        }
                    }
                    dst.Flush(true);
                }
                if(Hash(New(i))!=R.target[i])throw new IOException("Verification failed for "+names[i]+". Download PPO again.");
            }
        }
    }
    sealed class Journal {
        public string[] before;
        public bool restore;
        public Guid id;
    }
    static void Write(string file,string value) {
        var bytes=Encoding.UTF8.GetBytes(value);
        using(var s=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
            s.Write(bytes,0,bytes.Length);s.Flush(true);
        }
    }
    string Shelf(Journal j)=>Path.Combine(resources,".party-mod-previous-renderer-"+j.id.ToString("N"));
    List<Tuple<string,string,string>> Plan(Journal j) {
        var result=new List<Tuple<string,string,string>>();
        Action<string,string,string> move=(a,b,h)=>result.Add(Tuple.Create(a,b,h));
        bool steam=j.before.Take(3).SequenceEqual(R.original);
        if(steam){
            for(int i=3;i<7;i++)if(j.before[i]!=null){
                var file=i==3?live[3]:backup[i-4];
                move(file,Path.Combine(Shelf(j),Path.GetFileName(file)),j.before[i]);
            }
            if(!j.restore)for(int i=0;i<3;i++)move(live[i],backup[i],R.original[i]);
        }else{
            for(int i=0;i<4;i++)if(j.before[i]!=null)move(live[i],Hold(i),j.before[i]);
            if(j.restore)for(int i=0;i<3;i++)move(backup[i],live[i],R.original[i]);
        }
        if(!j.restore)for(int i=0;i<4;i++)move(New(i),live[i],R.target[i]);
        return result;
    }
    void Recover() {
        CheckPaths();
        if(File.Exists(marker)){
            tell("Restoring the previous installation…");
            var j=Release.Json.Deserialize<Journal>(File.ReadAllText(marker));
            Guard(Shelf(j));
            foreach(var op in Enumerable.Reverse(Plan(j))){
                if(File.Exists(op.Item1))continue;
                Guard(op.Item2);
                if(!File.Exists(op.Item2)||Hash(op.Item2)!=op.Item3)throw new IOException("Recovery paused. Keep the game folder and "+stage+" intact.");
                File.Move(op.Item2,op.Item1);
            }
            if(!j.before.SequenceEqual(live.Concat(backup).Select(Hash)))throw new IOException("Recovery needs the original files. Preserve "+stage);
            File.Move(marker,Path.Combine(stage,"done"));
            if(Directory.Exists(Shelf(j))&&!Directory.EnumerateFileSystemEntries(Shelf(j)).Any())Directory.Delete(Shelf(j));
        }
        foreach(var f in Directory.GetFiles(stage))if(Path.GetFileName(f)!="owner")File.Delete(f);
        File.Delete(Path.Combine(stage,"owner"));Directory.Delete(stage);
    }
    public string Execute(string command) {
        var state=Inspect(out var before);
        if(command=="status")return state;
        Closed();
        if(state=="Recover"){
            Recover();
            return "Recovered";
        }
        bool restore=command=="restore";
        if(!restore&&command!="install"&&command!="repair")throw new IOException("Choose Install, Repair or Restore.");
        if((restore&&state=="Install")||(!restore&&command=="install"&&state=="Play"))return state;
        bool steam=before.Take(3).SequenceEqual(R.original);
        var j=new Journal{before=before,id=Guid.NewGuid(),restore=restore};
        Directory.CreateDirectory(stage);
        Write(Path.Combine(stage,"owner"),"PPO setup 1");
        try{
            if(!restore)Build(steam?live:backup);
            tell("Confirming the game has not changed…");
            CheckPaths();CheckData();
            if(!before.SequenceEqual(live.Concat(backup).Select(Hash)))throw new IOException("Steam changed a file. Let the update finish and try again.");
            Closed();
            var plan=Plan(j);
            foreach(var op in plan)using(File.Open(op.Item1,FileMode.Open,FileAccess.Read,FileShare.None)){}
            if(steam&&before.Skip(3).Any(x=>x!=null))Directory.CreateDirectory(Shelf(j));
            Write(Path.Combine(stage,"prepared"),Release.Json.Serialize(j));
            File.Move(Path.Combine(stage,"prepared"),marker);
            tell(restore?"Restoring original files…":"Activating PPO…");
            foreach(var op in plan)File.Move(op.Item1,op.Item2);
            var expected=restore?R.original.Concat(new string[4]):R.target.Concat(R.original);
            if(!expected.SequenceEqual(live.Concat(backup).Select(Hash)))throw new IOException("Final verification failed. Rolling back.");
            File.Move(marker,Path.Combine(stage,"done"));
        }finally{Recover();}
        return restore?"Restored":"Play";
    }
    public void Play() {
        if(Inspect(out _)!="Play")throw new IOException("Install or repair PPO first.");
        Closed();
        string steam=Program.Discover();
        if(steam!=null&&String.Equals(Path.GetFullPath(steam),Root,StringComparison.OrdinalIgnoreCase))
            Process.Start(new ProcessStartInfo("steam://rungameid/940230"){UseShellExecute=true});
        else Process.Start(new ProcessStartInfo(live[2]){WorkingDirectory=Root,UseShellExecute=false});
    }
}
}
