#Requires -Version 7.2
param(
  [string]$SdkRoot=$env:ANDROID_HOME,
  [string]$JavaHome=$env:JAVA_HOME,
  [string]$BuildToolsVersion='36.0.0',
  [string]$SigningDir=$env:YUBAI_SIGNING_DIR,
  [string]$ExpectedCertSha256,
  [switch]$InitKeystore,
  [switch]$KeepWork
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)

function Test-ValidJdk([string]$dir){
  if(!$dir){return $false}
  foreach($exe in @('javac.exe','java.exe','keytool.exe')){
    if(!(Test-Path -LiteralPath (Join-Path $dir "bin\$exe"))){return $false}
  }
  $verLine=(& (Join-Path $dir 'bin\javac.exe') -version 2>&1 | Select-Object -First 1) -as [string]
  if($verLine -match 'javac\s+(\d+)'){
    return ([int]$Matches[1] -ge 11)
  }
  return $false
}

# Locate the JDK (javac/java/keytool) before mutating any build artifacts.
if(!(Test-ValidJdk $JavaHome)){
  $candidates=@()
  $javacCmd=Get-Command 'javac.exe' -ErrorAction SilentlyContinue
  if($javacCmd){$candidates+=,(Split-Path (Split-Path $javacCmd.Source -Parent) -Parent)}
  $JavaHome=$null
  foreach($cand in $candidates){
    if(Test-ValidJdk $cand){
      $JavaHome=$cand
      break
    }
  }
}
if(!(Test-ValidJdk $JavaHome)){
  throw 'Set JAVA_HOME to JDK 21 (missing valid javac/java/keytool >= 11)'
}
$javacExe=Join-Path $JavaHome 'bin\javac.exe'
$javaExe=Join-Path $JavaHome 'bin\java.exe'
$keytoolExe=Join-Path $JavaHome 'bin\keytool.exe'
$env:PATH="$JavaHome\bin;"+$env:PATH

# Pre-flight toolchain & version sync checks before mutating any build artifacts.
if(!(Get-Command 'node' -ErrorAction SilentlyContinue)){throw 'Missing node in PATH'}
if(!$IsWindows){throw 'Use PowerShell 7 on Windows. Key protection uses Windows DPAPI.'}
if(!$SdkRoot){throw 'Set ANDROID_HOME or pass -SdkRoot.'}
if($BuildToolsVersion -notmatch '^\d+\.\d+\.\d+$'){throw 'Invalid build tools version'}
$bt=Join-Path $SdkRoot "build-tools\$BuildToolsVersion"
$jar=Join-Path $SdkRoot 'platforms\android-36\android.jar'
# Support both SDK Manager and the unmodified Windows archive layout.
if(!(Test-Path -LiteralPath $bt) -and $BuildToolsVersion -eq '36.0.0'){
  $bt=Join-Path $SdkRoot 'build-tools_r36_windows\android-16'
}
if(!(Test-Path -LiteralPath $jar)){
  $jar=Join-Path $SdkRoot 'platform-36_r02\android-36\android.jar'
}
foreach($req in @("$bt\aapt2.exe",$jar,"$bt\lib\d8.jar","$bt\zipalign.exe","$bt\lib\apksigner.jar")){
  if(!(Test-Path -LiteralPath $req)){throw "Missing required Android build tool: $req"}
}

[xml]$manifestXml=Get-Content -LiteralPath 'android/AndroidManifest.xml' -Raw -Encoding UTF8
$androidNs='http://schemas.android.com/apk/res/android'
$expectedPkg=$manifestXml.manifest.package
$expectedVerCode=$manifestXml.manifest.GetAttribute('versionCode',$androidNs)
$expectedVerName=$manifestXml.manifest.GetAttribute('versionName',$androidNs)
$usesSdk=$manifestXml.manifest.'uses-sdk'
$expectedMinSdk=$usesSdk.GetAttribute('minSdkVersion',$androidNs)
$expectedTargetSdk=$usesSdk.GetAttribute('targetSdkVersion',$androidNs)
if(!$expectedPkg -or !$expectedVerCode -or !$expectedVerName -or !$expectedMinSdk -or !$expectedTargetSdk){
  throw 'AndroidManifest.xml missing required package/version/uses-sdk attributes'
}
$appJs=Get-Content -LiteralPath 'src/app.js' -Raw -Encoding UTF8
if($appJs -notmatch "APP_VERSION='([^']+)'" -or $Matches[1] -ne $expectedVerName){
  throw "Version mismatch: src/app.js APP_VERSION=$($Matches[1]) != AndroidManifest.xml versionName=$expectedVerName"
}

if(!$SigningDir){
  $SigningDir=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'YuBai\community-signing'
}
$SigningDir=[IO.Path]::GetFullPath($SigningDir,$PWD.Path)
$repoPath=[IO.Path]::TrimEndingDirectorySeparator($PWD.Path)+'\'
if(($SigningDir+'\').StartsWith($repoPath,[StringComparison]::OrdinalIgnoreCase)){
  throw 'Choose a signing directory outside this checkout'
}
$key=Join-Path $SigningDir 'community.p12'
$pwdFile=Join-Path $SigningDir 'community.pass'
$pinFile=Join-Path $SigningDir 'certificate.sha256'
if($InitKeystore){
  if($ExpectedCertSha256){throw 'A new signing identity cannot match a previous certificate'}
  foreach($f in @($key,$pwdFile,$pinFile)){
    if(Test-Path -LiteralPath $f){throw 'Existing signing files found. Omit -InitKeystore or choose an empty directory.'}
  }
  [void][IO.Directory]::CreateDirectory($SigningDir)
}else{
  foreach($f in @($key,$pwdFile,$pinFile)){
    if(!(Test-Path -LiteralPath $f -PathType Leaf)){throw 'Missing signing files. Use -InitKeystore only for a new identity.'}
  }
  $pin=[IO.File]::ReadAllText($pinFile).Trim()
  if($pin -notmatch '^[a-fA-F0-9]{64}$'){throw 'Invalid local certificate fingerprint'}
  if($ExpectedCertSha256 -and $ExpectedCertSha256 -ne $pin){throw 'Expected signing fingerprint differs from local pin'}
  $ExpectedCertSha256=$pin
}

function Invoke-CheckedTool([string]$tool,[string[]]$params){
  & $tool @params
  if($LASTEXITCODE -ne 0){throw "$tool failed ($LASTEXITCODE)"}
}

Invoke-CheckedTool 'node' @('tools/launcher.cjs')
Invoke-CheckedTool 'node' @('build.cjs')

$run='build/apk-'+[guid]::NewGuid().ToString('N')
$succeeded=$false
try{
  New-Item -ItemType Directory -Path "$run/classes","$run/dex" | Out-Null
  Invoke-CheckedTool "$bt\aapt2.exe" @('compile','--dir','android/res','-o',"$run/res.zip")
  Invoke-CheckedTool "$bt\aapt2.exe" @('link','--manifest','android/AndroidManifest.xml','-I',$jar,'-o',"$run/base.apk","$run/res.zip")
  Invoke-CheckedTool $javacExe @('-encoding','UTF-8','-J-Duser.language=en','--release','11','-Xlint:all','-Werror','-classpath',$jar,'-d',"$run/classes",'android/Main.java','android/Api.java','android/ProviderStore.java','android/LeapView.java')

  # Pack code.jar and APK entries using JDK's ZipOutputStream so jar.exe is not required,
  # nested paths always use POSIX forward slashes, .png/.jpg/.webp/.svg (and resources.arsc) are
  # guaranteed ZIP method=0 (STORED) on both PS 5.1 and PS 7, and assets match build/v03assets.manifest.json.
  $packerSrc=@'
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.regex.*;
import java.util.zip.*;

public final class PackApk {
    private static final Pattern ENTRY_PAT = Pattern.compile("\"path\":\"([^\"]+)\",\"sha256\":\"([0-9a-f]{64})\"");

    private static long crc32(byte[] data) {
        CRC32 crc = new CRC32();
        crc.update(data);
        return crc.getValue();
    }

    private static String sha256Hex(byte[] data) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] dig = md.digest(data);
        StringBuilder sb = new StringBuilder(64);
        for (byte b : dig) sb.append(String.format(Locale.ROOT, "%02x", b & 0xFF));
        return sb.toString();
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        return out.toByteArray();
    }

    private static Map<String, String> readManifest(Path manifestPath) throws IOException {
        String raw = Files.readString(manifestPath, StandardCharsets.UTF_8);
        Map<String, String> expected = new LinkedHashMap<>();
        Matcher m = ENTRY_PAT.matcher(raw);
        while (m.find()) {
            String rel = m.group(1);
            if (rel.contains("\\") || rel.startsWith("/") || rel.contains("..")) {
                throw new IOException("Invalid manifest path: " + rel);
            }
            if (expected.put(rel, m.group(2)) != null) {
                throw new IOException("Duplicate manifest entry: " + rel);
            }
        }
        if (expected.isEmpty()) throw new IOException("Empty asset manifest: " + manifestPath);
        return expected;
    }

    private static void writeEntry(ZipOutputStream zos, String name, byte[] data, boolean stored, long time) throws IOException {
        ZipEntry ze = new ZipEntry(name);
        if (time >= 0) ze.setTime(time);
        if (stored) {
            ze.setMethod(ZipEntry.STORED);
            ze.setSize(data.length);
            ze.setCompressedSize(data.length);
            ze.setCrc(crc32(data));
        } else {
            ze.setMethod(ZipEntry.DEFLATED);
        }
        zos.putNextEntry(ze);
        zos.write(data);
        zos.closeEntry();
    }

    private static void packDirZip(Path dir, Path outZip) throws IOException {
        Path root = dir.toAbsolutePath().normalize();
        List<Path> files = new ArrayList<>();
        try (var stream = Files.walk(root)) {
            stream.filter(Files::isRegularFile).forEach(files::add);
        }
        files.sort(Comparator.comparing(p -> root.relativize(p).toString().replace('\\', '/')));
        try (ZipOutputStream zos = new ZipOutputStream(new BufferedOutputStream(Files.newOutputStream(outZip)))) {
            for (Path p : files) {
                String rel = root.relativize(p).toString().replace('\\', '/');
                writeEntry(zos, rel, Files.readAllBytes(p), false, Files.getLastModifiedTime(p).toMillis());
            }
        }
    }

    public static void main(String[] args) throws Exception {
        if ("--zip-dir".equals(args[0])) {
            packDirZip(Paths.get(args[1]), Paths.get(args[2]));
            return;
        }
        Path baseApk = Paths.get(args[0]);
        Path dexPath = Paths.get(args[1]);
        Path assetRoot = Paths.get(args[2]).toAbsolutePath().normalize();
        Path manifestPath = Paths.get(args[3]).toAbsolutePath().normalize();
        Path outApk = Paths.get(args[4]);
        Map<String, String> manifest = readManifest(manifestPath);

        // Verify disk directory has exact manifest entries and zero stray/stale/temp files.
        Set<String> onDisk = new TreeSet<>();
        try (var stream = Files.walk(assetRoot)) {
            stream.filter(Files::isRegularFile).forEach(p -> onDisk.add(assetRoot.relativize(p).toString().replace('\\', '/')));
        }
        if (!onDisk.equals(manifest.keySet())) {
            throw new IOException("Asset directory does not match manifest (disk=" + onDisk.size() + ", manifest=" + manifest.size() + ")");
        }

        try (ZipFile src = new ZipFile(baseApk.toFile());
             ZipOutputStream zos = new ZipOutputStream(new BufferedOutputStream(Files.newOutputStream(outApk)))) {
            zos.setLevel(Deflater.BEST_COMPRESSION);
            Enumeration<? extends ZipEntry> entries = src.entries();
            while (entries.hasMoreElements()) {
                ZipEntry e = entries.nextElement();
                String name = e.getName().replace('\\', '/');
                if (e.isDirectory()) continue;
                byte[] data;
                try (InputStream in = src.getInputStream(e)) { data = readAll(in); }
                writeEntry(zos, name, data, e.getMethod() == ZipEntry.STORED, e.getTime());
            }
            writeEntry(zos, "classes.dex", Files.readAllBytes(dexPath), false, Files.getLastModifiedTime(dexPath).toMillis());
            for (Map.Entry<String, String> entry : manifest.entrySet()) {
                String rel = entry.getKey();
                Path p = assetRoot.resolve(rel);
                byte[] data = Files.readAllBytes(p);
                String actualHash = sha256Hex(data);
                if (!actualHash.equals(entry.getValue())) {
                    throw new IOException("Manifest SHA-256 mismatch for " + rel);
                }
                String inside = "assets/" + rel;
                String lower = inside.toLowerCase(Locale.ROOT);
                boolean stored = lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".webp") || lower.endsWith(".svg");
                writeEntry(zos, inside, data, stored, Files.getLastModifiedTime(p).toMillis());
            }
        }
    }
}
'@
  $packerFile="$PWD/$run/PackApk.java"
  [IO.File]::WriteAllText($packerFile,$packerSrc,[Text.UTF8Encoding]::new($false))
  Invoke-CheckedTool $javaExe @($packerFile,'--zip-dir',"$PWD/$run/classes","$PWD/$run/code.jar")
  Invoke-CheckedTool $javaExe @('-cp',"$bt\lib\d8.jar",'com.android.tools.r8.D8','--release','--min-api',$expectedMinSdk,'--lib',$jar,'--output',"$run/dex","$run/code.jar")
  $source=(Resolve-Path -LiteralPath 'build/v03assets').Path
  $manifestFile=(Resolve-Path -LiteralPath 'build/v03assets.manifest.json').Path
  Invoke-CheckedTool $javaExe @($packerFile,"$PWD/$run/base.apk","$PWD/$run/dex/classes.dex",$source,$manifestFile,"$PWD/$run/unsigned.apk")

  & '.\test\package.ps1' -Package "$run/unsigned.apk" -RequireManifest
  Invoke-CheckedTool "$bt\zipalign.exe" @('-p','-f','4',"$run/unsigned.apk","$run/aligned.apk")

  try {
    if($InitKeystore){
      if(Test-Path -LiteralPath $key){throw 'Missing local signing key password'}
      $random=New-Object byte[] 32
      $rng=[System.Security.Cryptography.RandomNumberGenerator]::Create()
      try{$rng.GetBytes($random)}finally{$rng.Dispose()}
      ConvertTo-SecureString -String ([Convert]::ToBase64String($random)) -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $pwdFile -Encoding ascii
    }
    $sec=Get-Content -LiteralPath $pwdFile | ConvertTo-SecureString
    $env:YUBAI_COMMUNITY_PASS=([System.Net.NetworkCredential]::new('community',$sec)).Password
    if($InitKeystore){
      Invoke-CheckedTool $keytoolExe @('-genkeypair','-keystore',$key,'-storetype','PKCS12','-alias','community','-keyalg','RSA','-keysize','3072','-validity','9000','-dname','CN=YuBai Community','-storepass:env','YUBAI_COMMUNITY_PASS')
    }
    Invoke-CheckedTool $javaExe @('-jar',"$bt\lib\apksigner.jar",'sign','--ks',$key,'--ks-pass','env:YUBAI_COMMUNITY_PASS','--ks-key-alias','community','--v4-signing-enabled','false','--out',"$run/yubai.apk","$run/aligned.apk")
  }finally{$env:YUBAI_COMMUNITY_PASS=$null}

  $verifyOut=& $javaExe -jar "$bt\lib\apksigner.jar" verify --verbose --print-certs "$run/yubai.apk" 2>&1
  if($LASTEXITCODE -ne 0){$verifyOut | Write-Output; throw "apksigner verify failed ($LASTEXITCODE)"}
  $verifyText=($verifyOut | Out-String)
  Write-Output $verifyText.TrimEnd()
  if($verifyText -notmatch 'Signer #1 certificate SHA-256 digest:\s*([a-f0-9]{64})'){
    throw 'apksigner did not provide a certificate digest'
  }
  $actualCert=$Matches[1].ToLowerInvariant()
  if($InitKeystore){
    [IO.File]::WriteAllText($pinFile,$actualCert+[char]10,[Text.Encoding]::ASCII)
  }elseif($actualCert -ne $ExpectedCertSha256){
    throw 'APK signature does not match the local certificate fingerprint'
  }

  Invoke-CheckedTool "$bt\zipalign.exe" @('-c','4',"$run/yubai.apk")

  $badgingOut=& "$bt\aapt2.exe" dump badging "$run/yubai.apk" 2>&1
  if($LASTEXITCODE -ne 0){$badgingOut | Write-Output; throw "aapt2 dump badging failed ($LASTEXITCODE)"}
  $badgingText=($badgingOut | Out-String)
  Write-Output ($badgingText -split "`r?`n" | Select-Object -First 6)
  if($badgingText -notmatch ("package: name='"+[regex]::Escape($expectedPkg)+"' versionCode='"+[regex]::Escape($expectedVerCode)+"' versionName='"+[regex]::Escape($expectedVerName)+"'")){
    throw "Badging package/version mismatch against AndroidManifest.xml ($expectedPkg / $expectedVerCode / $expectedVerName)"
  }
  if($badgingText -notmatch ("sdkVersion:'"+[regex]::Escape($expectedMinSdk)+"'") -or $badgingText -notmatch ("targetSdkVersion:'"+[regex]::Escape($expectedTargetSdk)+"'")){
    throw "Badging SDK mismatch against AndroidManifest.xml (min=$expectedMinSdk target=$expectedTargetSdk)"
  }

  & '.\test\package.ps1' -Package "$run/yubai.apk" -RequireManifest

  # Single-call same-volume atomic deliverable swap via [IO.File]::Replace (zero missing-file window).
  $dest=Join-Path $PWD 'yubai-community.apk'
  $stamp="$PID.$([DateTimeOffset]::Now.ToUnixTimeMilliseconds())"
  $tmp="$dest.tmp.$stamp"
  $bak="$dest.bak.$stamp"
  Copy-Item -LiteralPath "$run/yubai.apk" -Destination $tmp -Force
  try{
    if(Test-Path -LiteralPath $dest){
      [System.IO.File]::Replace($tmp,$dest,$bak,$true)
      if(Test-Path -LiteralPath $bak){
        try{Remove-Item -LiteralPath $bak -Force}catch{Write-Warning "APK updated, but could not remove temporary backup $bak : $_"}
      }
    }else{
      Move-Item -LiteralPath $tmp -Destination $dest -Force
    }
  }catch{
    $swapErr=$_
    $cleanupNote=@()
    if(Test-Path -LiteralPath $tmp){
      try{Remove-Item -LiteralPath $tmp -Force}catch{$cleanupNote+="failed to remove $tmp : $_"}
    }
    if($cleanupNote.Count){throw "APK atomic swap failed: $swapErr | Cleanup issues: $($cleanupNote -join '; ')"}
    throw
  }

  $succeeded=$true
  Get-FileHash -LiteralPath $dest | Format-List
}finally{
  $env:YUBAI_COMMUNITY_PASS=$null
  if($succeeded -and !$KeepWork -and (Test-Path -LiteralPath $run)){
    $resolved=(Resolve-Path -LiteralPath $run).ProviderPath
    $expectedBase=(Resolve-Path -LiteralPath 'build').ProviderPath
    if((Split-Path $resolved -Parent) -ne $expectedBase -or (Split-Path $resolved -Leaf) -notmatch '^apk-[a-f0-9]{32}$'){
      throw 'Unexpected build directory'
    }
    if((Get-Item -LiteralPath $resolved).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Unexpected directory link'}
    Remove-Item -LiteralPath $resolved -Recurse -Force
  }elseif(!$succeeded -and (Test-Path -LiteralPath $run)){
    Write-Warning "Build failed; temporary work directory preserved at $run"
  }
}
