using System;
using System.IO;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Threading;
using Microsoft.Win32;
using System.Text.RegularExpressions;
using System.Reflection;
[assembly:AssemblyTitle("Politics and Party Overhaul")]
[assembly:AssemblyCompany("Wlord")]
[assembly:AssemblyDescription("PPO and launcher by Wlord. GeoMods by OmagaGod.")]
[assembly:AssemblyProduct("PPO")]
[assembly:AssemblyVersion("1.3.0.3")]
[assembly:AssemblyFileVersion("1.3.0.3")]

namespace PPO {
internal static class Program {
    internal static string Next,Folder;
    internal static string Discover() {
        foreach(var pair in new[]{new[]{@"HKEY_CURRENT_USER\Software\Valve\Steam","SteamPath"},new[]{@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Valve\Steam","InstallPath"}}){
            var root=Registry.GetValue(pair[0],pair[1],null) as string;
            if(string.IsNullOrEmpty(root))continue;
            var found=Locate(root);
            if(found!=null)return found;
        }
        return null;
    }
    internal static string Locate(string root) {
            var paths=new List<string>{root};
            string vdf=Path.Combine(root,"steamapps","libraryfolders.vdf");
            if(File.Exists(vdf))foreach(Match m in Regex.Matches(File.ReadAllText(vdf),"\"path\"\\s+\"([^\"]+)\""))
                paths.Add(m.Groups[1].Value.Replace(@"\\",@"\"));
            foreach(string p in paths){
                var apps=Path.Combine(p,"steamapps");
                var manifest=Path.Combine(apps,"appmanifest_940230.acf");
                if(!File.Exists(manifest))continue;
                var folder=Regex.Match(File.ReadAllText(manifest),"\"installdir\"\\s+\"([^\"/\\\\]+)\"").Groups[1].Value;
                if(folder==""||folder=="."||folder=="..")continue;
                var dir=Path.Combine(apps,"common",folder);
                if(Directory.Exists(Path.Combine(dir,"resources")))return dir;
            }
        return null;
    }
    internal static string Explain(Exception e) {
        if(e is UnauthorizedAccessException)return "Access denied. Choose a writable Steam library and close any open game tools.";
        if((e.HResult&65535)==32)return "A file is in use. Close Geoplanetical and wait for Steam to finish updating.";
        if((e.HResult&65535)==112)return "Insufficient disk space. Free at least 5 GB in the Steam library.";
        return e.Message;
    }
    [STAThread]static int Main(string[] args) {
        bool quiet=args.Length>0&&args[0].StartsWith("--",StringComparison.Ordinal);
        try{
            using(var mutex=new Mutex(true,@"Local\Geoplanetical.PPO.Setup",out var first)){
                if(!first)throw new IOException("Another PPO launcher is open. Finish there first.");
                if(quiet){
                    string op=args[0].Substring(2);
                    if(op=="locate"){Console.WriteLine(Discover());return 0;}
                    if(args.Length!=2||!Path.IsPathRooted(args[1]))return 2;
                    if(op!="install"&&op!="repair"&&op!="status"&&op!="restore"&&!op.StartsWith("geo=")&&op!="geo-list")return 2;
                    var engine=new Engine(args[1],Console.WriteLine);
                    Console.WriteLine(engine.Execute(op));return 0;
                }
                if(args.Length>1)return 2;
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new Window(args.Length==1?args[0]:null));
                if(Next!=null){
                    mutex.ReleaseMutex();
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Next,Folder==null?"":"\""+Folder+"\""){UseShellExecute=false});
                }
                return 0;
            }
        }catch(Exception e){
            if(quiet)Console.Error.WriteLine(Explain(e));else MessageBox.Show(Explain(e),"PPO");
            return 1;
        }
    }
}
}
