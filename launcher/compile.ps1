param([Parameter(Mandatory)][string]$Changes,[Parameter(Mandatory)][string]$OutputFile)
$ErrorActionPreference='Stop'
$framework="$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319"
$refs=[Microsoft.CodeAnalysis.MetadataReference[]]@(foreach($name in 'mscorlib','System','System.Core','System.Drawing','System.Windows.Forms','System.IO.Compression','System.Web.Extensions','System.Xml'){
    [Microsoft.CodeAnalysis.MetadataReference]::CreateFromFile("$framework/$name.dll")
})
$trees=[Microsoft.CodeAnalysis.SyntaxTree[]]@(foreach($file in Get-ChildItem $PSScriptRoot -Filter *.cs | Sort-Object Name){
    [Microsoft.CodeAnalysis.CSharp.CSharpSyntaxTree]::ParseText([IO.File]::ReadAllText($file.FullName).Replace("`r`n","`n"))
})
$opts=[Microsoft.CodeAnalysis.CSharp.CSharpCompilationOptions]::new([Microsoft.CodeAnalysis.OutputKind]::WindowsApplication).WithOptimizationLevel([Microsoft.CodeAnalysis.OptimizationLevel]::Release).WithPlatform([Microsoft.CodeAnalysis.Platform]::X64).WithDeterministic($true)
$assembly=[Microsoft.CodeAnalysis.CSharp.CSharpCompilation]::Create('PPO',$trees,$refs,$opts)
$assets=@{'ppo.png'="$PSScriptRoot/ppo.png";'geo.gz'=(Resolve-Path (Join-Path (Split-Path $Changes) 'geo.gz')).Path; 'changes.gz'=(Resolve-Path $Changes).Path; 'release.json'="$PSScriptRoot/release.json"}
foreach($module in 'ppo-world-politics','ppo-scenario-rules'){
    foreach($f in Get-ChildItem "$PSScriptRoot/../native-mods/$module" -File){
        $assets["$module/$($f.Name)"]=$f.FullName
    }
}
$resources=[Microsoft.CodeAnalysis.ResourceDescription[]]@(foreach($name in $assets.Keys|Sort-Object){
    $path=$assets[$name]
    $factory={
        if($path.EndsWith('.gz') -or $path.EndsWith('.png')){return [IO.File]::OpenRead($path)}
        return [IO.MemoryStream]::new([Text.Encoding]::UTF8.GetBytes([IO.File]::ReadAllText($path).Replace([string][char]13,'')))
    }.GetNewClosure()
    [Microsoft.CodeAnalysis.ResourceDescription]::new($name,[Func[IO.Stream]]$factory,$true)
})
# Derive all Windows icon sizes from the unmodified Workshop cover.
Add-Type -AssemblyName System.Drawing
$cover=[Drawing.Bitmap]::new("$PSScriptRoot/ppo.png")
$sizes=@(16,20,24,32,40,48,64,96,128,256)
$icon=[IO.MemoryStream]::new()
$w=[IO.BinaryWriter]::new($icon,[Text.Encoding]::UTF8,$true)
$w.Write([uint16]0)
$w.Write([uint16]1)
$w.Write([uint16]$sizes.Count)
$offset=6+16*$sizes.Count
$frames=foreach($n in $sizes){
    $tile=[Drawing.Bitmap]::new($n,$n)
    $canvas=[Drawing.Graphics]::FromImage($tile)
    $canvas.InterpolationMode='HighQualityBicubic'
    $canvas.PixelOffsetMode='HighQuality'
    $canvas.DrawImage($cover,0,0,$n,$n)
    $frame=[IO.MemoryStream]::new()
    $tile.Save($frame,[Drawing.Imaging.ImageFormat]::Png)
    $canvas.Dispose()
    $tile.Dispose()
    $w.Write([byte]($n%256))
    $w.Write([byte]($n%256))
    $w.Write([uint16]0)
    $w.Write([uint16]1)
    $w.Write([uint16]32)
    $w.Write([uint32]$frame.Length)
    $w.Write([uint32]$offset)
    $offset+=$frame.Length
    $frame
}
foreach($frame in $frames){$frame.WriteTo($icon);$frame.Dispose()}
$w.Dispose()
$cover.Dispose()
$icon.Position=0
$native=$assembly.CreateDefaultWin32Resources($true,$false,$null,$icon)
$icon.Dispose()
$out=[IO.File]::Open($OutputFile,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
try{
    $result=$assembly.Emit($out,$null,$null,$native,$resources)
    if(!$result.Success){throw (($result.Diagnostics|Where-Object Severity -eq Error) -join [Environment]::NewLine)}
}finally{$out.Dispose();$native.Dispose();$icon.Dispose()}
Get-FileHash -LiteralPath $OutputFile
