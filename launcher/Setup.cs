using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Diagnostics;
using System.Collections.Generic;
namespace PPO {
internal sealed partial class Window {
    readonly Button stand=new Tile(),all=new Tile(),custom=new Tile(),campaigns=new Tile(),report=new Tile();
    internal Func<bool?> checkHook=Preferences.SteamHook;
    bool? hook;
    static Geo.Profile Full=>Geo.Data.profiles.Single(p=>p.names.Length==4);
    const string HookAdvice="Steam → Geoplanetical → Properties → General → Launch Options. Remove only the GeoMods launcher command. Leave other options intact.";
    static string Title(Geo.Profile p)=>p==null?"Standalone PPO":p.Key==Full.Key?"All 14 GeoMods":String.Join(" + ",p.names.Select(n=>Geo.Data.modules[n].title.Split(':')[0]));
    static Button ActionButton(string text,int x,int y,int width,bool primary=false){
        return new Tile{Text=text,Bounds=new Rectangle(x,y,width,40),Font=Face(14,true),primary=primary};
    }
    static Label Caption(int y,int h,string text,int size=14,bool bold=false)=>new Label{
        Text=text,Bounds=new Rectangle(24,y,604,h),ForeColor=bold?amber:muted,Font=Face(size,bold),AutoEllipsis=true};
    static Form Sheet(string title,int height){var form=new Form{Text=title,ClientSize=new Size(652,height),BackColor=paper,
        Font=Face(14),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,
        MaximizeBox=false,MinimizeBox=false,ShowInTaskbar=false,AutoScaleMode=AutoScaleMode.None};DarkTitle(form);return form;}
    static string[] Names(Geo.Profile p)=>p==null?new string[0]:p.names;
    static Dictionary<string,string> Scan(string root,IEnumerable<string> names)=>
        names.ToDictionary(n=>n,n=>root==null?"No game folder":Geo.Check(root,n));
    void HelpExternal(){
        MessageBox.Show(this,"1. Close the game. Back up campaigns and keep GeoMods_backup.\n\n2. "+HookAdvice+
            "\n\n3. Restore with the installer that applied GeoMods. For GeoMods Complete, use Uninstall GeoMods Complete.bat in its Workshop folder. Keep state.json and avoid stacking installers.\n\n4. Check again. If unsure, copy the diagnostic report for support.",
            "Restore an external installation",MessageBoxButtons.OK,MessageBoxIcon.Information);
        RefreshGame();
    }
    async void Diagnostics(){
        if(busy)return;
        Lock(true);
        try{
            var data=await Task.Run(()=>Scan(game,Geo.Data.modules.Keys));
            Clipboard.SetText(Preferences.Report(state,activeGeo,checkHook(),data));
            online.Text="Copied. No paths, account IDs or save names.";
        }catch(Exception ex){Error(ex);}finally{Lock(false);}
    }
    void PackageRows(Panel rows,Dictionary<string,string> found){
        while(rows.Controls.Count>0)rows.Controls[0].Dispose();
        int y=2;
        foreach(var pair in found){
            var name=pair.Key;
            var label=new Label{Text=Geo.Label(name),Bounds=new Rectangle(11,y,245,42),Font=Face(14,true),ForeColor=ink,TextAlign=ContentAlignment.MiddleLeft};
            var badge=new Label{Text=pair.Value,Bounds=new Rectangle(258,y,191,42),ForeColor=Geo.Ready(pair.Value)?green:red,TextAlign=ContentAlignment.MiddleLeft};
            var link=ActionButton(pair.Value=="Missing"?"Subscribe":"Workshop",454,y+3,139);
            link.Name=name;
            link.Click+=(o,e)=>{
                try{start(new ProcessStartInfo("https://steamcommunity.com/sharedfiles/filedetails/?id="+Geo.Data.modules[name].id){UseShellExecute=true});}
                catch(Exception ex){Error(ex);}
            };
            rows.Controls.AddRange(new Control[]{label,badge,link});y+=45;
        }
        if(found.Count==0)rows.Controls.Add(new Label{Text="No Workshop items required. PPO uses Frontline and the original save folder.",Bounds=new Rectangle(13,15,567,86),Font=Face(15),ForeColor=ink});
    }
}
}
