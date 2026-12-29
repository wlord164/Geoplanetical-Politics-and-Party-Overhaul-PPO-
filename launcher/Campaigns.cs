using System;
using System.IO;
using System.Drawing;
using System.Linq;
using System.Text;
using System.Windows.Forms;
using System.Collections.Generic;

namespace PPO {
internal sealed partial class Window {
    sealed class Slot {
        public string label;
        public Geo.Profile setup;
        public bool known;
        public DateTime modified;
    }
    static IEnumerable<Slot> Slots(string profile)=>ReadSlots(profile,Geo.Data.profiles);
    static IEnumerable<Slot> ReadSlots(string profile,IEnumerable<Geo.Profile> profiles){
        Engine.Guard(profile);
        var combined=Path.Combine(profile,"ppo-geomods");
        Engine.Guard(combined);
        var folders=Directory.Exists(combined)?Directory.GetDirectories(combined):new string[0];
        foreach(string dir in new[]{profile}.Concat(folders)){
            Engine.Guard(dir);
            var setup=dir==profile?null:profiles.SingleOrDefault(x=>x.reader==Path.GetFileName(dir));
            foreach(var kind in new[]{"saves","autosaves-local"}){
                string path=Path.Combine(dir,kind);Engine.Guard(path);
                if(!Directory.Exists(path))continue;
                foreach(string file in Directory.GetFiles(path,"*.gsav")){
                    Engine.Guard(file);
                    var b=new byte[8];
                    bool known=false;
                    try{
                        using(var s=File.OpenRead(file))
                            known=s.Read(b,0,b.Length)==8&&s.Length>8&&
                                (dir==profile?Encoding.ASCII.GetString(b)=="GEOSAV\0\0":
                                 setup!=null&&Encoding.ASCII.GetString(b)=="PG"+setup.reader.Substring(0,6));
                    }catch(IOException){}catch(UnauthorizedAccessException){}
                    yield return new Slot{label=Path.GetFileNameWithoutExtension(file)+(kind=="saves"?"":" (auto)"),
                        modified=File.GetLastWriteTime(file),known=known,setup=setup};
                }
            }
        }
    }
    void Campaigns(){
        if(busy)return;
        try{
            var slots=ReadSlots(profileRoot(),Geo.Data.profiles.Concat(Geo.Records(game)).ToArray()).OrderByDescending(x=>x.modified).ToArray();
            using(var sheet=Sheet("PPO  ·  Campaigns",500)){
                var list=new ListView{Bounds=new Rectangle(24,55,604,280),View=View.Details,MultiSelect=false,FullRowSelect=true,HideSelection=false,Name="slots"};
                ListStyle(list);
                list.Columns.Add("Save slot",186);list.Columns.Add("Setup",236);list.Columns.Add("Modified",157);
                foreach(var x in slots)list.Items.Add(new ListViewItem(new[]{x.label,!x.known?"Check original setup":x.setup==null?"Standard save folder":Title(x.setup),x.modified.ToString("yy-MM-dd HH:mm")}));
                var note=Caption(350,80,slots.Length==0?"No local campaigns found. Create a new campaign in your preferred setup.":"Select a slot to review its setup.");
                var go=ActionButton("Switch and play",367,440,260,true);
                var close=ActionButton("Back",24,440,111);
                close.DialogResult=DialogResult.Cancel;go.DialogResult=DialogResult.OK;go.Enabled=false;
                sheet.Controls.AddRange(new Control[]{Caption(15,36,"Local campaigns",21,true),list,note,go,close});
                sheet.CancelButton=close;
                Slot chosen=null;
                list.SelectedIndexChanged+=(o,e)=>{
                    chosen=list.SelectedIndices.Count==0?null:slots[list.SelectedIndices[0]];
                    go.Enabled=chosen!=null&&chosen.known&&(chosen.setup==null||chosen.setup.target!=null)&&state!="ExternalHelp"&&state!="External"&&hook!=true;
                    go.Text=!go.Enabled?"Unavailable":state=="Play"&&chosen.setup?.reader==activeGeo?.reader?"Play":"Switch and play";
                    go.Invalidate();
                    note.Text=chosen?.setup!=null&&!go.Enabled?Title(chosen.setup)+" · "+"Original versions required"+". Keep this save with its original setup.":!go.Enabled?"Keep this slot with its original reader. Resolve any installation warning before switching.":
                        (chosen.setup==null?"Standard saves may also come from other mods. Use standalone PPO only for compatible campaigns.":Title(chosen.setup)+" · Local only, outside Steam Cloud.")+
                        "\nChoose Load Game and select this slot after launch. The game checks the full save.";
                };
                sheet.Shown+=(o,e)=>list.Columns[2].Width=Math.Max(145,list.ClientSize.Width-list.Columns[0].Width-list.Columns[1].Width);
                if(slots.Length!=0)list.Items[0].Selected=true;
                if(sheet.ShowDialog(this)!=DialogResult.OK||chosen==null||!go.Enabled)return;
                if(state=="Play"&&chosen.setup?.reader==activeGeo?.reader)Run();else Setup(chosen.setup,true);
            }
        }catch(Exception ex){Error(ex);}
    }
}
}
