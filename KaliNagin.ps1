# Kali Nagin - Reel Recreate Tool (Windows launcher)
# Chalao:  powershell -ExecutionPolicy Bypass -File KaliNagin.ps1
# Pehli baar Install aayega, uske baad hamesha Start / Exit.

$ErrorActionPreference = 'Stop'
$Here = if ($PSCommandPath) { Split-Path -Parent $PSCommandPath } else { (Get-Location).Path }
$Marker = Join-Path $Here '.kali-nagin-installed'
$Version = '2.0'
$LogFile = Join-Path $Here 'kali-nagin-install.log'
$env:Path = "$HOME\.local\bin;$env:Path"

function Show-Banner {
    Clear-Host
    Write-Host ''
    Write-Host '  ██╗  ██╗ █████╗ ██╗     ██╗    ███╗   ██╗ █████╗  ██████╗ ██╗███╗   ██╗' -ForegroundColor Green
    Write-Host '  ██║ ██╔╝██╔══██╗██║     ██║    ████╗  ██║██╔══██╗██╔════╝ ██║████╗  ██║' -ForegroundColor Green
    Write-Host '  █████╔╝ ███████║██║     ██║    ██╔██╗ ██║███████║██║  ███╗██║██╔██╗ ██║' -ForegroundColor DarkGreen
    Write-Host '  ██╔═██╗ ██╔══██║██║     ██║    ██║╚██╗██║██╔══██║██║   ██║██║██║╚██╗██║' -ForegroundColor DarkGreen
    Write-Host '  ██║  ██╗██║  ██║███████╗██║    ██║ ╚████║██║  ██║╚██████╔╝██║██║ ╚████║' -ForegroundColor Yellow
    Write-Host '  ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝╚═╝    ╚═╝  ╚═══╝╚═╝  ╚═╝ ╚═════╝ ╚═╝╚═╝  ╚═══╝' -ForegroundColor Yellow
    Write-Host ''
    Write-Host '              Reel Recreate Tool  |  Instagram @shanir.ai' -ForegroundColor DarkYellow
    Write-Host '              YouTube @JavaGoat9   |  Telegram @shaniraii' -ForegroundColor DarkYellow
    Write-Host ''
}

function Show-Loading {
    $frames = @('|', '/', '-', '\')
    for ($i = 0; $i -lt 12; $i++) {
        Write-Host -NoNewline ("`r  Loading... " + $frames[$i % 4] + '   ')
        Start-Sleep -Milliseconds 90
    }
    Write-Host -NoNewline "`r                     `r"
}

function Get-AppExe {
    $cmd = Get-Command reel-recreate -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    if (Get-Command uv -ErrorAction SilentlyContinue) {
        try {
            $bin = (uv tool dir --bin 2>$null | Select-Object -First 1)
            if ($bin) {
                $exe = Join-Path $bin.Trim() 'reel-recreate.exe'
                if (Test-Path -LiteralPath $exe) { return $exe }
            }
        } catch { }
    }
    return $null
}

function Test-Installed {
    # Sirf isi version ka marker + uv maujood ho tabhi installed maano.
    # Naya ZIP aane par version badlega aur Install/Update phir dikhega.
    if (-not (Get-Command uv -ErrorAction SilentlyContinue)) { return $false }
    if (Test-Path -LiteralPath $Marker) {
        $v = (Get-Content -LiteralPath $Marker -Raw -ErrorAction SilentlyContinue)
        if ($v -and $v.Trim().StartsWith($Version)) { return $true }
    }
    return $false
}

function Invoke-Install {
    Show-Banner
    Write-Host '  Install ho raha hai... thoda time lagega, window band mat karo.' -ForegroundColor Cyan
    Write-Host ''
    $env:REEL_RECREATE_NO_START = '1'
    $installScript = Join-Path $Here 'install.ps1'
    if (Test-Path -LiteralPath $Marker) { Remove-Item -LiteralPath $Marker -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $LogFile) { Remove-Item -LiteralPath $LogFile -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath "$LogFile.err") { Remove-Item -LiteralPath "$LogFile.err" -Force -ErrorAction SilentlyContinue }
    $proc = Start-Process powershell -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$installScript`"") `
        -RedirectStandardOutput $LogFile -RedirectStandardError "$LogFile.err" -PassThru -NoNewWindow
    $frames = @('|', '/', '-', '\')
    $start = Get-Date
    $shown = 0.0
    $frame = 0
    while (-not $proc.HasExited) {
        $elapsed = ((Get-Date) - $start).TotalSeconds
        # Log se asli step pehchano
        $step = 'Installer taiyaar ho raha hai'
        $floor = 3
        try {
            $log = Get-Content -LiteralPath $LogFile -Raw -ErrorAction SilentlyContinue
            if ($log -match '\[3/3\]') { $step = 'FFmpeg setup ho raha hai'; $floor = 78 }
            elseif ($log -match '\[2/3\]') { $step = 'Python aur packages install ho rahe hain'; $floor = 35 }
            elseif ($log -match '\[1/3\]') { $step = 'Installer (uv) aa raha hai'; $floor = 10 }
        } catch { }
        # Smooth progress: step ke floor tak tez, phir dheere 95 tak (100 sirf asli khatm par)
        $target = [Math]::Min(95, $floor + ($elapsed * 0.55))
        if ($shown -lt $target) { $shown = [Math]::Min($target, $shown + 1.6) }
        $pct = [int][Math]::Floor($shown)
        $filled = [int][Math]::Round($pct / 100 * 28)
        $bar = ('█' * $filled).PadRight(28, '░')
        $clock = '{0:mm\:ss}' -f ([TimeSpan]::FromSeconds($elapsed))
        $spin = $frames[$frame % 4]; $frame++
        $line = "  [$bar] $pct%  $spin  $step...  ($clock)"
        Write-Host -NoNewline ("`r" + $line.PadRight(110)) -ForegroundColor Green
        Start-Sleep -Milliseconds 220
        $proc.Refresh()
    }
    $proc.WaitForExit()
    Write-Host -NoNewline ("`r" + (' ' * 110) + "`r")
    # Safalta ke teen saboot: exit code 0, log mein "Install ho gaya", ya marker file.
    $logText = ''
    try { $logText = Get-Content -LiteralPath $LogFile -Raw -ErrorAction SilentlyContinue } catch { }
    $ok = ($proc.ExitCode -eq 0) -or ($logText -match 'Install ho gaya') -or (Test-Path -LiteralPath $Marker)
    if ($ok) {
        Set-Content -LiteralPath $Marker -Value ($Version + ' ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) -Encoding ASCII
        $bar = '█' * 28
        Write-Host "  [$bar] 100%  Install ho gaya!" -ForegroundColor Green
        Write-Host ''
        Start-Sleep -Seconds 1
        return $true
    }
    Write-Host '  Install pura nahi hua. Internet check karke dobara try karo.' -ForegroundColor Red
    Write-Host "  Details is file mein hain: $LogFile" -ForegroundColor DarkGray
    Write-Host ''
    Read-Host '  Enter dabao'
    return $false
}

function Invoke-Start {
    Show-Banner
    if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
        Write-Host '  uv nahi mila. Install dobara chalana padega.' -ForegroundColor Red
        if (Test-Path -LiteralPath $Marker) { Remove-Item -LiteralPath $Marker -Force }
        Start-Sleep -Seconds 2
        return
    }
    Write-Host '  Kali Nagin chal raha hai...' -ForegroundColor Green
    Write-Host '  Browser mein khulega: http://127.0.0.1:8080' -ForegroundColor Cyan
    Write-Host '  Band karne ke liye is window mein Ctrl+C dabao.' -ForegroundColor DarkGray
    Write-Host ''
    # Hamesha ISI folder se chalao taaki nayi Kali Nagin UI hi serve ho,
    # purani installed copy kabhi nahi.
    Push-Location $Here
    try { & uv run --project $Here reel-recreate --port 8080 }
    finally { Pop-Location }
}

# ---- Main menu ----
Show-Banner
Show-Loading
while ($true) {
    Show-Banner
    if (Test-Installed) {
        Write-Host '   [1]  Start' -ForegroundColor Green
        Write-Host '   [2]  Exit' -ForegroundColor Gray
        Write-Host ''
        $choice = Read-Host '  Number likhkar Enter dabao'
        if ($choice -eq '1') { Invoke-Start; break }
        elseif ($choice -eq '2') { break }
        else { Write-Host '  Sirf 1 ya 2 likho.' -ForegroundColor Yellow; Start-Sleep -Seconds 1 }
    } else {
        Write-Host '   [1]  Install' -ForegroundColor Green
        Write-Host '   [2]  Exit' -ForegroundColor Gray
        Write-Host ''
        $choice = Read-Host '  Number likhkar Enter dabao'
        if ($choice -eq '1') {
            if (Invoke-Install) {
                # Install ke baad seedha Start wala menu aayega.
                continue
            }
        }
        elseif ($choice -eq '2') { break }
        else { Write-Host '  Sirf 1 ya 2 likho.' -ForegroundColor Yellow; Start-Sleep -Seconds 1 }
    }
}
Clear-Host
Write-Host 'Kali Nagin band ho gaya. Phir milenge!' -ForegroundColor Green
