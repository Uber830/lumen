#Requires -Version 5.1
<#
.SYNOPSIS
Despliega una release de Lumen en el servidor de Windows.

.DESCRIPTION
Copia el backend y el build del frontend a una release, sincroniza las
dependencias, aplica las migraciones pendientes, cambia el enlace current,
reinicia los servicios y comprueba que todo responde. Si la comprobacion
falla, vuelve a la release anterior.

.EXAMPLE
.\deploy.ps1 -Version abc123 -SourceRoot C:\actions-runner\_work\lumen\lumen -DatabaseUrl postgresql://...
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [string]$SourceRoot = (Get-Location).Path,
  [string]$Root = "C:\Lumen",
  [string]$DatabaseUrl = $env:LUMEN_DATABASE_URL,
  [switch]$Baseline,
  [int]$KeepReleases = 3
)

$ErrorActionPreference = "Stop"

$releaseDir = Join-Path $Root "releases\$Version"
$currentLink = Join-Path $Root "current"
$venv = Join-Path $Root "venv"

function Write-Step($message) { Write-Host "==> $message" -ForegroundColor Cyan }
function Write-Fail($message) { Write-Host "FALLO: $message" -ForegroundColor Red }

function Invoke-Sql($sql, $file) {
  if ($file) {
    & psql $DatabaseUrl -v ON_ERROR_STOP=1 -q -f $file
  } else {
    & psql $DatabaseUrl -v ON_ERROR_STOP=1 -q -c $sql
  }
  if ($LASTEXITCODE -ne 0) { throw "psql fallo" }
}

function Copy-Tree($source, $destination, $exclude) {
  New-Item -ItemType Directory -Path $destination -Force | Out-Null
  $robocopyArgs = @($source, $destination, "/MIR", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/R:2", "/W:2")
  if ($exclude) { $robocopyArgs += "/XD"; $robocopyArgs += $exclude }
  & robocopy @robocopyArgs | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy fallo copiando $source" }
}

function Wait-Http($url, $seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) { return $true }
    } catch {
      if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -lt 500) { return $true }
    }
    Start-Sleep -Seconds 2
  }
  return $false
}

Write-Step "Release $Version"

$frontendBuild = Join-Path $SourceRoot "frontend\.output"
if (-not (Test-Path (Join-Path $frontendBuild "server\index.mjs"))) {
  throw "No se encontro frontend\.output\server\index.mjs. El build debe hacerse con NITRO_PRESET=node-server."
}

if (Test-Path (Join-Path $Root "current")) {
  $live = (Get-Item (Join-Path $Root "current")).Target
  if ($live -eq $releaseDir) { throw "La version $Version ya esta desplegada: no se puede reinstalar encima." }
}
if (Test-Path $releaseDir) { Remove-Item $releaseDir -Recurse -Force }
Copy-Tree (Join-Path $SourceRoot "backend") (Join-Path $releaseDir "backend") @("var", ".venv", "__pycache__")
Copy-Tree (Join-Path $SourceRoot "db") (Join-Path $releaseDir "db") @()
Copy-Tree $frontendBuild (Join-Path $releaseDir "frontend\.output") @()

Write-Step "Dependencias"
$env:UV_PROJECT_ENVIRONMENT = $venv
Push-Location (Join-Path $releaseDir "backend")
try {
  uv sync --frozen --no-dev --no-install-project
} finally {
  Pop-Location
}

Write-Step "Migraciones"
if (-not $DatabaseUrl) { throw "Falta -DatabaseUrl (o la variable LUMEN_DATABASE_URL)." }

Invoke-Sql "create table if not exists lumen_schema_migrations (name text primary key, applied_at timestamptz not null default now());"

$files = @()
foreach ($dir in @("db\migrations", "backend\migrations")) {
  $path = Join-Path $releaseDir $dir
  if (Test-Path $path) {
    $files += Get-ChildItem (Join-Path $path "*.sql") | Sort-Object Name | ForEach-Object { $_.FullName }
  }
}

if ($Baseline) {
  Write-Step "Baseline: las migraciones quedan marcadas sin ejecutarse"
  foreach ($file in $files) {
    $name = Split-Path $file -Leaf
    Invoke-Sql ("insert into lumen_schema_migrations (name) values ('" + $name + "') on conflict do nothing;")
  }
} else {
  $applied = @(& psql $DatabaseUrl -t -A -c "select name from lumen_schema_migrations;")
  foreach ($file in $files) {
    $name = Split-Path $file -Leaf
    if ($applied -contains $name) { continue }
    Write-Host "aplicando $name"
    Invoke-Sql "" $file
    Invoke-Sql ("insert into lumen_schema_migrations (name) values ('" + $name + "') on conflict do nothing;")
  }
}

Write-Step "Cambio de release"
$previous = $null
if (Test-Path $currentLink) {
  $previous = (Get-Item $currentLink).Target
  cmd /c rmdir "$currentLink"
}
New-Item -ItemType Junction -Path $currentLink -Target $releaseDir | Out-Null

Write-Step "Servicios"
Restart-Service lumen-api -Force
Restart-Service lumen-web -Force

Write-Step "Comprobacion"
$ok = Wait-Http "http://127.0.0.1:8010/health" 60
$ok = $ok -and (Wait-Http "http://127.0.0.1:8010/ready" 60)
$ok = $ok -and (Wait-Http "http://127.0.0.1:3000/" 60)

if (-not $ok) {
  Write-Fail "La release nueva no responde."
  if ($previous) {
    Write-Step "Vuelve a la release anterior"
    cmd /c rmdir "$currentLink"
    New-Item -ItemType Junction -Path $currentLink -Target $previous | Out-Null
    Restart-Service lumen-api -Force
    Restart-Service lumen-web -Force
  }
  exit 1
}

Write-Step "Limpieza"
Get-ChildItem (Join-Path $Root "releases") -Directory |
  Sort-Object Name -Descending | Select-Object -Skip $KeepReleases |
  ForEach-Object { Write-Host "borrando $($_.Name)"; Remove-Item $_.FullName -Recurse -Force }

Write-Host "Desplegado $Version" -ForegroundColor Green
