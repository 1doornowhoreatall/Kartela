<#
.SYNOPSIS
  Brings up (or tears down) the throwaway local stack used by the Kartela
  core-journey Playwright E2E tests: postgres:16 + redis containers on
  unique ports, prisma migrations, demo seed, backend (port 4007) and the
  Next.js dev server (port 3017).

.DESCRIPTION
  Mirrors scripts/perf-baseline.sh but for the UI journey tests and with
  names/ports that do not clash with the perf stack or other agents:
  containers kartela-e2e-pg / kartela-e2e-redis, PG 5447, Redis 6387,
  backend 4007, frontend 3017. Safe to re-run; runtime logs land in
  tests/e2e/.local/.

.PARAMETER Down
  Stop the backend/frontend processes and remove the containers.

.EXAMPLE
  pwsh -File scripts/e2e-local-stack.ps1        # bring the stack up
  pwsh -File scripts/e2e-local-stack.ps1 -Down  # tear it down
#>
param(
    [switch]$Down,
    [int]$PgPort = 5447,
    [int]$RedisPort = 6387,
    [int]$BackendPort = 4000,
    [int]$FrontendPort = 3017
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot
$LocalDir = Join-Path $RepoRoot 'tests/e2e/.local'
New-Item -ItemType Directory -Force -Path $LocalDir | Out-Null

function Stop-Stack {
    foreach ($name in 'backend', 'frontend') {
        $pidFile = Join-Path $LocalDir "$name.pid"
        if (Test-Path $pidFile) {
            $procId = Get-Content $pidFile
            Get-Process -Id $procId -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
            Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
        }
    }
    # next dev spawns child node processes; clean up stragglers on our port.
    Get-NetTCPConnection -LocalPort $FrontendPort -State Listen -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    docker rm -f kartela-e2e-pg kartela-e2e-redis 2>$null | Out-Null
    Write-Host 'E2E stack stopped.'
}

if ($Down) { Stop-Stack; exit 0 }

Write-Host 'Starting postgres + redis (kartela-e2e-*)...'
docker run -d --name kartela-e2e-pg -e POSTGRES_PASSWORD=e2e_local_password -e POSTGRES_DB=kartela_e2e -p "${PgPort}:5432" postgres:16-alpine | Out-Null
docker run -d --name kartela-e2e-redis -p "${RedisPort}:6379" redis:7-alpine | Out-Null

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    docker exec kartela-e2e-pg pg_isready -U postgres 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 1
}
if (-not $ready) { throw 'postgres did not become ready' }

$env:DATABASE_URL = "postgresql://postgres:e2e_local_password@localhost:$PgPort/kartela_e2e?schema=public"

Write-Host 'Applying migrations...'
& backend\node_modules\.bin\prisma.cmd migrate deploy --schema=prisma/schema.prisma

Write-Host 'Seeding demo accounts...'
npm run seed --prefix backend

Write-Host "Starting backend on :$BackendPort..."
$env:PORT = "$BackendPort"
$env:NODE_ENV = 'development'
$env:REDIS_URL = "redis://localhost:$RedisPort"
$env:REDIS_HOST = 'localhost'
$env:REDIS_PORT = "$RedisPort"
$env:REDIS_PASSWORD = ''
$env:JWT_SECRET = 'e2e-local-jwt-secret-change-me'
$env:REFRESH_JWT_SECRET = 'e2e-local-refresh-secret'
$env:ADMIN_JWT_SECRET = 'e2e-local-admin-secret'
$env:PRESCRIPTION_SIGNING_KEY = 'e2e-local-prescription-key'
$env:MFA_ENCRYPTION_KEY = 'e2e-local-mfa-key-32bytes-long'
$env:FRONTEND_ORIGIN = "http://localhost:$FrontendPort"
$env:APP_DOMAIN = 'localhost'
$env:RATE_LIMIT_GENERAL_MAX = '100000'
$env:RATE_LIMIT_AUTH_MAX = '1000'
$backend = Start-Process -FilePath node -ArgumentList 'backend/dist/main.js' -WorkingDirectory $RepoRoot -RedirectStandardOutput "$LocalDir/backend.log" -RedirectStandardError "$LocalDir/backend.err.log" -PassThru -WindowStyle Hidden
$backend.Id | Out-File "$LocalDir/backend.pid"
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
    try {
        $r = Invoke-WebRequest -Uri "http://localhost:$BackendPort/api/v1/health/ready" -UseBasicParsing -TimeoutSec 3
        if ($r.StatusCode -eq 200) { $ready = $true; break }
    } catch { Start-Sleep -Seconds 1 }
}
if (-not $ready) { Get-Content "$LocalDir/backend.err.log" -Tail 20; throw 'backend did not become ready' }

Write-Host "Starting frontend dev server on :$FrontendPort..."
$env:NEXT_PUBLIC_API_URL = "http://localhost:$BackendPort/api/v1"
$env:NEXT_TELEMETRY_DISABLED = '1'
$frontend = Start-Process -FilePath 'frontend\node_modules\.bin\next.cmd' -ArgumentList 'dev', '-p', "$FrontendPort" -WorkingDirectory (Join-Path $RepoRoot 'frontend') -RedirectStandardOutput "$LocalDir/frontend.log" -RedirectStandardError "$LocalDir/frontend.err.log" -PassThru -WindowStyle Hidden
$frontend.Id | Out-File "$LocalDir/frontend.pid"
$ready = $false
for ($i = 0; $i -lt 90; $i++) {
    try {
        $r = Invoke-WebRequest -Uri "http://localhost:$FrontendPort/login" -UseBasicParsing -TimeoutSec 5
        if ($r.StatusCode -eq 200) { $ready = $true; break }
    } catch { Start-Sleep -Seconds 2 }
}
if (-not $ready) { Get-Content "$LocalDir/frontend.err.log" -Tail 20; throw 'frontend did not become ready' }

Write-Host "E2E stack ready: frontend http://localhost:$FrontendPort, backend http://localhost:$BackendPort/api/v1"
Write-Host 'Run the journeys: npm run test:e2e:local'
Write-Host 'Tear down:       pwsh -File scripts/e2e-local-stack.ps1 -Down'
