using System;
using System.Linq;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Text;

namespace PPO {
internal sealed partial class Window {
    void Setup(Geo.Profile initial,bool launch=false){
        if(busy)return;
        bool migrate=state=="External";
        var choices=new Geo.Profile[]{null}.Concat(Geo.Data.profiles).ToArray();
        using(var dialog=Sheet("PPO  ·  GeoMods Compatibility",620))
        using(var timer=new Timer{Interval=6000}){
            var pick=new ComboBox{Name="profiles",Bounds=new Rectangle(24,52,604,36),DropDownStyle=ComboBoxStyle.DropDownList,Font=Face(16),DropDownWidth=604};
            PickerStyle(pick);
            pick.Items.AddRange(choices.Select(Title).ToArray());
            var rows=new Panel{Name="packages",Bounds=new Rectangle(24,121,604,184),BackColor=card};
            var status=Caption(319,51,"");
            var info=Caption(373,111,"");
            var refresh=ActionButton("Check again",24,555,125);
            var cancel=ActionButton("Cancel",159,555,96);
            var apply=ActionButton(launch?"Switch and play":migrate?"Switch to PPO":state=="Repair"?"Repair selection":state=="Install"?"Install selection":"Apply selection",372,555,256,true);
            apply.Name="apply";apply.Enabled=false;cancel.DialogResult=DialogResult.Cancel;
            var consent=new CheckBox{Name="consent",Bounds=new Rectangle(24,488,604,56),ForeColor=ink,Visible=false,
                Text=migrate?"I turned off GeoMods auto-install. Back up my campaigns and settings and switch to PPO. External saves stay with their original reader.":"I trust this third-party code and have disabled GeoMods auto-install. I have backed up my saves."};
            dialog.Controls.AddRange(new Control[]{Caption(15,32,launch?"Choose the matching setup, then use Load Game":"Choose your setup",20,true),
                pick,Caption(91,27,"OmagaGod updates GeoMods. Wlord fixes PPO conflicts only.",14,true),rows,status,info,consent,refresh,cancel,apply});
            dialog.CancelButton=cancel;
            pick.SelectedIndex=Array.FindIndex(choices,x=>x?.Key==initial?.Key);
            string reviewed=null;
            var selected=choices[pick.SelectedIndex];
            bool ready=false,working=false,again=false;
            var snapshot="";
            Action enable=()=>{
                apply.Enabled=!working&&ready&&(!consent.Visible||consent.Checked)&&hook!=true&&state!="ExternalHelp";
                apply.Invalidate();
            };
            consent.CheckedChanged+=(o,e)=>enable();
            Action scan=null;
            scan=async ()=>{
                if(working){again=true;return;}
                working=true;again=false;refresh.Enabled=false;apply.Enabled=false;
                var target=selected;
                status.Text="Checking the required files…";
                try{
                    var folder=game;
                    var stamp=Stamp(folder,target);
                    string reason=null,reader=null;
                    var result=await Task.Run(()=>{
                        var found=Scan(folder,Names(target));
                        if(target!=null&&found.Values.All(Geo.Ready)){
                            try{reader=Geo.Preview(folder,target,activeGeo).reader;}
                            catch(IOException ex){reason=ex.Message;}
                            catch(Exception){reason="Unsupported package. Check the selected files and game build.";}
                        }
                        return found;
                    });
                    if(dialog.IsDisposed||!dialog.Visible)return;
                    hook=checkHook();
                    if(target!=selected)return;
                    snapshot=stamp;
                    PackageRows(rows,result);
                    if(reviewed!=reader)consent.Checked=false;
                    reviewed=reader;
                    if(launch&&initial!=null&&initial.reader!=reviewed)reason="This campaign needs its original Workshop files.";
                    if(migrate&&target!=null)reason="Restore the external setup first.";
                    ready=result.Values.All(Geo.Ready)&&reason==null;
                    status.ForeColor=!ready||hook==true||state=="ExternalHelp"?red:ink;
                    status.Text=hook==true?HookAdvice:state=="ExternalHelp"?"Review Recovery steps on the main screen before applying any changes.":
                        reason!=null?reason:
                        result.Values.Contains(Geo.Pending)?"Awaiting GeoMods update. Steam must install files for "+Release.Current.game+" (build "+Release.Current.build+"). PPO checks again automatically.":
                        !ready?"Check subscriptions and let Steam finish downloading. PPO checks again automatically.":
                        migrate?"Detected "+Title(activeGeo)+". Keep your original installer. Allow 11 GB plus your profile backup.":
                        target==null?"Ready to use standalone PPO.":"Build and patch checks passed. Gameplay is unverified. Allow 11 GB free.";
                    info.Text=(target==null?"Combined campaigns stay in their own folders. Standalone PPO does not need GeoMods.": "Separate local saves and autosaves outside Steam Cloud. Use the same setup to resume.\n"+
                        (target.command?"GeoCommand replaces Frontline. Orders require executive control.":"PPO keeps Frontline.")+
                        (target.Key==Full.Key?" Choose Play 2026 for GeoSaga. The 1950 start keeps modern political data.":"")+
                        (target.names.Any(n=>n=="geomods"||n=="geomods-complete")?"\nCheats, Politics and Country Creator disable achievements.":""))+
                        (migrate?"\nBackups stay in the game’s resources folder under .ppo-migration-…":"");
                    consent.Visible=migrate||target!=null;
                    consent.Enabled=ready;
                    if(hook==true)consent.Checked=false;
                }catch(Exception ex){ready=false;if(!dialog.IsDisposed)status.Text=Program.Explain(ex);}
                finally{
                    working=false;
                    if(!dialog.IsDisposed&&dialog.Visible){
                        refresh.Enabled=true;
                        if(again)scan();else enable();
                    }
                }
            };
            if(launch)pick.Enabled=false;
            pick.SelectedIndexChanged+=(o,e)=>{selected=choices[pick.SelectedIndex];ready=false;consent.Checked=false;scan();};
            refresh.Click+=(o,e)=>scan();
            timer.Tick+=(o,e)=>{
                if(!working&&(checkHook()!=hook||Stamp(game,selected)!=snapshot))scan();
            };
            dialog.Shown+=(o,e)=>{scan();timer.Start();};
            apply.Click+=(o,e)=>dialog.DialogResult=DialogResult.OK;
            var resultCode=dialog.ShowDialog(this);timer.Stop();
            if(resultCode!=DialogResult.OK)return;
            if(migrate&&!Confirm("Switch from "+Title(activeGeo)+" to "+Title(selected)+"?\n\nPPO will verify the original game, archive the previous files and back up your profile. Start a new campaign. Your external saves are not converted."))return;
            Run("geo="+(selected?.Key??"off"),launch,migrate?activeGeo.Key:null,reviewed);
        }
    }
    static string Stamp(string game,Geo.Profile p){
        var b=new StringBuilder();
        try{
            b.Append(File.GetLastWriteTimeUtc(Workshop.Index(game)).Ticks);
            foreach(var name in Names(p)){
                var dir=Geo.Source(game,name);
                foreach(var namePart in Geo.Data.modules[name].files.Keys.Concat(new[]{"mod.json"})){
                    var f=new FileInfo(Path.Combine(dir,namePart));
                    if(f.Exists)b.Append(f.Length).Append('/').Append(f.LastWriteTimeUtc.Ticks);
                    b.Append('|');
                }
                foreach(var sub in new[]{"","lang","music","media","media/img","media/video"}){
                    string path=Path.Combine(dir,sub);Engine.Guard(path);
                    b.Append(Directory.GetLastWriteTimeUtc(path).Ticks);
                }
            }
        }catch(IOException){return "busy";}catch(UnauthorizedAccessException){return "locked";}
        return b.ToString();
    }
}
}
