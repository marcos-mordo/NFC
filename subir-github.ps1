# ============================================================================
#  Script de subida a GitHub — NFC Transporte
#
#  USO:
#    Click derecho sobre este archivo → "Ejecutar con PowerShell"
#    O en una PowerShell: cd S:\Proyectos\NFC; .\subir-github.ps1
#
#  Lo que hace:
#    1. Verifica que gh y git están instalados.
#    2. Te autentica en GitHub abriendo el navegador.
#    3. Crea el repo PRIVADO con el nombre que elijas.
#    4. Sube todo el código.
#    5. Te da la URL del repo creado.
#
#  Si algo falla a mitad, vuelve a ejecutarlo: detecta lo que ya está hecho
#  y continúa donde se quedó.
# ============================================================================

$ErrorActionPreference = "Stop"

# Cambiar a la carpeta del proyecto
Set-Location -Path $PSScriptRoot

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  NFC Transporte — subida a GitHub" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# ---- 1. Verificar herramientas ----
$ghPath = "C:\Program Files\GitHub CLI\gh.exe"
if (-not (Test-Path $ghPath)) {
    # Intentar también el gh global
    try { $ghPath = (Get-Command gh).Source } catch {
        Write-Host "❌ gh CLI no encontrado. Ejecuta:" -ForegroundColor Red
        Write-Host "   winget install --id GitHub.cli" -ForegroundColor Yellow
        exit 1
    }
}
Write-Host "✅ gh CLI: $ghPath" -ForegroundColor Green

try { $gitVersion = git --version } catch {
    Write-Host "❌ git no encontrado" -ForegroundColor Red
    exit 1
}
Write-Host "✅ $gitVersion" -ForegroundColor Green

# ---- 2. Verificar que estamos en un repo git con un commit ----
if (-not (Test-Path ".git")) {
    Write-Host "❌ No hay repositorio git en $PSScriptRoot" -ForegroundColor Red
    exit 1
}
$commitCount = git rev-list --count HEAD 2>$null
if (-not $commitCount -or [int]$commitCount -lt 1) {
    Write-Host "❌ Sin commits en el repo. Hacer commit primero." -ForegroundColor Red
    exit 1
}
Write-Host "✅ Repo git con $commitCount commit(s)" -ForegroundColor Green

# ---- 3. Autenticar gh ----
Write-Host ""
Write-Host "→ Verificando autenticación en GitHub..." -ForegroundColor Cyan
$authOk = $false
try {
    & $ghPath auth status 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $authOk = $true }
} catch {}

if (-not $authOk) {
    Write-Host ""
    Write-Host "⚠ No estás autenticado en GitHub. Vamos a hacerlo." -ForegroundColor Yellow
    Write-Host "  Sigue las instrucciones:" -ForegroundColor Yellow
    Write-Host "    • Cuando pregunte 'Where do you use GitHub?' → elige GitHub.com" -ForegroundColor Gray
    Write-Host "    • Cuando pregunte protocolo → elige HTTPS" -ForegroundColor Gray
    Write-Host "    • Cuando pregunte autenticación → elige 'Login with a web browser'" -ForegroundColor Gray
    Write-Host "    • Copia el código de un solo uso que aparece y pégalo en el navegador" -ForegroundColor Gray
    Write-Host ""
    & $ghPath auth login --hostname github.com --web --git-protocol https
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Login fallido. Reintenta el script." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "✅ Ya autenticado en GitHub" -ForegroundColor Green
}

# ---- 4. Obtener username ----
$ghUser = (& $ghPath api user --jq .login 2>$null)
if (-not $ghUser) {
    Write-Host "❌ No pude obtener tu username de GitHub" -ForegroundColor Red
    exit 1
}
Write-Host "✅ Autenticado como: $ghUser" -ForegroundColor Green

# ---- 5. Nombre del repo ----
Write-Host ""
$defaultName = "nfc-transporte-elpuerto"
$repoName = Read-Host "Nombre del repo (Enter para usar '$defaultName')"
if ([string]::IsNullOrWhiteSpace($repoName)) { $repoName = $defaultName }

# ---- 6. Comprobar si el repo ya existe ----
$repoExists = $false
& $ghPath repo view "$ghUser/$repoName" 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { $repoExists = $true }

if ($repoExists) {
    Write-Host "⚠ El repo '$ghUser/$repoName' ya existe en GitHub." -ForegroundColor Yellow
    $confirm = Read-Host "¿Reusar y hacer push igualmente? (s/N)"
    if ($confirm -ne 's' -and $confirm -ne 'S') {
        Write-Host "Cancelado por el usuario." -ForegroundColor Yellow
        exit 0
    }
    # Asegurar remote
    $remoteUrl = "https://github.com/$ghUser/$repoName.git"
    $currentRemote = git remote get-url origin 2>$null
    if (-not $currentRemote) {
        git remote add origin $remoteUrl
        Write-Host "✅ Remote 'origin' añadido: $remoteUrl" -ForegroundColor Green
    } elseif ($currentRemote -ne $remoteUrl) {
        git remote set-url origin $remoteUrl
        Write-Host "✅ Remote 'origin' actualizado a: $remoteUrl" -ForegroundColor Green
    }
} else {
    Write-Host ""
    Write-Host "→ Creando repo PRIVADO en GitHub..." -ForegroundColor Cyan
    & $ghPath repo create $repoName `
        --private `
        --description "Plataforma NFC transporte urbano - El Puerto de Santa Maria" `
        --source=. `
        --remote=origin
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Falló la creación del repo" -ForegroundColor Red
        exit 1
    }
    Write-Host "✅ Repo creado en GitHub" -ForegroundColor Green
}

# ---- 7. Push ----
Write-Host ""
Write-Host "→ Subiendo código (puede tardar 30-60s)..." -ForegroundColor Cyan
git push -u origin main 2>&1 | ForEach-Object { Write-Host $_ }
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Push falló. Posibles causas:" -ForegroundColor Red
    Write-Host "  - Conflicto con un commit remoto" -ForegroundColor Yellow
    Write-Host "  - Credenciales caducadas (vuelve a ejecutar el script)" -ForegroundColor Yellow
    exit 1
}

# ---- 8. Resumen final ----
$repoUrl = "https://github.com/$ghUser/$repoName"
Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  ✅ COMPLETADO" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Repo:      $repoUrl" -ForegroundColor White
Write-Host "  Estado:    🔒 Privado" -ForegroundColor White
Write-Host "  Archivos:  $(git ls-files | Measure-Object -Line | Select-Object -ExpandProperty Lines)" -ForegroundColor White
Write-Host "  Commits:   $(git rev-list --count HEAD)" -ForegroundColor White
Write-Host ""
Write-Host "  Abrir en navegador:" -ForegroundColor Cyan
Write-Host "    & '$ghPath' repo view --web" -ForegroundColor Gray
Write-Host ""
Write-Host "  Siguiente paso recomendado:" -ForegroundColor Cyan
Write-Host "    1. Lee docs/EMPIEZA_AQUI.md" -ForegroundColor Gray
Write-Host "    2. Habilita Dependabot Alerts en Settings → Security" -ForegroundColor Gray
Write-Host "    3. Añade rama protection en Settings → Branches" -ForegroundColor Gray
Write-Host ""
