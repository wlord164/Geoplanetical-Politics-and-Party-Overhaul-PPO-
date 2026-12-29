using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using Microsoft.Win32;

namespace PPO {
internal static class Preferences {
    static string FileName(string root)=>Path.Combine(root,"resources",".ppo-selection");
    public static Geo.Profile Last(string root){
        try{
            var file=FileName(root);Engine.Guard(file);
            if(File.Exists(file)&&new FileInfo(file).Length<512)return Geo.Find(File.ReadAllText(file).Trim());
        }catch(IOException){}catch(UnauthorizedAccessException){}
        return null;
    }
    public static void Remember(string root,string key){
        // The installed hashes always take priority. Losing this hint cannot change a save reader.
        var file=FileName(root);var tmp=file+"."+Guid.NewGuid().ToString("N");
        try{
            Engine.Guard(file);Engine.Guard(tmp);
            using(var writer=new StreamWriter(new FileStream(tmp,FileMode.CreateNew,FileAccess.Write)))writer.Write(key);
            if(File.Exists(file))File.Replace(tmp,file,null);else File.Move(tmp,file);
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    internal static bool HasHook(string vdf){
        var block=Regex.Match(vdf,@"""940230""\s*\{([^{}]*)",RegexOptions.CultureInvariant);
        return block.Success&&Regex.IsMatch(block.Groups[1].Value,
            @"""LaunchOptions""\s+""[^\r\n]*?(Geo[a-z_]*Launcher\.bat|Geo[a-z_]*Launcher\.sh|[\\/]install\.ps1[^\r\n]*?\bauto\b)",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
    }
    internal static bool? SteamHook(){
        try{
            var user=Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam\ActiveProcess","ActiveUser",null);
            var steam=Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam","SteamPath",null) as string;
            if(!(user is int id)||id==0||String.IsNullOrEmpty(steam))return null;
            var file=Path.Combine(steam,"userdata",unchecked((uint)id).ToString(),"config","localconfig.vdf");
            if(!File.Exists(file)||new FileInfo(file).Length>33554432)return null;
            var text=File.ReadAllText(file);
            if(!text.Contains("\"940230\""))return null;
            return HasHook(text);
        }catch(IOException){return null;}catch(UnauthorizedAccessException){return null;}
    }
    internal static string Report(string state,Geo.Profile active,bool? hook,Dictionary<string,string> results){
        // Only embedded identifiers and fixed status strings. Never include exception text or paths.
        var r=Release.Current;
        var lines=new List<string>{"PPO "+r.version+" | Target "+r.game+" / "+r.build,
            "Setup: "+state+" | Profile: "+(active?.Key??"none"),
            "GeoMods launch option: "+(hook==null?"check in Steam":hook.Value?"detected":"not detected")};
        foreach(var x in results)lines.Add(Geo.Label(x.Key)+" | "+x.Value);
        lines.Add(hook==true?"Remove the GeoMods launch option in Steam.":
            state=="ExternalHelp"?"Use the original GeoMods restore option. Preserve saves and backups.":
            state=="External"?"Review Switch to PPO. Keep the original campaign reader.":
            state=="Choose"?"Confirm the game folder and Steam build. Check for a PPO update.":
            state=="Recover"?"Recover the interrupted setup before switching.":
            state=="Repair"?"Repair the installed profile.":
            state=="Update"?"Update standalone PPO. Keep combined saves for their matching release.":
            "Open GeoMods to verify a selection. Use standalone PPO while awaiting updates.");
        return String.Join(Environment.NewLine,lines);
    }
}
}
