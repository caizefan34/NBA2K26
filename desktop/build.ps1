# Build with stock Windows .NET Framework 4.x tools and the pinned Microsoft SDK.
[CmdletBinding()]
param()
$ErrorActionPreference="Stop"
$root=Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    $cache=Join-Path $root '.cache'
    $build=Join-Path $root 'build'
    $release=Join-Path $root 'release'
    foreach ($folder in @($cache,$build,$release)){
        [IO.Directory]::CreateDirectory($folder) | Out-Null
    }
    $version='1.0.3537.50'
    $package=Join-Path $cache "webview2-$version.zip"
    $expected='5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA'
    if (!(Test-Path -LiteralPath $package)) {
        [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $package -UseBasicParsing
    }
    $hash=[Security.Cryptography.SHA256]::Create()
    try{$actual=[BitConverter]::ToString($hash.ComputeHash([IO.File]::ReadAllBytes($package))).Replace('-','')}finally{$hash.Dispose()}
    if ($actual -ne $expected) {throw "Unexpected WebView2 SDK hash"}
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $sdk=Join-Path $cache "webview2-$version"
    if(!(Test-Path -LiteralPath $sdk)){[IO.Compression.ZipFile]::ExtractToDirectory($package,$sdk)}
    $payload=Join-Path $build 'payload'
    $site=Join-Path $build 'site'
    foreach($name in @('payload','site')) {
        $candidate=Join-Path $build $name
        if(Test-Path -LiteralPath $candidate) {
            $abs=(Resolve-Path -LiteralPath $candidate).Path
            if ($abs -ne [IO.Path]::Combine($root,'build',$name) -or ((Get-Item -LiteralPath $abs).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected build path' }
            Remove-Item -LiteralPath $abs -Recurse -Force
        }
    }
    & node scripts/site.mjs
    if ($LASTEXITCODE -ne 0) {throw 'Could not prepare site'}
    [IO.Directory]::CreateDirectory($payload) | Out-Null
    Copy-Item -LiteralPath $site -Destination $payload -Recurse
    foreach($file in @('lib\net462\Microsoft.Web.WebView2.Core.dll','lib\net462\Microsoft.Web.WebView2.WinForms.dll','runtimes\win-x64\native\WebView2Loader.dll')) {
        Copy-Item -LiteralPath (Join-Path $sdk $file) -Destination $payload
    }
    foreach($file in @('LICENSE.txt','NOTICE.txt')){
        Copy-Item -LiteralPath (Join-Path $sdk $file) -Destination (Join-Path $payload "site\licenses\WebView2-$file")
    }
    $src=Join-Path $build 'site.zip'
    if(Test-Path -LiteralPath $src){Remove-Item -LiteralPath $src -Force}
    Get-ChildItem -LiteralPath $payload -File -Recurse -Force | ForEach-Object { $_.LastWriteTimeUtc=[datetime]'2026-01-01T00:00:00Z' }
    [IO.Compression.ZipFile]::CreateFromDirectory($payload,$src,[IO.Compression.CompressionLevel]::Optimal,$false)
    $ico=Join-Path $build "courtline.ico"
    & (Join-Path $PSScriptRoot 'icon.ps1') -Target $ico
    $csc=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    $exe=Join-Path $release 'Courtline27.exe'
    & $csc '/nologo' '/target:winexe' '/platform:x64' '/optimize+' '/codepage:65001' '/win32manifest:desktop\game.manifest' "/win32icon:$ico" "/out:$exe" "/resource:$src,site.zip" '/r:System.dll' '/r:System.Drawing.dll' '/r:System.Windows.Forms.dll' '/r:System.Core.dll' '/r:System.IO.Compression.dll' "/r:$payload\Microsoft.Web.WebView2.Core.dll" "/r:$payload\Microsoft.Web.WebView2.WinForms.dll" 'desktop\Program.cs' 'desktop\CourtWindow.cs'
    if ($LASTEXITCODE -ne 0) {throw 'Desktop compilation failed'}
    Write-Host "Built $exe"
} finally {Pop-Location}
