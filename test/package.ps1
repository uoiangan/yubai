param([string]$Package='yubai-community.apk',[switch]$RequireManifest)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$repoRoot=(Split-Path $PSScriptRoot -Parent)
$source=(Resolve-Path -LiteralPath (Join-Path $repoRoot 'build/v03assets')).Path
$manifestPath=Join-Path $repoRoot 'build/v03assets.manifest.json'
$sourcePrefix=$source.TrimEnd('\','/')+[IO.Path]::DirectorySeparatorChar
if(Test-Path -LiteralPath $Package){
  $apk=(Resolve-Path -LiteralPath $Package).Path
}else{
  $apk=(Resolve-Path -LiteralPath (Join-Path $repoRoot $Package)).Path
}

$manifestMap=$null
if($RequireManifest -and !(Test-Path -LiteralPath $manifestPath)){
  throw "Missing required asset manifest: $manifestPath"
}
if(Test-Path -LiteralPath $manifestPath){
  $manifestObj=Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
  if(!$manifestObj.assets -or $manifestObj.assets.Count -eq 0){throw "Empty asset manifest: $manifestPath"}
  $manifestMap=@{}
  foreach($entry in $manifestObj.assets){
    if(!$entry.path -or !$entry.sha256 -or $entry.path.Contains('\')){throw "Malformed manifest entry: $($entry.path)"}
    if($manifestMap.ContainsKey($entry.path)){throw "Duplicate manifest path: $($entry.path)"}
    $manifestMap[$entry.path]=$entry.sha256.ToUpperInvariant()
  }
}

$zip=[IO.Compression.ZipFile]::OpenRead($apk)
try {
 $malformed=@($zip.Entries | Where-Object {$_.FullName.Contains('\')})
 if($malformed.Count){throw "Invalid APK separator in $($malformed.Count) paths, e.g. $($malformed[0].FullName)"}
 $items=@(Get-ChildItem -LiteralPath $source -File -Recurse)
 if($null -ne $manifestMap){
  if($items.Count -ne $manifestMap.Count){throw "Asset directory count ($($items.Count)) does not match manifest ($($manifestMap.Count))"}
 }
 $assets=@($zip.Entries | Where-Object {$_.FullName.StartsWith('assets/')})
 if($items.Count -ne $assets.Count){throw "Unexpected APK asset count: expected $($items.Count), got $($assets.Count)"}
 foreach($file in $items){
  $rel=$file.FullName.Substring($sourcePrefix.Length).Replace('\','/')
  $fn='assets/'+$rel
  $diskHash=(Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
  if($null -ne $manifestMap){
   if(!$manifestMap.ContainsKey($rel)){throw "Unlisted stray asset in build/v03assets: $rel"}
   if($diskHash -ne $manifestMap[$rel]){throw "Manifest SHA-256 mismatch for disk asset $rel"}
  }
  $entry=$zip.GetEntry($fn)
  if(!$entry){throw "Missing APK asset $fn"}
  $s=$entry.Open()
  try{$digest=(Get-FileHash -InputStream $s -Algorithm SHA256).Hash}finally{$s.Dispose()}
  if($digest -ne $diskHash){throw "Unexpected asset content $fn"}
 }
 if(!$zip.GetEntry('classes.dex')){throw 'Missing classes.dex'}
}finally{$zip.Dispose()}

# Verify exact ZIP Central Directory compression methods (method=0 STORED) across PS 5.1 and PS 7.
$bytes=[IO.File]::ReadAllBytes($apk)
$minPos=[Math]::Max(0,$bytes.Length-65557)
$eocd=-1
for($pos=$bytes.Length-22;$pos -ge $minPos;$pos--){
 if($bytes[$pos] -eq 0x50 -and $bytes[$pos+1] -eq 0x4b -and $bytes[$pos+2] -eq 0x05 -and $bytes[$pos+3] -eq 0x06){
  $commentLen=[BitConverter]::ToUInt16($bytes,$pos+20)
  if($pos+22+$commentLen -eq $bytes.Length){$eocd=$pos;break}
 }
}
if($eocd -lt 0){throw 'Invalid APK ZIP: missing EOCD'}
$cdCount=[BitConverter]::ToUInt16($bytes,$eocd+10)
$cdOffset=[BitConverter]::ToUInt32($bytes,$eocd+16)
$off=[int]$cdOffset
$storedImages=0
$arscChecked=$false
for($i=0;$i -lt $cdCount;$i++){
 if([BitConverter]::ToUInt32($bytes,$off) -ne 0x02014b50){throw "Invalid APK Central Directory signature at $off"}
 $method=[BitConverter]::ToUInt16($bytes,$off+10)
 $compSize=[BitConverter]::ToUInt32($bytes,$off+20)
 $uncompSize=[BitConverter]::ToUInt32($bytes,$off+24)
 $nameLen=[BitConverter]::ToUInt16($bytes,$off+28)
 $extraLen=[BitConverter]::ToUInt16($bytes,$off+30)
 $commentLen=[BitConverter]::ToUInt16($bytes,$off+32)
 $name=[Text.Encoding]::UTF8.GetString($bytes,$off+46,$nameLen)
 $ext=[IO.Path]::GetExtension($name).ToLowerInvariant()
 if($ext -in '.png','.jpg','.webp','.svg'){
  if($method -ne 0 -or $compSize -ne $uncompSize){
   throw "Image asset must be ZIP STORED (method=0) for zero-copy mmap: $name (method=$method comp=$compSize raw=$uncompSize)"
  }
  $storedImages++
 }elseif($name -eq 'resources.arsc'){
  if($method -ne 0 -or $compSize -ne $uncompSize){
   throw "resources.arsc must be ZIP STORED (method=0): method=$method"
  }
  $arscChecked=$true
 }
 $off+=46+$nameLen+$extraLen+$commentLen
}
if(!$arscChecked){throw 'Missing resources.arsc in APK'}
if($storedImages -eq 0){throw 'Expected STORED image assets in APK'}
$manifestTag=if($null -ne $manifestMap){' + manifest'}else{''}
Write-Output "PASS $($items.Count) packaged assets ($storedImages STORED images + resources.arsc$manifestTag), exact paths and contents match the Android source"
