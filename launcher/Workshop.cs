using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using Microsoft.Win32;

namespace PPO {
// Read Steam's installed item index and depot file hashes. Do not run the
// Workshop installer or accept user-selected paths as substitutes.
internal sealed class Workshop {
    public static string Index(string game)=>Path.GetFullPath(Path.Combine(game,@"..\..\workshop\appworkshop_940230.acf"));
    internal readonly string manifest;
    internal readonly Dictionary<string,string> files=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
    static byte[] Read(string path){
        Engine.Guard(path);
        if(!File.Exists(path)||new FileInfo(path).Length>64000000)throw new IOException("Check Steam files");
        return File.ReadAllBytes(path);
    }
    static int Number(BinaryReader r){
        long x=0;
        for(int n=0;n<=28;n+=7){
            int b=r.ReadByte();x|=(long)(b&127)<<n;
            if(b<128)return checked((int)x);
        }
        throw new InvalidDataException();
    }
    static byte[] Bytes(BinaryReader r){
        int n=Number(r);
        if(n>r.BaseStream.Length-r.BaseStream.Position)throw new InvalidDataException();
        return r.ReadBytes(n);
    }
    static BinaryReader Parse(byte[] data)=>new BinaryReader(new MemoryStream(data));
    static bool More(BinaryReader r)=>r.BaseStream.Position<r.BaseStream.Length;
    void Entry(byte[] data){
        string name=null,hash=null;
        using(var r=Parse(data))while(More(r)){
            int tag=Number(r);
            switch(tag&7){
                case 0:Number(r);break;
                case 2:
                    var value=Bytes(r);
                    if(tag==10)name=Encoding.UTF8.GetString(value).Replace('\\','/');
                    if(tag==42&&value.Length==20)hash=Engine.Hex(value);
                    break;
                default:throw new InvalidDataException();
            }
        }
        if(hash!=null)files.Add(name,hash);
    }
    public Workshop(string game,string id){
        string index=Encoding.UTF8.GetString(Read(Index(game)));
        var records=Regex.Matches(index,"\""+id+"\"\\s*\\{([^{}]*)\\}");
        string field(string body,string key)=>Regex.Match(body,"\""+key+"\"\\s*\"([0-9]{1,20})\"").Groups[1].Value;
        if(records.Count!=2)throw new IOException("Check subscription");
        manifest=field(records[0].Value,"manifest");
        if(manifest==""||manifest!=field(records[1].Value,"manifest")||manifest!=field(records[1].Value,"latest_manifest"))
            throw new IOException("Steam update pending");
        string file="940230_"+manifest+".manifest";
        var steam=Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam","SteamPath","") as string;
        var path=Path.GetFullPath(Path.Combine(game,@"..\..\..\depotcache",file));
        if(!File.Exists(path)&&!String.IsNullOrEmpty(steam))path=Path.Combine(steam,"depotcache",file);
        using(var r=Parse(Read(path))){
            if(r.ReadUInt32()!=0x71F617D0)throw new InvalidDataException();
            long end=8L+r.ReadUInt32();
            if(end>r.BaseStream.Length)throw new InvalidDataException();
            while(r.BaseStream.Position<end){
                if(Number(r)!=10)throw new InvalidDataException();
                Entry(Bytes(r));
            }
            if(r.BaseStream.Position!=end)throw new InvalidDataException();
        }
    }
    internal byte[] Verified(string dir,string key){
        var bytes=Read(Path.Combine(dir,key));
        using(var h=new SHA1Cng())if(!files.TryGetValue(key,out var pin)||pin!=Engine.Hex(h.ComputeHash(bytes)))
            throw new IOException("Check Steam files");
        return bytes;
    }
}
}
