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
$assets=@{'geo.gz'=(Resolve-Path (Join-Path (Split-Path $Changes) 'geo.gz')).Path; 'changes.gz'=(Resolve-Path $Changes).Path; 'release.json'="$PSScriptRoot/release.json"}
foreach($module in 'ppo-world-politics','ppo-scenario-rules'){
    foreach($f in Get-ChildItem "$PSScriptRoot/../native-mods/$module" -File){
        $assets["$module/$($f.Name)"]=$f.FullName
    }
}
$resources=[Microsoft.CodeAnalysis.ResourceDescription[]]@(foreach($name in $assets.Keys|Sort-Object){
    $path=$assets[$name]
    $factory={
        if($path.EndsWith('.gz')){return [IO.File]::OpenRead($path)}
        return [IO.MemoryStream]::new([Text.Encoding]::UTF8.GetBytes([IO.File]::ReadAllText($path).Replace([string][char]13,'')))
    }.GetNewClosure()
    [Microsoft.CodeAnalysis.ResourceDescription]::new($name,[Func[IO.Stream]]$factory,$true)
})
# Draw the same parliament mark at icon size.
Add-Type -AssemblyName System.Drawing
$tile=[Drawing.Bitmap]::new(64,64)
$canvas=[Drawing.Graphics]::FromImage($tile)
$canvas.SmoothingMode='AntiAlias'
$navy=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(23,42,51))
$gold=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(246,190,91))
$jade=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(93,191,171))
$canvas.FillEllipse($navy,0,0,64,64)
foreach($row in 0..2){
    $count=4+$row*3
    $radius=8+$row*8
    foreach($i in 0..($count-1)){
        $a=[Math]::PI*$i/($count-1)
        $brush=if($i*5 -lt $count*2){$gold}else{$jade}
        $canvas.FillEllipse($brush,[float](29-$radius*[Math]::Cos($a)),[float](39-$radius*[Math]::Sin($a)),6,6)
    }
}
$icon=[IO.MemoryStream]::new()
$handle=[Drawing.Icon]::FromHandle($tile.GetHicon())
$handle.Save($icon)
$icon.Position=0
$native=$assembly.CreateDefaultWin32Resources($true,$false,$null,$icon)
$handle.Dispose()
$canvas.Dispose()
$tile.Dispose()
$navy.Dispose()
$gold.Dispose()
$jade.Dispose()
$out=[IO.File]::Open($OutputFile,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
try{
    $result=$assembly.Emit($out,$null,$null,$native,$resources)
    if(!$result.Success){throw (($result.Diagnostics|Where-Object Severity -eq Error) -join [Environment]::NewLine)}
}finally{$out.Dispose();$native.Dispose();$icon.Dispose()}
Get-FileHash -LiteralPath $OutputFile
