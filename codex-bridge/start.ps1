$ErrorActionPreference = 'Stop'
$bridgeFile = Join-Path $PSScriptRoot 'bridge.py'
$codexPath = (Get-Command codex -ErrorAction Stop).Source
$pythonPath = (Get-Command python -ErrorAction Stop).Source
$env:YANDU_CODEX = $codexPath
& $pythonPath $bridgeFile
