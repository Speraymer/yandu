# Agent setup v1.0.0. Read AGENTS.md before running this on a user's computer.
[CmdletBinding()]
param([switch]$CheckOnly, [switch]$Login, [switch]$OpenReader, [switch]$NoAutoStart)
$ErrorActionPreference = 'Stop'

function Read-YanduPackage([string]$Path) {
    $item = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($item.schema -ne 1 -or $item.platform -ne 'windows-x64' -or
        $item.url -cnotmatch '^https://github\.com/Speraymer/yandu/releases/download/v[0-9]+\.[0-9]+\.[0-9]+/YanduGPTBridgeSetup\.exe$' -or
        $item.sha256 -cnotmatch '^[0-9a-f]{64}$' -or $item.bytes -le 0 -or
        $item.bridge_version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid Yandu package manifest.' }
    return $item
}

function Assert-YanduPackage([string]$Path, $Manifest) {
    if ((Get-Item -LiteralPath $Path).Length -ne $Manifest.bytes -or
        (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() -cne $Manifest.sha256) {
        throw 'Installer checksum mismatch. Nothing was executed; keep the file for inspection.'
    }
}

function Invoke-YanduProcess([string]$File, [string[]]$Arguments, [string]$DataRoot, [int]$Timeout = 90, [switch]$Codex) {
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $File
    $info.Arguments = ($Arguments | ForEach-Object {
        if ($_ -match '"' -or $_.EndsWith('\')) { throw 'Invalid process argument.' }
        '"' + $_ + '"'
    }) -join ' '
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $info.WorkingDirectory = $DataRoot
    if ($Codex) {
        $info.EnvironmentVariables['CODEX_HOME'] = Join-Path $DataRoot 'codex-home'
        $temporary = Join-Path $DataRoot 'temp'
        New-Item -ItemType Directory -Path $temporary -Force | Out-Null
        foreach ($name in @('TEMP', 'TMP', 'SQLITE_TMPDIR')) { $info.EnvironmentVariables[$name] = $temporary }
        foreach ($name in @('OPENAI_API_KEY', 'CODEX_API_KEY')) { $info.EnvironmentVariables.Remove($name) }
        if (-not $env:HTTPS_PROXY) {
            $target = [uri]'https://api.openai.com'
            $proxy = [Net.WebRequest]::DefaultWebProxy.GetProxy($target)
            if ($proxy -ne $target -and $proxy.Scheme -in @('http', 'https')) {
                $info.EnvironmentVariables['HTTPS_PROXY'] = $proxy.AbsoluteUri
                $info.EnvironmentVariables['HTTP_PROXY'] = $proxy.AbsoluteUri
            }
        }
    }
    $process = [Diagnostics.Process]::Start($info)
    try {
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        if (-not $process.WaitForExit($Timeout * 1000)) { $process.Kill(); throw 'Operation timed out; no automatic retry.' }
        return @{exitCode=$process.ExitCode; text=($stdout.Result + $stderr.Result)}
    } finally { $process.Dispose() }
}

function Get-YanduHealth {
    $request = [Net.HttpWebRequest]::Create('http://127.0.0.1:18771/health')
    $request.Proxy = $null; $request.Timeout = 1800
    try {
        $response = $request.GetResponse()
        try {
            $reader = New-Object IO.StreamReader($response.GetResponseStream())
            try { $health = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
        } finally { $response.Dispose() }
        if ($health.service -ne 'yandu-codex-bridge') { throw 'Port 18771 belongs to another service.' }
        return $health
    } catch [Net.WebException] { return $null }
}

function Set-YanduStartup([string]$DataRoot, [string]$Launcher, [bool]$Enabled) {
    $key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
    if (-not (Test-Path -LiteralPath $key)) { New-Item -Path $key -Force | Out-Null }
    $previous = (Get-ItemProperty -Path $key -Name YanduCodexBridge -ErrorAction SilentlyContinue).YanduCodexBridge
    $backup = Join-Path $DataRoot 'autostart-before-install.txt'
    if (-not (Test-Path -LiteralPath $backup)) { [IO.File]::WriteAllText($backup, [string]$previous) }
    if ($Enabled) { Set-ItemProperty -Path $key -Name YanduCodexBridge -Value ('"' + $Launcher + '" --background') }
    elseif ($previous -and $previous.Contains($Launcher)) { Remove-ItemProperty -Path $key -Name YanduCodexBridge }
    $legacy = Join-Path ([Environment]::GetFolderPath('Startup')) 'YanduCodexBridge.vbs'
    if (Test-Path -LiteralPath $legacy) {
        $backupRoot = Join-Path $DataRoot 'backups'
        New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
        Move-Item -LiteralPath $legacy -Destination (Join-Path $backupRoot ('YanduCodexBridge-' + [DateTime]::UtcNow.Ticks + '.vbs'))
    }
    $shortcutPath = Join-Path ([Environment]::GetFolderPath('Programs')) '研读 GPT 订阅桥接.lnk'
    if (Test-Path -LiteralPath $shortcutPath) {
        $backupRoot = Join-Path $DataRoot 'backups'
        New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
        Copy-Item -LiteralPath $shortcutPath -Destination (Join-Path $backupRoot ('start-menu-' + [DateTime]::UtcNow.Ticks + '.lnk'))
    }
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut($shortcutPath)
    try { $shortcut.TargetPath = $Launcher; $shortcut.WorkingDirectory = Split-Path $Launcher; $shortcut.Save() }
    finally { [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($shortcut); [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($shell) }
}

function Invoke-YanduSetup {
    $manifest = Read-YanduPackage (Join-Path $PSScriptRoot 'installer/package-manifest.json')
    $data = Join-Path $env:LOCALAPPDATA 'YanduCodexBridge'
    $app = Join-Path $data 'app'
    $launcher = Join-Path $app 'YanduBridge.exe'
    $versionFile = Join-Path $app 'installed-version.txt'
    $installed = (Test-Path -LiteralPath $launcher) -and (Test-Path -LiteralPath $versionFile)
    if ($installed) { $installed = (Get-Content -LiteralPath $versionFile -Raw).Trim() -eq $manifest.bridge_version }
    $health = Get-YanduHealth
    if ($CheckOnly) {
        return [pscustomobject]@{status='checked'; installed=$installed; serviceRunning=($null -ne $health); expectedVersion=$manifest.bridge_version}
    }
    if ($env:OS -ne 'Windows_NT' -or -not [Environment]::Is64BitOperatingSystem) { throw 'Requires 64-bit Windows.' }
    # Refuse occupied/legacy ports instead of killing a process we do not own.
    $socket = New-Object Net.Sockets.TcpClient
    try {
        try { $socket.Connect('127.0.0.1', 18771) } catch [Net.Sockets.SocketException] { }
        if ($socket.Connected -and (-not $installed -or -not $health)) {
            throw 'Port 18771 is already in use. Stop the existing bridge with its own manager before installing.'
        }
    } finally { $socket.Dispose() }
    New-Item -ItemType Directory -Path $data -Force | Out-Null
    if (-not $installed) {
        $downloads = Join-Path $data 'downloads'
        New-Item -ItemType Directory -Path $downloads -Force | Out-Null
        $package = Join-Path $downloads ('YanduGPTBridgeSetupv' + $manifest.installer_version + '.exe')
        if (-not (Test-Path -LiteralPath $package)) {
            Write-Host 'Downloading the pinned Yandu installer...'
            Invoke-WebRequest -Uri $manifest.url -OutFile $package -UseBasicParsing
        }
        Assert-YanduPackage $package $manifest
        $errorFile = Join-Path $data 'agent-install-error.txt'
        $result = Invoke-YanduProcess $package @('--prepare', $app, '--error-file', $errorFile) $data
        if ($result.exitCode -ne 0) { throw 'Installer failed. Inspect agent-install-error.txt in the local data directory.' }
    }
    Set-YanduStartup $data $launcher (-not $NoAutoStart)
    $result = Invoke-YanduProcess $launcher @('--background', '--data-dir', $data) $data
    $health = Get-YanduHealth
    if ($result.exitCode -ne 0 -or -not $health -or $health.version -ne $manifest.bridge_version) {
        throw 'Expected bridge did not start. Inspect launcher-error.txt locally.'
    }
    $codex = Join-Path $app 'runtime/codex/codex-x86_64-pc-windows-msvc.exe'
    $auth = Invoke-YanduProcess $codex @('login', 'status') $data 20 -Codex
    $loggedIn = $auth.exitCode -eq 0 -and $auth.text.Contains('ChatGPT')
    if (-not $loggedIn -and $Login) {
        Write-Host 'Complete your ChatGPT login in the official browser page. The agent must not enter your password.'
        $result = Invoke-YanduProcess $codex @('login') $data 300 -Codex
        if ($result.exitCode -ne 0) { throw 'ChatGPT login did not complete. No automatic retry.' }
        $auth = Invoke-YanduProcess $codex @('login', 'status') $data 20 -Codex
        $loggedIn = $auth.exitCode -eq 0 -and $auth.text.Contains('ChatGPT')
    }
    if (-not $loggedIn) { return [pscustomobject]@{status='needs_login'; installed=$true; serviceRunning=$true; next='Run agent-setup.ps1 -Login after the user is ready to sign in.'} }
    $code = (Get-Content -LiteralPath (Join-Path $data 'pairing-code.txt') -Raw).Trim()
    if ($code -cnotmatch '^[A-Za-z0-9_-]{32,128}$') { throw 'Local pairing code is invalid.' }
    $link = 'https://speraymer.github.io/yandu/#codex-pair=' + $code
    $pairingFile = Join-Path $data 'agent-pairing-url.txt'
    [IO.File]::WriteAllText($pairingFile, $link)
    if ($OpenReader) { Start-Process -FilePath $link }
    return [pscustomobject]@{status='ready_for_browser_pairing'; installed=$true; serviceRunning=$true; pairingUrlFile=$pairingFile; next='Open the local URL in the target browser, apply settings, then verify one answer.'}
}

if ($MyInvocation.InvocationName -ne '.') { Invoke-YanduSetup | ConvertTo-Json -Compress }
