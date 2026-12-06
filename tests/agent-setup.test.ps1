param([string]$WorkDir = (Join-Path $PSScriptRoot '../work/agent-setup-test'))
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../codex-bridge/agent-setup.ps1')
New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null
$manifestPath = Join-Path $PSScriptRoot '../codex-bridge/installer/package-manifest.json'
$manifest = Read-YanduPackage $manifestPath
if ($manifest.bridge_version -ne '1.2.0') { throw 'Unexpected package version.' }
foreach ($url in @('http://github.com/Speraymer/yandu/releases/download/v1.41.0/YanduGPTBridgeSetup.exe',
    'https://github.com/another/repo/releases/download/v1.41.0/YanduGPTBridgeSetup.exe',
    'https://github.com/Speraymer/yandu/releases/download/v1.41.0/YanduGPTBridgeSetup.exe?redirect=bad')) {
    $bad = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    $bad.url = $url
    $path = Join-Path $WorkDir 'bad-manifest.json'
    $bad | ConvertTo-Json | Set-Content -LiteralPath $path -Encoding UTF8
    $rejected = $false
    try { Read-YanduPackage $path | Out-Null } catch { $rejected = $true }
    if (-not $rejected) { throw 'Untrusted package URL accepted.' }
}
$fixture = Join-Path $WorkDir 'fixture.txt'
[IO.File]::WriteAllText($fixture, 'installer fixture')
$fixtureManifest = @{bytes=(Get-Item -LiteralPath $fixture).Length; sha256=(Get-FileHash -LiteralPath $fixture).Hash.ToLowerInvariant()}
Assert-YanduPackage $fixture $fixtureManifest
[IO.File]::WriteAllText($fixture, 'modified fixture!')
$rejected = $false
try { Assert-YanduPackage $fixture $fixtureManifest } catch { $rejected = $true }
if (-not $rejected) { throw 'Modified installer accepted.' }
$result = Invoke-YanduProcess (Join-Path $PSHOME 'powershell.exe') @('-NoProfile', '-NonInteractive', '-Command', 'exit 7') (Resolve-Path $WorkDir).Path
if ($result.exitCode -ne 7) { throw 'Native process exit code was lost.' }
Write-Host 'Agent setup trust boundary and process checks passed.'
