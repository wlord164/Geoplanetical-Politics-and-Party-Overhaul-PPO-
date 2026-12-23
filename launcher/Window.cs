using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;

namespace PPO {
internal sealed class Window:Form {
    static readonly Color ink=Color.FromArgb(23,42,51),green=Color.FromArgb(12,100,92),
        muted=Color.FromArgb(80,100,104),paper=Color.FromArgb(246,247,244),amber=Color.FromArgb(246,190,91);
    readonly Release r=Release.Current;
    readonly Label heading=new Label(), detail=new Label(), path=new Label(), online=new Label();
    readonly Button main=new Button(), browse=new Button(), tools=new Button(), update=new Button();
    readonly ContextMenuStrip menu=new ContextMenuStrip();
    readonly ProgressBar pulse=new ProgressBar();
    readonly ToolTip tip=new ToolTip();
    bool busy, checking, workshop;
    string game, state, next;
    Geo.Profile activeGeo;
    // Keep process and profile selection at the desktop boundary. Engine checks
    // the game and backups again before handing off to Steam or the local game.
    internal Func<string> locate=Program.Discover;
    internal Action<ProcessStartInfo> start=info=>Process.Start(info);
    internal Func<string> profileRoot=()=>Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),"Geoplanetical");
    Channel.Listing offer;
    static Font Face(float size,bool bold=false)=>new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel);
    T Put<T>(T c,int x,int y,int w,int h,string text,float size,Color color,bool bold=false) where T:Control {
        c.Bounds=new Rectangle(x,y,w,h);c.Text=text;c.Font=Face(size,bold);c.ForeColor=color;
        if(c is Label l){l.TextAlign=ContentAlignment.MiddleLeft;l.AutoEllipsis=true;l.BackColor=Color.Transparent;}
        Controls.Add(c);return c;
    }
    void ButtonAt(Button b,int x,int y,int w,int h,string text,bool primary=false) {
        Put(b,x,y,w,h,text,primary?17:14,primary?Color.White:green,true);
        b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=primary?0:1;
        b.FlatAppearance.BorderColor=Color.FromArgb(201,212,208);b.BackColor=primary?green:Color.White;
        b.Cursor=Cursors.Hand;
    }
    public Window(string selected){
        Text="PPO  ·  Politics and Party Overhaul";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        DoubleBuffered=true;AutoScaleMode=AutoScaleMode.None;
        ClientSize=new Size(616,442);BackColor=paper;FormBorderStyle=FormBorderStyle.FixedSingle;
        MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;
        var display=Screen.AllScreens.FirstOrDefault(x=>x.DeviceName==Environment.GetEnvironmentVariable("PPO_DISPLAY"));
        if(display!=null){
            StartPosition=FormStartPosition.Manual;
            Location=new Point(display.Bounds.Left+(display.Bounds.Width-Width)/2,display.Bounds.Top+(display.Bounds.Height-Height)/2);
        }
        workshop=Application.StartupPath.IndexOf(@"\workshop\content\",StringComparison.OrdinalIgnoreCase)>=0;
        game=selected;
        Put(new Label(),125,17,455,38,"Politics and Party Overhaul",26,Color.White,true);
        Put(new Label(),126,56,455,25,"PPO  "+r.version+"     /     Geoplanetical  "+r.game+"     /     Windows",14,Color.FromArgb(192,218,215));
        Put(heading,32,115,554,36,"Finding your game…",24,ink,true);
        Put(detail,33,155,550,59,"",15,muted);
        Put(path,34,219,423,34,"",14,muted);
        ButtonAt(browse,458,219,123,35,"Choose folder");
        Put(pulse,35,267,546,4,"",12,green);
        pulse.Style=ProgressBarStyle.Marquee;pulse.MarqueeAnimationSpeed=25;
        ButtonAt(main,35,286,376,52,"Install",true);
        ButtonAt(tools,423,286,158,52,"Options   ▾");
        Put(online,34,369,340,49,"",13,muted);
        ButtonAt(update,388,375,193,38,"Check for updates");

        browse.Click+=(o,e)=>Choose();
        main.Click+=(o,e)=>Run();
        tools.Click+=(o,e)=>Options();
        update.Click+=(o,e)=>Check();
        FormClosing+=(o,e)=>{if(busy)e.Cancel=true;};
        Shown+=(o,e)=>{
            if(workshop){ShowState("Copy");return;}
            try{game=game??locate();}catch{game=null;}
            RefreshGame();Check();
        };
        FormClosed+=(o,e)=>{tip.Dispose();menu.Dispose();};
    }
    protected override void OnPaintBackground(PaintEventArgs e){
        base.OnPaintBackground(e);var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
        using(var b=new SolidBrush(ink))g.FillRectangle(b,0,0,Width,96);
        using(var pen=new Pen(Color.FromArgb(213,221,216)))g.DrawLine(pen,35,358,581,358);
        using(var gold=new SolidBrush(amber))using(var jade=new SolidBrush(Color.FromArgb(93,191,171)))
        for(int row=0;row<4;row++){
            int count=5+row*3,rad=13+row*8;
            for(int i=0;i<count;i++){
                var angle=Math.PI*i/(count-1);
                g.FillEllipse(i*5<count*2?gold:jade,(float)(68-rad*Math.Cos(angle))-3,(float)(66-rad*Math.Sin(angle))-3,6,6);
            }
        }
    }
    void Lock(bool value){
        busy=value;main.Enabled=tools.Enabled=browse.Enabled=!value;
        update.Enabled=!value&&!checking&&!workshop;pulse.Visible=value;
    }
    void Progress(string text){BeginInvoke((Action)(()=>detail.Text=text));}
    void ShowState(string value,string reason=null){
        state=value;Lock(false);
        path.Text=game??"No game folder selected";tip.SetToolTip(path,game??"");
        string title="",desc="",button=value;
        switch(state){
            case "Install":title="Ready to install";desc="Steam files verified. PPO keeps a copy of the original files for Restore. Allow 5 GB of free space.";break;
            case "Update":title="Update PPO";desc=activeGeo!=null?"Update the selected GeoMods profile and keep its local campaigns. Keep the matching Workshop files.":"Steam has refreshed the game or a previous version is installed. Your older files will be kept.";break;
            case "Repair":title="Repair PPO";desc="The original files are safe. Rebuild the missing or replaced PPO files.";break;
            case "Recover":title="Finish recovery";desc="Setup was interrupted. Recover the last installation before continuing.";break;
            case "Play":if(activeGeo!=null){title="PPO + GeoMods is ready";desc=activeGeo+"\nLocal saves only."+(activeGeo.command?" GeoCommand replaces Frontline.":"");break;}title="PPO is ready";desc="Standalone PPO is active. Open Options for GeoMods Compatibility and optional modules.";break;
            case "Copy":title="Copy PPO.exe out of Steam";desc="Put a copy in a writable folder such as Documents, then open that copy. Steam manages the subscription folder.";button="Show launcher";tools.Enabled=browse.Enabled=false;break;
            case "Restored":title="Original game restored";desc="Your saves and optional modules are untouched. Disable optional modules in Manage Mods if you want the original experience.";button="Install";break;
            default:title="Check your installation";desc=reason??"Select the Geoplanetical folder that contains Geoplanetical.exe.";button="Choose game folder";break;
        }
        heading.Text=title;detail.Text=desc;tip.SetToolTip(detail,desc);main.Text=button;
    }
    async void RefreshGame(){
        activeGeo=null;
        if(game==null){ShowState("Choose");return;}
        Lock(true);heading.Text="Checking your installation…";path.Text=game;
        try{var engine=new Engine(game,Progress);var value=await Task.Run(()=>engine.Execute("status"));activeGeo=engine.Active;ShowState(value);}
        catch(Exception e){ShowState("Choose",Program.Explain(e));}
    }
    void Choose(){
        if(busy)return;
        using(var d=new FolderBrowserDialog{Description="Select the Geoplanetical folder in steamapps\\common",ShowNewFolderButton=false,SelectedPath=game??""}){
            if(d.ShowDialog(this)==DialogResult.OK){game=d.SelectedPath;RefreshGame();}
        }
    }
    bool Confirm(string text)=>MessageBox.Show(this,text,"Politics and Party Overhaul",MessageBoxButtons.OKCancel,MessageBoxIcon.Information)==DialogResult.OK;
    void Error(Exception e)=>MessageBox.Show(this,Program.Explain(e),"PPO",MessageBoxButtons.OK,MessageBoxIcon.Warning);
    async void Run(string action=null){
        if(busy)return;
        if(state=="Choose"){Choose();return;}
        if(workshop){Process.Start("explorer.exe","/select,\""+Application.ExecutablePath+"\"");return;}
        if(action=="restore"&&activeGeo!=null&&!Confirm("GeoMods will be removed too. Keep your original saves and the matching versions of PPO and GeoMods. Do not open combined campaigns in stock."))return;
        if(action=="restore"&&!Confirm("Restore the original game files? Saves and optional modules will stay where they are."))return;
        bool play=action==null&&state=="Play";
        Lock(true);heading.Text=play?"Starting Geoplanetical…":action=="restore"?"Restoring your game…":"Preparing PPO…";
        try{
            var result=await Task.Run(()=>{
                var engine=new Engine(game,Progress);
                if(play){start(engine.Play(locate));return "Play";}
                var status=engine.Execute(action??(state=="Repair"?"repair":"install"));activeGeo=engine.Active;return status;
            });
            if(play){Lock(false);Close();}
            else if(result=="Recovered")RefreshGame();else ShowState(result);
        }catch(Exception e){Lock(false);Error(e);RefreshGame();}
    }
    void Options(){
        menu.Items.Clear();menu.Font=Face(14);
        if(state=="Play"||state=="Repair"||state=="Update"){
            if(state!="Update"||activeGeo!=null)menu.Items.Add("GeoMods Compatibility"+(activeGeo==null?"":" · On"),null,(o,e)=>Compatibility());
            menu.Items.Add("Repair PPO",null,(o,e)=>Run("repair"));
            menu.Items.Add("Restore original game",null,(o,e)=>Run("restore"));
            menu.Items.Add(new ToolStripSeparator());
        }
        if(state=="Play"){
            menu.Items.Add("Optional · World Politics",null,(o,e)=>Module(false));
            menu.Items.Add("Optional · Scenario Rules",null,(o,e)=>Module(true));
            menu.Items.Add(new ToolStripSeparator());
        }
        if(Directory.Exists(game))menu.Items.Add("Open game folder",null,(o,e)=>Process.Start("explorer.exe","\""+game+"\""));
        menu.Items.Add("Guide and release notes",null,(o,e)=>Process.Start(Channel.Home));
        menu.Show(tools,new Point(0,tools.Height));
    }
    async void Compatibility(){
        if(busy)return;
        Lock(true);bool applying=false;
        try{
            var found=await Task.Run(()=>Geo.Data.modules.ToDictionary(m=>m.Key,m=>Geo.Check(game,m.Key)));
            using(var dialog=new Form{Text="GeoMods Compatibility",StartPosition=FormStartPosition.CenterParent,
                ClientSize=new Size(590,666),Font=Face(14),BackColor=paper,FormBorderStyle=FormBorderStyle.FixedDialog,MinimizeBox=false,MaximizeBox=false}){
                var enable=new CheckBox{Text="Enable GeoMods compatibility",Checked=activeGeo!=null,Bounds=new Rectangle(20,12,540,35),Font=Face(16,true)};
                var choice=new ComboBox{Bounds=new Rectangle(20,55,550,32),DropDownStyle=ComboBoxStyle.DropDownList};
                var list=new ListBox{Bounds=new Rectangle(20,98,550,209),HorizontalScrollbar=true};
                var all=Geo.Data.profiles.Single(p=>p.names.Length==4);
                foreach(var entry in found.OrderByDescending(pair=>all.names.Contains(pair.Key))){
                    var m=Geo.Data.modules[entry.Key];
                    list.Items.Add(m.title.Split(':')[0]+"   "+m.version+"   ·   "+entry.Value+(all.names.Contains(entry.Key)?"   ·   All 14":""));
                }
                foreach(var x in Geo.Data.profiles.OrderByDescending(p=>p.names.Length==4))if(x.names.All(n=>found[n]=="Verified")||x==activeGeo)choice.Items.Add(x);
                choice.SelectedItem=activeGeo??(choice.Items.Contains(all)?all:null);
                var info=new Label{Bounds=new Rectangle(20,317,550,275),ForeColor=ink};
                var apply=new Button{Text="Apply",Bounds=new Rectangle(322,606,118,40),DialogResult=DialogResult.OK};
                var cancel=new Button{Text="Cancel",Bounds=new Rectangle(452,606,118,40),DialogResult=DialogResult.Cancel};
                Action refresh=()=>{
                    choice.Enabled=enable.Checked;
                    var selected=enable.Checked?choice.SelectedItem as Geo.Profile:null;
                    apply.Enabled=selected!=activeGeo&&(!enable.Checked||selected!=null);
                    info.Text=(enable.Checked&&selected==null?"All 14 needs the four marked Workshop items at the listed versions. Check missing or changed files, or choose a verified selection.":
                        selected==null?"Standalone PPO uses its original saves and Frontline. Combined campaigns stay in their own folders. All 14 requires the four marked Workshop items.":
                        selected.command?"GeoCommand replaces Frontline. Orders and automation require executive control. Start a separate campaign.":
                        "PPO keeps Frontline. Only the selected local components will load.")+
                        (selected!=null&&selected.names.Length==4?"\n\nChoose 2026 to keep GeoSaga. Starting in 1950 turns its story off and keeps modern PPO politics.":"")+
                        (selected!=null&&(selected.names.Contains("geomods-complete")||selected.names.Contains("geomods"))?"\n\nCheats, Politics and Country Creator disable achievements.":"")+
                        "\n\nGeoMods saves and autosaves are local to each selection, outside Steam Cloud. Keep the matching launcher and Workshop versions. Turn off GeoMods auto-install before applying.";
                };
                choice.SelectedIndexChanged+=(o,e)=>refresh();enable.CheckedChanged+=(o,e)=>refresh();
                dialog.Controls.AddRange(new Control[]{enable,choice,list,info,apply,cancel});dialog.CancelButton=cancel;refresh();
                if(dialog.ShowDialog(this)!=DialogResult.OK)return;
                var key=enable.Checked?((Geo.Profile)choice.SelectedItem).Key:"off";
                applying=true;Lock(false);Run("geo="+key);
            }
        }catch(Exception e){Error(e);}
        finally{if(!applying)Lock(false);}
    }
    void Module(bool rules){
        var name=rules?"Scenario Rules":"World Politics";
        if(!Confirm("Install "+name+" for your Windows profile?\n\n"+(rules?
          "Optional scenario commands and restrictions. Enabling this module disables Steam achievements for the campaign.":
          "Optional diplomacy page and event log. This updates an unmodified older copy and keeps its backup.")+
          "\n\nReview and approve it separately in Manage Mods. PPO works without this module."))return;
        try{
            Modules.Install(profileRoot(),rules);
            MessageBox.Show(this,"Open Manage Mods to review "+name+". No approvals were changed.","PPO");
        }catch(Exception e){Error(e);}
    }
    async void Check(){
        if(checking||workshop)return;
        checking=true;update.Enabled=false;
        try{
            if(offer==null){
                online.Text="Checking the official GitHub release…";
                var listing=await Task.Run(()=>Channel.Check());
                if(IsDisposed)return;
                if(Channel.Validate(listing,true)==null){online.Text="No newer launcher found.";return;}
                offer=listing;online.Text="PPO "+listing.tag_name+" is available.";
                update.Text="Get update";
            }else{
                Lock(true);online.Text="Verifying the new launcher…";
                next=await Task.Run(()=>Channel.Fetch(offer));
                Lock(false);
                if(Confirm("PPO "+offer.tag_name+" is ready beside this launcher. Open the new version now? Keep the older file for recovery.")){
                    Program.Next=next;Program.Folder=game;Close();
                }else{online.Text="Update saved beside PPO.exe.";update.Text="Open update";}
            }
        }catch(Exception e){
            if(IsDisposed)return;
            if(offer!=null){Lock(false);Error(e);}
            online.Text="Update check unavailable. Local setup still works.";
        }finally{checking=false;if(!IsDisposed)update.Enabled=!busy;}
    }
}
}
