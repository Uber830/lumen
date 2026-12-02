#Requires -Version 5.1
#Requires -RunAsAdministrator
<#
.SYNOPSIS
Prepara el servidor de Windows para Lumen.

.DESCRIPTION
Deja listo lo que no cambia entre despliegues: los directorios, los dos
servicios de WinSW, el App Pool y el sitio de IIS con el web.config de este
directorio, la tarea programada de las copias de seguridad y, si se pide, la
entrada de hosts que hace que el dominio resuelva en local.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File deploy/windows/install.ps1 -Domain lumen.example.edu.co -CertificateThumbprint ABC123...
#>
[CmdletBinding()]
param(
  [string]$Root = "C:\Lumen",
  [string]$SiteName = "Lumen",
  [string]$AppPoolName = "lumen",
  [string]$Domain = "",
  [string]$CertificateThumbprint = "",
  [switch]$AddHostsEntry,
  [switch]$SkipBackupTask
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$serviceDir = Join-Path $Root "service"
$logDir = Join-Path $Root "logs"
$dataDir = Join-Path $Root "data"
$wwwDir = Join-Path $Root "www"
$backupDir = Join-Path $Root "backups"
$venv = Join-Path $Root "venv"
$winswUrl = "https://github.com/winsw/winsw/releases/download/v2.12.0/WinSW-x64.exe"

function Write-Step($message) {
  Write-Host "==> $message" -ForegroundColor Cyan
}

Write-Step "Directorios en $Root"
foreach ($dir in @($Root, $serviceDir, $logDir, $dataDir, $wwwDir, $backupDir,
                 (Join-Path $dataDir "archivos"), (Join-Path $dataDir "materiales"),
                 (Join-Path $Root "releases"))) {
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
}

Write-Step "uv (gestor de Python)"
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
  Write-Host "uv no esta: se instala" -ForegroundColor Yellow
  Invoke-RestMethod "https://astral.sh/uv/install.ps1" | Invoke-Expression
  $env:Path = "$env:USERPROFILE\.local\bin;$env:Path"
}
uv --version
$venv = Join-Path $Root "venv"
if (-not (Test-Path (Join-Path $venv "Scripts\python.exe"))) {
  Write-Step "Entorno de Python del backend"
  uv venv --python 3.12 $venv
}

Write-Step "Node.js"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js no esta instalado. Instala Node 24 LTS y vuelve a correr este script."
}
node --version

Write-Step "psql (cliente de PostgreSQL)"
$psql = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psql) {
  $candidate = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
                 Sort-Object FullName -Descending | Select-Object -First 1
  if ($candidate) { $psql = $candidate }
}
if (-not $psql) {
  throw "No se encuentra psql. Instala PostgreSQL 16 y agrega su carpeta bin al PATH."
}
Write-Host $psql.Source

Write-Step "Servicios de WinSW"
$services = @("lumen-api", "lumen-web")
foreach ($name in $services) {
  $exe = Join-Path $serviceDir "$name.exe"
  $xml = Join-Path $serviceDir "$name.xml"
  Copy-Item (Join-Path $PSScriptRoot "$name.xml") $xml -Force
  if (-not (Test-Path $exe)) {
    Invoke-WebRequest $winswUrl -OutFile $exe
  }
  & $exe stop 2>$null | Out-Null
  & $exe uninstall 2>$null | Out-Null
  & $exe install
  & $exe start
  Write-Host "servicio $name instalado"
}

Write-Step "Sitio de IIS"
Import-Module WebAdministration
if (-not (Get-WebGlobalModule -List *ApplicationRequestRouting*)) {
  Write-Host "ARR no esta instalado: instalalo desde https://www.iis.net/downloads/microsoft/application-request-routing" -ForegroundColor Yellow
}
appcmd set config /section:system.webServer/proxy /enabled:"True" /commit:apphost | Out-Null

if (-not (Test-Path (Join-Path $wwwDir "web.config"))) {
  Copy-Item (Join-Path $PSScriptRoot "web.config") (Join-Path $wwwDir "web.config") -Force
}

if (-not (Get-WebAppPool -Name $AppPoolName -ErrorAction SilentlyContinue)) {
  New-WebAppPool -Name $AppPoolName | Out-Null
}
Set-ItemProperty IIS:\AppPools\$AppPoolName -Name managedRuntimeVersion -Value ""
Set-ItemProperty IIS:\AppPools\$AppPoolName -Name startMode -Value "AlwaysRunning"
Set-ItemProperty IIS:\AppPools\$AppPoolName -Name idleTimeout -Value 0
Set-ItemProperty IIS:\AppPools\$AppPoolName -Name recycling.periodicRestart.time -Value "00:00:00"

if (-not (Get-Website -Name $SiteName -ErrorAction SilentlyContinue)) {
  New-Website -Name $SiteName -PhysicalPath $wwwDir -Port 80 -ApplicationPool $AppPoolName | Out-Null
}
if ($CertificateThumbprint) {
  $cert = Get-ChildItem Cert:\LocalMachine\My | Where-Object { $_.Thumbprint -eq $CertificateThumbprint }
  if (-not $cert) { throw "El certificado $CertificateThumbprint no esta en el almacen de la maquina." }
  if (-not (Get-Website -Name $SiteName | Get-WebBinding | Where-Object { $_.protocol -eq "https" })) {
    New-WebBinding -Name $SiteName -Protocol https -Port 443 -CertificateThumbprint $CertificateThumbprint | Out-Null
  }
}
New-Item -ItemType Directory -Path "C:\inetpub\log\Lumen" -Force | Out-Null
Set-ItemProperty "IIS:\Sites\$SiteName" -Name logFile.directory -Value "C:\inetpub\log\Lumen"

Write-Step "Copia de seguridad"
if (-not $SkipBackupTask) {
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument
    "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $PSScriptRoot "backup.ps1")`" -Root `"$Root`""
  $trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
  Register-ScheduledTask -TaskName "Lumen-Backup" -Action $action -Trigger $trigger `
    -Description "Copia de seguridad de la base y de los archivos de Lumen." `
    -RunLevel Highest -Force | Out-Null
  Write-Host "tarea Lumen-Backup registrada (3:00)"
}

if ($AddHostsEntry -and $Domain) {
  $hosts = "$env:SystemRoot\System32\drivers\etc\hosts"
  if (-not (Select-String -Path $hosts -Pattern ([regex]::Escape($Domain)) -Quiet)) {
    Add-Content -Path $hosts -Value "127.0.0.1  $Domain"
    Write-Host "entrada de hosts agregada: $Domain"
  }
}

Write-Step "Listo"
Write-Host "Falta copiar el .env: Copy-Item `"$PSScriptRoot\env.production.example`" `"$Root\.env`" y completar los valores."
Write-Host "Y el primer despliegue: .\deploy\windows\deploy.ps1 -Version <sha> -DatabaseUrl <url>"
