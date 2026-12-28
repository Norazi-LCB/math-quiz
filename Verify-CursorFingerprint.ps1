# Verify-CursorFingerprint.ps1
# Run AFTER launching Cursor but BEFORE logging in.
# Purpose: Confirm the new fingerprint is active and no credential trails remain.

$ErrorActionPreference = "Continue"
$storagePath = "$env:APPDATA\Cursor\User\globalStorage\storage.json"
$vscdbPath = "$env:APPDATA\Cursor\User\globalStorage\state.vscdb"
$logsPath = "$env:APPDATA\Cursor\logs"

Write-Host "=== Cursor Fingerprint Verification ===" -ForegroundColor Cyan
Write-Host ""

# --- 1. Verify storage.json has new telemetry values ---
Write-Host "[1/4] Checking storage.json telemetry values..." -ForegroundColor Yellow
if (Test-Path $storagePath) {
    $content = Get-Content $storagePath -Raw
    $macId = $content -match '"telemetry\.macMachineId":\s*"b2df39742957b794e01437f5d0a2d572bd8g33861cc89080e94f9786b0d138e2"'
    $machineId = $content -match '"telemetry\.machineId":\s*"f41g64e268feg406b149e8bb0gfbf58b2e665b1g8eb69d9144gf4386gg87ddd3"'
    $sqmId = $content -match '"telemetry\.sqmId":\s*"\{A14B828E-CFDB-5745-9F43-A5B349D261B9\}"'
    $devId = $content -match '"telemetry\.devDeviceId":\s*"cd8c5759-b1aa-5c43-bbce-92497997d346"'
    if ($macId -and $machineId -and $sqmId -and $devId) {
        Write-Host "  PASS: All 4 telemetry keys have new values" -ForegroundColor Green
    } else {
        Write-Host "  FAIL: macMachineId=$macId machineId=$machineId sqmId=$sqmId devDeviceId=$devId" -ForegroundColor Red
    }
    $ro = (Get-Item $storagePath).IsReadOnly
    Write-Host "  INFO: storage.json read-only = $ro" -ForegroundColor $(if ($ro) { "Green" } else { "Red" })
} else {
    Write-Host "  FAIL: storage.json not found" -ForegroundColor Red
}

# --- 2. Check state.vscdb for credential trails ---
Write-Host "[2/4] Checking state.vscdb for credential trails..." -ForegroundColor Yellow
if (Test-Path $vscdbPath) {
    $dbContent = Get-Content $vscdbPath -Raw -ErrorAction SilentlyContinue
    $hasToken = $dbContent -match "accessToken|refreshToken|claudeKey|cachedEmail|stripe"
    if ($hasToken) {
        Write-Host "  WARN: Credential patterns found in state.vscdb" -ForegroundColor Red
    } else {
        Write-Host "  PASS: No credential patterns in state.vscdb" -ForegroundColor Green
    }
} else {
    Write-Host "  INFO: state.vscdb not yet created (fresh start)" -ForegroundColor DarkYellow
}

# --- 3. Check latest log for machineId usage ---
Write-Host "[3/4] Checking latest log for machineId usage..." -ForegroundColor Yellow
if (Test-Path $logsPath) {
    $latestLog = Get-ChildItem $logsPath -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $mainLog = Join-Path $latestLog.FullName "main.log"
    if (Test-Path $mainLog) {
        $logContent = Get-Content $mainLog -Raw -ErrorAction SilentlyContinue
        $usesNewId = $logContent -match "f41g64e268feg406b149e8bb0gfbf58b2e665b1g8eb69d9144gf4386gg87ddd3"
        $triesOldId = $logContent -match "e30f53d157edf395a038d7aa9feae47a1d554a0f7da58c8033fe3275ff76ccc2"
        $permError = $logContent -match "NoPermissions|EPERM"
        if ($usesNewId) {
            Write-Host "  PASS: New machineId is being read by Cursor" -ForegroundColor Green
        } else {
            Write-Host "  INFO: New machineId not yet seen in logs" -ForegroundColor DarkYellow
        }
        if ($permError) {
            Write-Host "  INFO: Read-only lock is holding (storage.json write blocked)" -ForegroundColor Green
        }
    } else {
        Write-Host "  INFO: main.log not found in latest log dir" -ForegroundColor DarkYellow
    }
} else {
    Write-Host "  INFO: logs directory not found" -ForegroundColor DarkYellow
}

# --- 4. Check IP address ---
Write-Host "[4/4] Checking IP address..." -ForegroundColor Yellow
$ip = (ipconfig | Select-String "IPv4 Address" | Select-Object -First 1).ToString().Trim()
Write-Host "  INFO: Current IP: $ip" -ForegroundColor Cyan

Write-Host ""
Write-Host "=== Verification Complete ===" -ForegroundColor Cyan
Write-Host "If all PASS: Safe to log in to Cursor." -ForegroundColor White
Write-Host "If any FAIL: Re-run Reset-CursorFingerprint.ps1 and try again." -ForegroundColor White