$ErrorActionPreference = 'Stop'
$bridgeFile = Join-Path $PSScriptRoot 'bridge.py'
$pythonPath = (Get-Command python -ErrorAction Stop).Source
$codexPath = (Get-Command codex -ErrorAction Stop).Source
& $codexPath login status
if ($LASTEXITCODE -ne 0) {
    & $codexPath login
    if ($LASTEXITCODE -ne 0) { throw 'Codex 登录未完成。' }
}
$startup = [Environment]::GetFolderPath('Startup')
$launcher = Join-Path $startup 'YanduCodexBridge.vbs'
if (Test-Path -LiteralPath $launcher) {
    Copy-Item -LiteralPath $launcher -Destination ($launcher + '.backup-' + (Get-Date -Format yyyyMMddHHmmss))
}
$startScript = Join-Path $PSScriptRoot 'start.ps1'
$launchCommand = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $startScript + '"'
$vbs = 'CreateObject("WScript.Shell").Run "' + $launchCommand.Replace('"', '""') + '", 0, False'
Set-Content -LiteralPath $launcher -Value $vbs -Encoding Unicode
if (-not (Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 18771 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process -FilePath wscript.exe -ArgumentList ('"' + $launcher + '"') -WindowStyle Hidden
}
Write-Host '请在研读的 AI 设置中选择 Codex 订阅，填写下面的配对码，并勾选记住配对码：'
& $pythonPath $bridgeFile --show-code
Write-Host '已设置 Windows 登录时自动启动。请保留当前文件夹。'
