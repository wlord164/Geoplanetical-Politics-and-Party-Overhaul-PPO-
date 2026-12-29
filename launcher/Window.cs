using System;
using System.IO;
using System.Linq;
using System.Drawing;

using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;

namespace PPO {
internal sealed partial class Window:Form {
    readonly Bitmap cover;
    readonly Release r=Release.Current;
    readonly Label heading=new Label(), detail=new Label(), path=new Label(), online=new Label();
    readonly Button main=new Tile(), browse=new Tile(), tools=new Tile(), update=new Tile();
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
        Put(b,x,y,w,h,text,primary?18:14,ink,true);
        ((Tile)b).primary=primary;
    }
    public Window(string selected){
        DarkTitle(this);menu.Renderer=new MenuTheme();menu.ShowImageMargin=false;menu.BackColor=card;
        Text="PPO  ·  Politics and Party Overhaul";
        Icon=Icon.ExtractAssociatedIcon(typeof(Window).Assembly.Location);
        using(var stream=Release.Asset("ppo.png"))
        using(var art=Image.FromStream(stream))
            cover=new Bitmap(art,76,76);
        DoubleBuffered=true;AutoScaleMode=AutoScaleMode.None;
        ClientSize=new Size(616,575);BackColor=paper;FormBorderStyle=FormBorderStyle.FixedSingle;
        MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;
        var display=Screen.AllScreens.FirstOrDefault(x=>x.DeviceName==Environment.GetEnvironmentVariable("PPO_DISPLAY"));
        if(display!=null){
            StartPosition=FormStartPosition.Manual;
            Location=new Point(display.Bounds.Left+(display.Bounds.Width-Width)/2,display.Bounds.Top+(display.Bounds.Height-Height)/2);
        }
        workshop=Application.StartupPath.IndexOf(@"\workshop\content\",StringComparison.OrdinalIgnoreCase)>=0;
        game=selected;
        Put(new Label(),125,17,455,38,"Politics and Party Overhaul",26,Color.White,true);
        Put(new Label(),126,56,455,25,"PPO  "+r.version+"   /   Geoplanetical  "+r.game+"   /   Build "+r.build,14,amber);
        Put(heading,32,115,554,36,"Finding your game…",24,ink,true);
        Put(detail,33,155,550,59,"",15,muted);
        Put(path,34,219,423,34,"",14,muted);
        ButtonAt(browse,458,219,123,35,"Choose folder");
        ButtonAt(stand,35,269,161,39,"Standalone PPO");
        ButtonAt(all,205,269,376,39,"GeoMods · Standalone only");
        custom.Visible=false;
        stand.Click+=(o,e)=>Setup(null);
        all.Click+=(o,e)=>GeoNotice();
        custom.Click+=(o,e)=>GeoNotice();
        ButtonAt(campaigns,35,318,261,37,"Campaigns");
        ButtonAt(report,306,318,275,37,"Copy diagnostic report");
        report.Click+=(o,e)=>Diagnostics();
        campaigns.Click+=(o,e)=>Campaigns();
        Put(pulse,35,369,546,4,"",12,green);
        pulse.Style=ProgressBarStyle.Marquee;pulse.MarqueeAnimationSpeed=25;
        ButtonAt(main,35,384,376,52,"Install",true);
        ButtonAt(tools,423,384,158,52,"Options   ▾");
        Put(online,34,466,341,48,"",13,muted);
        ButtonAt(update,388,473,193,38,"Check for updates");

        Put(new Label{Name="credits"},34,529,550,30,"PPO and launcher by Wlord     •     GeoMods by OmagaGod",14,amber,true);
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
        FormClosed+=(o,e)=>{tip.Dispose();menu.Dispose();cover.Dispose();};
    }
    protected override void OnPaintBackground(PaintEventArgs e){
        base.OnPaintBackground(e);var g=e.Graphics;
        using(var b=new SolidBrush(Color.Black))g.FillRectangle(b,0,0,Width,96);
        using(var accent=new Pen(amber,2))g.DrawLine(accent,0,96,Width,96);
        using(var pen=new Pen(line))g.DrawLine(pen,35,458,581,458);
        using(var divider=new Pen(line))g.DrawLine(divider,35,521,581,521);
        g.DrawImageUnscaled(cover,31,10);
    }
    void Lock(bool value){
        busy=value;
        report.Enabled=!value&&!workshop;
        stand.Enabled=all.Enabled=custom.Enabled=campaigns.Enabled=!value&&!workshop&&game!=null&&state!="Choose"&&state!="Recover";
        main.Enabled=tools.Enabled=browse.Enabled=!value;
        update.Enabled=!value&&!checking&&!workshop;pulse.Visible=value;
    }
    void Progress(string text){BeginInvoke((Action)(()=>detail.Text=text));}
    void ShowState(string value,string reason=null){
        state=value;Lock(false);
        path.Text=game??"No game folder selected";tip.SetToolTip(path,game??"");
        string title="",desc="",button=value;
        switch(state){
            case "External":title="Switch from GeoMods to PPO";desc="Detected "+Title(activeGeo)+". Review backups and turn off GeoMods auto-install before switching.";button="Review switch";break;
            case "ExternalHelp":title="Review your GeoMods installation";desc="The files do not match a supported installation. Keep your saves and backups. Open recovery steps or check Workshop requirements.";button="Recovery steps";break;
            case "Install":title="Ready to install";desc="Steam files verified. PPO keeps a copy of the original files for Restore. Allow 5 GB of free space.";break;
            case "Update":title="Update PPO";desc=activeGeo!=null?"Update the selected GeoMods profile and keep its local campaigns. Keep the matching Workshop files.":"Steam has refreshed the game or a previous version is installed. Your older files will be kept.";break;
            case "Repair":title="Repair PPO";desc="The original files are safe. Rebuild the missing or replaced PPO files.";break;
            case "Recover":title="Finish recovery";desc="Setup was interrupted. Recover the last installation before continuing.";break;
            case "Play":if(activeGeo!=null){title="PPO + GeoMods is ready";desc=Title(activeGeo)+"\nLocal saves only."+(activeGeo.command?" GeoCommand replaces Frontline.":"");break;}title="PPO is ready";desc="Standalone PPO is active for single-player. Multiplayer is unverified. Combined saves remain separate.";break;
            case "Copy":title="Copy PPO.exe out of Steam";desc="Put a copy in a writable folder such as Documents, then open that copy. Steam manages the subscription folder.";button="Show launcher";tools.Enabled=browse.Enabled=false;break;
            case "Restored":title="Original game restored";desc="Your saves and optional modules are untouched. Disable optional modules in Manage Mods if you want the original experience.";button="Install";break;
            default:title="Check your installation";desc=reason??"Select the Geoplanetical folder that contains Geoplanetical.exe.";button="Choose game folder";break;
        }
        if((state=="Install"||state=="Update")&&activeGeo==null&&Preferences.Last(game)!=null){
            desc="Standalone PPO only. Your previous GeoMods selection and saves will be kept. Combined campaigns must wait for a compatible release.";
        }
        if(hook==true&&state!="Recover"&&state!="Copy"&&state!="Choose"){
            title="Turn off GeoMods auto-install";desc=HookAdvice;button="Check again";
        }
        heading.ForeColor=state=="ExternalHelp"||state=="Choose"?red:ink;
        bool installed=state=="Play"||state=="Repair";
        ((Tile)stand).current=installed&&activeGeo==null;
        ((Tile)all).current=installed&&activeGeo==Full;
        ((Tile)custom).current=installed&&activeGeo!=null&&activeGeo!=Full;
        foreach(var tile in new[]{stand,all,custom})tile.Invalidate();
        heading.Text=title;detail.Text=desc;tip.SetToolTip(detail,desc);main.Text=button;
    }
    async void RefreshGame(){
        activeGeo=null;
        if(game==null){ShowState("Choose");return;}
        Lock(true);heading.Text="Checking your installation…";path.Text=game;
        try{var engine=new Engine(game,Progress);var value=await Task.Run(()=>{hook=checkHook();return engine.Execute("status");});activeGeo=engine.Active;ShowState(value);}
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
    async void Run(string action=null,bool launch=false,string consentKey=null){
        if(busy)return;
        if(state=="Choose"){Choose();return;}
        if(workshop){Process.Start("explorer.exe","/select,\""+Application.ExecutablePath+"\"");return;}
        if(state!="Recover"){
            if(hook==true){RefreshGame();return;}
            if(state=="ExternalHelp"){HelpExternal();return;}
            if(state=="External"&&consentKey==null){Setup(activeGeo);return;}
            if(action==null&&(state=="Update"||state=="Repair")&&activeGeo!=null){Setup(activeGeo);return;}
        }
        if(action=="restore"&&activeGeo!=null&&!Confirm("GeoMods will be removed too. Keep your original saves and the matching versions of PPO and GeoMods. Do not open combined campaigns in stock."))return;
        if(action=="restore"&&!Confirm("Restore the original game files? Saves and optional modules will stay where they are."))return;
        bool play=action==null&&state=="Play";
        Lock(true);heading.Text=play?"Starting Geoplanetical…":action=="restore"?"Restoring your game…":"Preparing PPO…";
        try{
            var result=await Task.Run(()=>{
                var engine=new Engine(game,Progress);
                if(play){if(checkHook()==true)throw new IOException(HookAdvice);start(engine.Play(locate));return "Play";}
                if(state!="Recover"&&checkHook()==true)throw new IOException(HookAdvice);
                var status=engine.Apply(action??(state=="Repair"?"repair":"install"),consentKey==null?null:profileRoot(),consentKey);
                activeGeo=engine.Active;
                if(launch&&status=="Play"){
                    if(checkHook()==true)throw new IOException(HookAdvice);
                    start(engine.Play(locate));
                }
                return status;
            });
            if(play||(launch&&result=="Play")){Lock(false);Close();}
            else if(result=="Recovered")RefreshGame();else ShowState(result);
        }catch(Exception e){Lock(false);Error(e);RefreshGame();}
    }
    void GeoNotice(){
        MessageBox.Show(this,"OmagaGod maintains GeoMods. Wlord maintains PPO and its launcher. Wlord fixes PPO-side conflicts only. Combined play requires a GeoMods release for Geoplanetical 1.3.2 and verification with PPO.\n\nUse standalone PPO for single-player. Keep combined saves with their original game, launcher and Workshop files. They cannot be opened in standalone PPO. See Campaigns for the setup each slot needs.","GeoMods compatibility",MessageBoxButtons.OK,MessageBoxIcon.Information);
    }
    void Options(){
        menu.Items.Clear();menu.Font=Face(14);
        if(custom.Enabled)menu.Items.Add("GeoMods Compatibility"+(activeGeo==null?"":" · On"),null,(o,e)=>custom.PerformClick());
        if(state=="Play"||state=="Repair"||state=="Update"){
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
