using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace PPO {
internal sealed partial class Engine {
    // Read only known fields. No paths, commands or media lists come from state.json.
    sealed class ExternalState {
        public string version,origHeaderSha,newHeaderSha,simOrigSha,simNewSha;
        public bool simUnpacked,uninstalled;
        public long asarSize,exeHashPos;
    }
    ExternalState external;
    string ExternalFile(string name)=>Path.Combine(Root,"GeoMods_backup",name);
    string Raw(int i)=>Path.Combine(stage,"stock"+i);
    static Geo.Profile Equivalent(string version){
        var keys=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach(var part in (version??"").Split('+')){
            var m=Regex.Match(part.Trim(),@"(?i)^(Geo[a-zA-Z]+)\s+\d+(?:\.\d+){1,3}$");
            if(!m.Success||!keys.Add(m.Groups[1].Value))return null;
        }
        var complete=Geo.Data.modules.Keys.Where(x=>x!="geomods-complete"&&x!="geomusic"&&x!="geosaga"&&x!="geoera").ToArray();
        if(complete.All(keys.Contains)){keys.ExceptWith(complete);keys.Add("geomods-complete");}
        return Geo.Data.profiles.SingleOrDefault(x=>keys.SetEquals(x.names));
    }
    string InspectExternal(bool stock,string[] v,string[] backups){
        var state=ExternalFile("state.json");
        Guard(state);
        if(!File.Exists(state))return null;
        if(new FileInfo(state).Length>65536)return "ExternalHelp";
        try{external=Release.Json.Deserialize<ExternalState>(File.ReadAllText(state));}
        catch(ArgumentException){return "ExternalHelp";}
        catch(InvalidOperationException){return "ExternalHelp";}
        if(external==null)return "ExternalHelp";
        if(external.uninstalled)return stock?null:"ExternalHelp";
        // A stale record alone is insufficient evidence for a migration.
        if(stock&&!external.simUnpacked)return "ExternalHelp";
        if(v[3]!=null||backups.Any(x=>x!=null))return "ExternalHelp";
        var profile=Equivalent(external.version);
        if(profile==null)return "ExternalHelp";
        if(!stock){
            var header=ExternalFile("header.bin");
            var worker=ExternalFile(names[1]);
            Guard(header);Guard(worker);
            if(!external.simUnpacked||external.simOrigSha!=R.original[1]||
               external.simNewSha!=v[1]||v.Take(3).Any(x=>x==null)||
               external.exeHashPos!=Geo.Data.exeOffset||external.asarSize<16||
               external.asarSize>=new FileInfo(live[0]).Length||
               !File.Exists(header)||!File.Exists(worker)||Hash(worker)!=R.original[1]||
               new FileInfo(header).Length>33554432||Hash(header)!=external.origHeaderSha)
                return "ExternalHelp";
            using(var stream=File.OpenRead(live[0]))
            using(var reader=new BinaryReader(stream))
            using(var sha=new SHA256Cng()){
                stream.Position=12;
                int length=reader.ReadInt32();
                if(length<1||length!=new FileInfo(header).Length||
                   Hex(sha.ComputeHash(reader.ReadBytes(length)))!=external.newHeaderSha)return "ExternalHelp";
            }
            using(var exe=File.OpenRead(live[2])){
                var bytes=new byte[64];exe.Position=external.exeHashPos;
                if(exe.Read(bytes,0,64)!=64||Encoding.ASCII.GetString(bytes)!=external.newHeaderSha)return "ExternalHelp";
            }
        }
        foreach(var pair in Geo.Media(profile)){
            var path=Path.Combine(resources,pair.Key);Guard(path);
            if(!File.Exists(path)&&!Directory.Exists(path))missingMedia.Add(pair.Key);
            else if(Hash(path)!=pair.Value)return "ExternalHelp";
        }
        Active=profile;
        return "External";
    }
    // Build in scratch and insist on complete original depot hashes before any live move.
    string[] Reconstruct(){
        tell("Verifying the original Steam files…");
        File.Copy(live[0],Raw(0));
        using(var stream=File.OpenWrite(Raw(0))){
            var header=File.ReadAllBytes(ExternalFile("header.bin"));
            stream.SetLength(external.asarSize);
            stream.Position=16;stream.Write(header,0,header.Length);stream.Flush(true);
        }
        File.Copy(ExternalFile(names[1]),Raw(1));
        File.Copy(live[2],Raw(2));
        using(var stream=File.OpenWrite(Raw(2))){
            stream.Position=Geo.Data.exeOffset;
            var bytes=Encoding.ASCII.GetBytes(external.origHeaderSha);
            stream.Write(bytes,0,bytes.Length);stream.Flush(true);
        }
        var files=Enumerable.Range(0,3).Select(Raw).ToArray();
        if(!files.Select(Hash).SequenceEqual(R.original))
            throw new IOException("The external backup cannot restore this Steam build. Nothing was replaced. Keep your backups and use the original GeoMods restore option.");
        return files;
    }
    static void CopyChecked(string file,string dst){
        Guard(file);Guard(dst);
        Directory.CreateDirectory(Path.GetDirectoryName(dst));
        File.Copy(file,dst);
        if(Hash(file)!=Hash(dst))throw new IOException("Backup verification failed. Check free space and close other programs.");
    }
    void SaveProfile(string profile,Journal j){
        tell("Backing up campaigns, settings and GeoMods records…");
        Guard(profile);Guard(Shelf(j));
        if(Directory.Exists(Shelf(j)))throw new IOException("Backup folder already exists.");
        var root=Path.Combine(Shelf(j),"profile");
        if(Directory.Exists(profile)){
            foreach(var file in Directory.GetFiles(profile))
                CopyChecked(file,Path.Combine(root,Path.GetFileName(file)));
            foreach(var name in new[]{"saves","autosaves-local","ppo-geomods","mods","Local Storage","Session Storage","IndexedDB","settings","profiles"}){
                var dir=Path.Combine(profile,name);Guard(dir);
                if(Directory.Exists(dir))CopyTree(dir,Path.Combine(root,name));
            }
        }
        foreach(var name in new[]{"header.bin",names[1]}){
            var src=ExternalFile(name);
            if(File.Exists(src))CopyChecked(src,Path.Combine(Shelf(j),"GeoMods_backup",name));
        }
    }
    static void CopyTree(string dir,string dest){
        Guard(dir);
        foreach(var file in Directory.GetFiles(dir))CopyChecked(file,Path.Combine(dest,Path.GetFileName(file)));
        foreach(var child in Directory.GetDirectories(dir))CopyTree(child,Path.Combine(dest,Path.GetFileName(child)));
    }
}
}
