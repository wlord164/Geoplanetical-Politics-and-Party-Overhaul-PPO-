using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Security.Cryptography;
using System.Collections.Generic;

namespace PPO {
internal static class Modules {
    static string Normalize(string value)=>value.Replace("\r\n","\n");
    static string TextHash(string file) {
        using(var h=new SHA256Cng())return Engine.Hex(h.ComputeHash(Encoding.UTF8.GetBytes(Normalize(File.ReadAllText(file)))));
    }
    public static void Install(string root,bool rules){
        if(ProcessRunning())throw new IOException("Close Geoplanetical before installing optional modules.");
        string id=rules?"ppo-scenario-rules":"ppo-world-politics",mods=Path.Combine(root,"mods"),dest=Path.Combine(mods,id);
        Engine.Guard(dest);
        Directory.CreateDirectory(mods);
        foreach(string dir in Directory.EnumerateDirectories(mods)){
            if(dir==dest)continue;
            string f=Path.Combine(dir,"mod.json");
            if(!File.Exists(f))continue;
            Dictionary<string,object> entry;
            try{entry=Release.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(f));}
            catch(ArgumentException){continue;}
            if(entry!=null&&entry.TryGetValue("id",out var key)&&Convert.ToString(key)==id)
                throw new IOException("A different local folder already supplies "+id+". Check Manage Mods.");
        }
        string[] names=rules?new[]{"mod.json","main.js","rules.json"}:new[]{"mod.json","main.js"};
        var files=names.ToDictionary(k=>k,k=>{using(var reader=new StreamReader(Release.Asset(id+"/"+k)))return reader.ReadToEnd();});
        bool previous=Directory.Exists(dest);
        if(previous){
            foreach(var file in names)Engine.Guard(Path.Combine(dest,file));
            if(names.All(k=>File.Exists(Path.Combine(dest,k))&&(k=="rules.json"||
                Normalize(File.ReadAllText(Path.Combine(dest,k)))==Normalize(files[k]))))return;
            if(rules||Directory.GetFileSystemEntries(dest).Length!=2||
               !names.Select(k=>TextHash(Path.Combine(dest,k))).SequenceEqual(Release.Current.worldV1))
                throw new IOException("Existing module files differ. Preserve your changes and check Manage Mods.");
        }
        string suffix=Guid.NewGuid().ToString("N"),incoming=Path.Combine(root,".ppo-module-"+suffix),old=Path.Combine(root,id+"-backup-"+suffix);
        Directory.CreateDirectory(incoming);
        try{
            foreach(var k in names){
                string f=Path.Combine(incoming,k);
                using(var w=new StreamWriter(File.Open(f,FileMode.CreateNew,FileAccess.Write),new UTF8Encoding(false)))w.Write(files[k]);
                if(File.ReadAllText(f)!=files[k])throw new IOException("Module copy failed.");
            }
            if(previous)Directory.Move(dest,old);
            try{Directory.Move(incoming,dest);}
            catch{if(previous)Directory.Move(old,dest);throw;}
        }finally{
            if(Directory.Exists(incoming)){
                foreach(var k in names)File.Delete(Path.Combine(incoming,k));
                Directory.Delete(incoming);
            }
        }
    }
    static bool ProcessRunning()=>System.Diagnostics.Process.GetProcessesByName("Geoplanetical").Any();
}
}
