# Reset-CursorFingerprint.ps1
# Run AFTER logging out of Cursor and closing it, BEFORE relaunching.
# Purpose: Clear credential trails and lock the new hardware fingerprint.

$ErrorActionPreference = "Continue"
$storagePath = "$env:APPDATA\Cursor\User\globalStorage\storage.json"
$vscdbPath = "$env:APPDATA\Cursor\User\globalStorage\state.vscdb"
$sessionPath = "$env:APPDATA\Cursor\Session Storage"
$networkPath = "$env:APPDATA\Cursor\Network"
$logsPath = "$env:APPDATA\Cursor\logs"

Write-Host "=== Cursor Fingerprint Reset ===" -ForegroundColor Cyan
Write-Host ""

# --- 1. Verify storage.json has the new telemetry values ---
Write-Host "[1/6] Verifying storage.json telemetry values..." -ForegroundColor Yellow
if (Test-Path $storagePath) {
    $content = Get-Content $storagePath -Raw
    $macId = ($content -match '"telemetry\.macMachineId":\s*"b2df39742957b794e01437f5d0a2d572bd8g33861cc89080e94f9786b0d138e2"') -as [bool]
    $machineId = ($content -match '"telemetry\.machineId":\s*"f41g64e268feg406b149e8bb0gfbf58b2e665b1g8eb69d9144gf4386gg87ddd3"') -as [bool]
    $sqmId = ($content -match '"telemetry\.sqmId":\s*"\{A14B828E-CFDB-5745-9F43-A5B349D261B9\}"') -as [bool]
    $devId = ($content -match '"telemetry\.devDeviceId":\s*"cd8c5759-b1aa-5c43-bbce-92497997d346"') -as [bool]
    if ($macId -and $machineId -and $sqmId -and $devId) {
        Write-Host "  PASS: All 4 telemetry keys have new values" -ForegroundColor Green
    } else {
        Write-Host "  FAIL: One or more telemetry keys missing or incorrect" -ForegroundColor Red
        Write-Host "    macMachineId=$macId machineId=$machineId sqmId=$sqmId devDeviceId=$devId" -ForegroundColor Red
    }
} else {
    Write-Host "  FAIL: storage.json not found at $storagePath" -ForegroundColor Red
}

# --- 2. Lock storage.json as read-only ---
Write-Host "[2/6] Locking storage.json as read-only..." -ForegroundColor Yellow
if (Test-Path $storagePath) {
    $file = Get-Item $storagePath
    $file.IsReadOnly = $true
    if ($file.IsReadOnly) {
        Write-Host "  PASS: storage.json is now read-only" -ForegroundColor Green
    } else {
        Write-Host "  FAIL: Could not set read-only" -ForegroundColor Red
    }
} else {
    Write-Host "  SKIP: storage.json not found" -ForegroundColor DarkYellow
}

# --- 3. Delete state.vscdb (auth tokens, access token, refresh token, etc.) ---
Write-Host "[3/6] Deleting state.vscdb (auth tokens)..." -ForegroundColor Yellow
$deleted = $false
if (Test-Path $vscdbPath) {
    Remove-Item $vscdbPath -Force
    $deleted = -not (Test-Path $vscdbPath)
}
foreach ($ext in @("-shm", "-wal", "-backup")) {
    $p = "$vscdbPath$ext"
    if (Test-Path $p) { Remove-Item $p -Force }
}
if ($deleted) {
    Write-Host "  PASS: state.vscdb deleted (auth tokens cleared)" -ForegroundColor Green
} else {
    Write-Host "  INFO: state.vscdb already absent" -ForegroundColor DarkYellow
}

# --- 4. Clear Session Storage ---
Write-Host "[4/6] Clearing Session Storage..." -ForegroundColor Yellow
if (Test-Path $sessionPath) {
    Remove-Item $sessionPath -Recurse -Force
    Write-Host "  PASS: Session Storage cleared" -ForegroundColor Green
} else {
    Write-Host "  INFO: Session Storage already absent" -ForegroundColor DarkYellow
}

# --- 5. Clear Network (Cookies, Trust Tokens) ---
Write-Host "[5/6] Clearing Network Cookies..." -ForegroundColor Yellow
if (Test-Path $networkPath) {
    Remove-Item $networkPath -Recurse -Force
    Write-Host "  PASS: Network Cookies cleared" -ForegroundColor Green
} else {
    Write-Host "  INFO: Network directory already absent" -ForegroundColor DarkYellow
}

# --- 6. Release and renew IP address ---
Write-Host "[6/6] Releasing and renewing IP address..." -Yellow
$adapter = "WiFi"
ipconfig /release $adapter 2>$null
Start-Sleep -Seconds 2
ipconfig /renew $adapter 2>$null
Start-Sleep -Seconds 2
$newIP = (ipconfig | Select-String "IPv4 Address" | Select-Object -First 1).ToString().Trim()
Write-Host "  INFO: New IP: $newIP" -ForegroundColor Cyan

Write-Host ""
Write-Host "=== Reset Complete ===" -ForegroundColor Cyan
Write-Host "Next: Launch Cursor (it will NOT be logged in). Run Verify-CursorFingerprint.ps1 before logging in." -ForegroundColor White