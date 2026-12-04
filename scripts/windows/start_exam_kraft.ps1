$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $RepoRoot

Write-Host "=== Exam-Kraft Windows Docker Launcher ===" -ForegroundColor Cyan

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error "Docker Desktop is not installed or not on PATH. Install from https://www.docker.com/products/docker-desktop/"
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker Desktop is not running. Please start Docker Desktop and re-run."
}

$LanIp = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.InterfaceAlias -notlike "*vEthernet*"
} | Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $LanIp) { $LanIp = "localhost" }

$EnvFile = Join-Path $RepoRoot ".env.lan"
if (-not (Test-Path $EnvFile)) {
    $SecretKey = -join ((1..64) | ForEach-Object { "{0:x}" -f (Get-Random -Maximum 16) })
    $PgPass = -join ((1..24) | ForEach-Object { "{0:x}" -f (Get-Random -Maximum 16) })
    @"
SECRET_KEY=$SecretKey
POSTGRES_PASSWORD=$PgPass
PUBLIC_HOST=$LanIp
HTTP_BIND=0.0.0.0
HTTP_PORT=80
HTTPS_ENABLED=0
LAN_MODE=1
CSRF_TRUSTED_ORIGINS=http://localhost,http://127.0.0.1,http://$LanIp
"@ | Set-Content -Path $EnvFile -Encoding ASCII
    Write-Host "[ok] Generated .env.lan for host IP: $LanIp" -ForegroundColor Green
}

Write-Host "[..] Building and starting Exam-Kraft containers..." -ForegroundColor Yellow
docker compose -f docker-compose.yml -f docker-compose.lan.yml --env-file $EnvFile up -d --build
docker compose -f docker-compose.yml -f docker-compose.lan.yml --env-file $EnvFile exec -T backend python manage.py seed_demo_data

Write-Host ""
Write-Host "Exam-Kraft is LIVE!" -ForegroundColor Green
Write-Host "  Local URL : http://localhost/"
Write-Host "  LAN URL   : http://$LanIp/"
Write-Host "  Firewall  : netsh advfirewall firewall add rule name=`"Exam-Kraft HTTP`" dir=in action=allow protocol=TCP localport=80"
Write-Host ""
Start-Process "http://localhost/"
