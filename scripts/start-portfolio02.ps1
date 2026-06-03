$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$port = 4181
$hostName = "127.0.0.1"
$npmPath = "C:\nvm4w\nodejs\npm.cmd"
$logDir = Join-Path $projectRoot "logs"
$stdoutLog = Join-Path $logDir "portfolio02-next.out.log"
$stderrLog = Join-Path $logDir "portfolio02-next.err.log"

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$listener = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue |
  Where-Object { $_.State -eq "Listen" } |
  Select-Object -First 1

if ($listener) {
  Add-Content -Path $stdoutLog -Value "$(Get-Date -Format s) Already listening on http://${hostName}:$port/"
  exit 0
}

if (-not (Test-Path $npmPath)) {
  $npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if (-not $npmCommand) {
    Add-Content -Path $stderrLog -Value "$(Get-Date -Format s) npm.cmd was not found."
    exit 1
  }
  $npmPath = $npmCommand.Source
}

Start-Process `
  -FilePath $npmPath `
  -ArgumentList @("run", "dev", "--", "-p", "$port", "-H", $hostName) `
  -WorkingDirectory $projectRoot `
  -WindowStyle Hidden `
  -RedirectStandardOutput $stdoutLog `
  -RedirectStandardError $stderrLog

Add-Content -Path $stdoutLog -Value "$(Get-Date -Format s) Started portfolio02 at http://${hostName}:$port/"
