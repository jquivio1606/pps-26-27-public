# Auditoria automatizada de dependencias (frontend npm + backend Python).
# Uso:
#   powershell -ExecutionPolicy Bypass -File scripts/audit-dependencies.ps1
#   powershell -ExecutionPolicy Bypass -File scripts/audit-dependencies.ps1 -Strict
#
# -Strict: falla (exit 1) si se encuentran vulnerabilidades.
# Por defecto reporta y devuelve exit code != 0 solo ante errores de ejecucion.

param(
  [switch]$Strict
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$failed = $false
$findings = $false

function Write-Section([string]$Title) {
  Write-Host ""
  Write-Host "=== $Title ===" -ForegroundColor Cyan
}

function Invoke-Checked([string]$Name, [scriptblock]$Command) {
  try {
    & $Command
    if ($LASTEXITCODE -ne 0) {
      $script:findings = $true
      Write-Host "[$Name] vulnerabilidades/avisos detectados (exit $LASTEXITCODE)." -ForegroundColor Yellow
      if ($Strict) { $script:failed = $true }
    } else {
      Write-Host "[$Name] OK." -ForegroundColor Green
    }
  } catch {
    $script:failed = $true
    Write-Host "[$Name] ERROR: $($_.Exception.Message)" -ForegroundColor Red
  }
}

# --- Frontend (npm) ---
Write-Section "Frontend (npm audit)"
if (Test-Path "frontend/package-lock.json") {
  Invoke-Checked "npm-audit" {
    Push-Location frontend
    try {
      # Audita dependencias declaradas en el lockfile (no requiere instalar node_modules).
      $npm = if (Get-Command npm.cmd -ErrorAction SilentlyContinue) { "npm.cmd" } else { "npm" }
      & $npm audit --package-lock-only
    } finally {
      Pop-Location
    }
  }
} else {
  Write-Host "No se encontro frontend/package-lock.json; se omite npm audit." -ForegroundColor Yellow
}

# --- Python (pip-audit) ---
Write-Section "Python (pip-audit)"
$python = if (Get-Command python -ErrorAction SilentlyContinue) { "python" } else { $null }
if (-not $python) {
  $failed = $true
  Write-Host "Python no encontrado en PATH." -ForegroundColor Red
} else {
  # Asegura pip-audit disponible.
  & $python -m pip_audit --version *> $null
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Instalando pip-audit..." -ForegroundColor DarkGray
    & $python -m pip install --quiet pip-audit
    if ($LASTEXITCODE -ne 0) { throw "No se pudo instalar pip-audit." }
  }

  $reqs = @(
    "backend/requirements.txt",
    "backend/requirements-dev.txt",
    "e2e/requirements.txt",
    "stress/requirements.txt"
  )

  foreach ($req in $reqs) {
    if (Test-Path $req) {
      Invoke-Checked "pip-audit:$req" {
        & $python -m pip_audit -r $req --progress-spinner off
      }
    } else {
      Write-Host "No existe $req; se omite." -ForegroundColor DarkGray
    }
  }
}

Write-Host ""
if ($failed) {
  Write-Host "Resultado: FALLÓ (vulnerabilidades en modo estricto o errores de ejecucion)." -ForegroundColor Red
  exit 1
}
if ($findings) {
  Write-Host "Resultado: se detectaron vulnerabilidades/avisos. Revisa el reporte anterior." -ForegroundColor Yellow
  exit 0
}
Write-Host "Resultado: sin vulnerabilidades detectadas." -ForegroundColor Green
exit 0
