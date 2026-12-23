# Run with Windows PowerShell 5.1 against the exact portable file. Only reads assembly resources.
param([Parameter(Mandatory)][string]$Launcher)
$ErrorActionPreference='Stop'
$x=[Reflection.Assembly]::LoadFile((Resolve-Path -LiteralPath $Launcher).Path)
$flags=[Reflection.BindingFlags]'NonPublic,Public,Static'
$p=$x.GetType('PPO.Preferences')
$test=$p.GetMethod('HasHook',$flags)
foreach($command in @('GeoMods_Complete_Launcher.bat','GeoCommand_Launcher.bat','GeoMusic_Launcher.bat','install.ps1 auto')){
    $sample='"940230" { "LaunchOptions" "\"D:\\mod folder\\'+$command+'\" %command%" }'
    if(!$test.Invoke($null,@($sample))){throw "Missed $command"}
    if($test.Invoke($null,@('"940230" { "LaunchOptions" "-windowed" } '+$sample.Replace('940230','42')))){throw 'Wrong game'}
}
$match=$x.GetType('PPO.Engine').GetMethod('Equivalent',$flags)
$data=$x.GetType('PPO.Geo').GetField('Data',$flags).GetValue($null)
$complete=@($data.modules.Keys|Where-Object {$_ -notin 'geomods-complete','geomusic','geoera','geosaga'})
foreach($entry in $data.profiles){
    $keys=foreach($name in $entry.names){if($name -eq 'geomods-complete'){$complete}else{$name}}
    $parts=foreach($name in $keys){$data.modules[$name].title.Split(':')[0]+' '+$data.modules[$name].version}
    $expected=$entry.names -join '+'
    $found=$match.Invoke($null,@(($parts -join ' + ')))
    if(!$found -or ($found.names -join '+') -ne $expected){throw "Mapping $expected"}
}
if($data.profiles.Count -ne 20){throw 'Update expected coverage'}
foreach($bad in @('GeoUnknown 1.2.3','GeoCore 1.0 + GeoCore 1.0','GeoCore 1.0 + Other 2.0','', 'GeoMusic 1.2 + GeoEra 2.0')){
    if($match.Invoke($null,@($bad))){throw "Unexpected match $bad"}
}
"PASS Steam launch options, all 20 external mappings, unknown, duplicate and unsupported selections"
