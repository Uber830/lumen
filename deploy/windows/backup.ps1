#Requires -Version 5.1
<#
.SYNOPSIS
Copia de seguridad de la base de datos y de los archivos de Lumen.

.EXAMPLE
.\backup.ps1 -DatabaseUrl postgresql://...
#>
[CmdletBinding()]
param(
  [string]$Root = "C:\Lumen",
  [string]$DatabaseUrl = $env:LUMEN_DATABASE_URL,
  [int]$KeepDays = 14
)

$ErrorActionPreference = "Stop"

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupDir = Join-Path $Root "backups"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

if (-not $DatabaseUrl) { throw "Falta -DatabaseUrl (o la variable LUMEN_DATABASE_URL)." }

$dump = Join-Path $backupDir "lumen-$stamp.dump"
Write-Host "Volcando la base en $dump"
& pg_dump $DatabaseUrl -Fc -f $dump
if ($LASTEXITCODE -ne 0) { throw "pg_dump fallo" }

foreach ($name in @("archivos", "materiales")) {
  $source = Join-Path $Root "data\$name"
  if (-not (Test-Path $source)) { continue }
  $destination = Join-Path $backupDir "data-$name\$stamp"
  New-Item -ItemType Directory -Path $destination -Force | Out-Null
  & robocopy $source $destination /MIR /NFL /NDL /NJH /NJS /NP /R:2 /W:2 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy fallo con $source" }
}

Get-ChildItem $backupDir -Filter "lumen-*.dump" |
  Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
  Remove-Item -Force

Write-Host "Copia de seguridad lista" -ForegroundColor Green
