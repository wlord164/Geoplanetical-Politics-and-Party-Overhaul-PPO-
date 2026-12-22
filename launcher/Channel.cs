using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Diagnostics;
using System.Text.RegularExpressions;
using System.Windows.Forms;

namespace PPO {
internal static class Channel {
    public const string Repo="wlord164/Geoplanetical-Politics-and-Party-Overhaul-PPO-";
    public const string Home="https://github.com/"+Repo;
    const string Api="https://api.github.com/repos/"+Repo+"/releases/latest";
    internal sealed class Asset {
        public string name, browser_download_url, digest;
        public long size;
    }
    internal sealed class Listing {
        public string tag_name;
        public bool draft, prerelease;
        public Asset[] assets;
    }
    static void Read(string url, Stream dest,long limit,int timeout) {
        ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
        for(int k=0;k<4;k++){
            var request=(HttpWebRequest)WebRequest.Create(url);
            request.Timeout=request.ReadWriteTimeout=timeout;
            request.UserAgent="PPO/"+Release.Current.version;
            request.AllowAutoRedirect=false;
            using(var response=(HttpWebResponse)request.GetResponse()){
                if((int)response.StatusCode/100==3){
                    var next=new Uri(new Uri(url),response.Headers["Location"]);
                    if(next.Scheme!="https"||!next.IsDefaultPort||
                       !new[]{"github.com","objects.githubusercontent.com","release-assets.githubusercontent.com"}.Contains(next.Host))
                        throw new IOException("Unexpected download location.");
                    url=next.AbsoluteUri;continue;
                }
                if(response.StatusCode!=HttpStatusCode.OK||response.ContentLength>limit)
                    throw new IOException("Unexpected GitHub response.");
                using(var body=response.GetResponseStream()){
                    var buffer=new byte[65536];
                    int n;
                    while((n=body.Read(buffer,0,buffer.Length))>0){
                        if(dest.Length+n>limit)throw new IOException("Unexpected download size.");
                        dest.Write(buffer,0,n);
                    }
                }
                return;
            }
        }
        throw new IOException("Too many redirects.");
    }
    internal static Asset Validate(Listing info,bool requireNew) {
        if(info==null||info.draft||info.prerelease||info.tag_name==null||
            !Regex.IsMatch(info.tag_name,@"^v\d+\.\d+\.\d+\.\d+$"))return null;
        var v=new Version(info.tag_name.Substring(1));
        if(requireNew&&v<=new Version(Release.Current.version))return null;
        var file=info.assets.SingleOrDefault(x=>x.name=="PPO.exe");
        if(file==null||file.size<1||file.size>134217728||
            file.browser_download_url!=Home+"/releases/download/v"+v+"/PPO.exe"||
            !Regex.IsMatch(file.digest??"","^sha256:[a-f0-9]{64}$"))
            throw new IOException("The latest package is incomplete. Keep your current PPO and check again later.");
        return file;
    }
    internal static Listing Check() {
        using(var data=new MemoryStream()){
            Read(Api,data,1048576,6000);
            return Release.Json.Deserialize<Listing>(System.Text.Encoding.UTF8.GetString(data.ToArray()));
        }
    }
    internal static void Verify(string path, Asset file,string version) {
        if(new FileInfo(path).Length!=file.size||"sha256:"+Engine.Hash(path)!=file.digest||
           FileVersionInfo.GetVersionInfo(path).FileVersion!=version)
            throw new IOException("Download incomplete or different from GitHub. Your current version is unchanged.");
    }
    internal static string Fetch(Listing info) {
        var file=Validate(info,true)??throw new IOException("No new release.");
        string folder=Application.StartupPath,version=info.tag_name.Substring(1);
        Engine.Guard(folder);
        string target=Path.Combine(folder,"PPO-"+version+".exe"), tmp=target+"."+Guid.NewGuid().ToString("N")+".part";
        Engine.Guard(target);
        if(!File.Exists(target)){
            Engine.Space(folder,file.size);
            try{
                using(var stream=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    Read(file.browser_download_url,stream,file.size,30000);
                    stream.Flush(true);
                }
                Verify(tmp,file,version);
                File.Move(tmp,target);
            }finally{if(File.Exists(tmp))File.Delete(tmp);}
        }
        Verify(target,file,version);
        return target;
    }
}
}
