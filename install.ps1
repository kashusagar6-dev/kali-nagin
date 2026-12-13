# Kali Nagin - Reel Recreate Tool, for Windows. Installs everything it needs for this user only.
# Behtar tareeka: KaliNagin.ps1 chalao (banner + Install/Start menu milega).
# Seedha install:  powershell -ExecutionPolicy Bypass -File install.ps1
# Based on Reel-Recreate by Vineet (MIT License).
& {
    $ErrorActionPreference = 'Stop'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $here = if ($PSCommandPath) { Split-Path -Parent $PSCommandPath }
    $source = if ($env:REEL_RECREATE_SOURCE) { $env:REEL_RECREATE_SOURCE } elseif ($here -and (Test-Path -LiteralPath (Join-Path $here 'pyproject.toml'))) { $here } else { 'https://github.com/kashusagar6-dev/kali-nagin/archive/refs/heads/main.zip' }
    function Assert-Ok($what) { if ($LASTEXITCODE) { throw "$what pura nahi hua. Internet check karke wahi command dobara chalao." } }

    Write-Host ''
    Write-Host '  KALI NAGIN - Reel Recreate Tool' -ForegroundColor Green
    Write-Host '  Install ho raha hai...' -ForegroundColor Cyan
    Write-Host ''

    $env:Path = "$HOME\.local\bin;$env:Path"
    if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
        Write-Host '  [1/3] Installer (uv) aa raha hai...'
        powershell -NoProfile -ExecutionPolicy Bypass -Command 'irm https://astral.sh/uv/install.ps1 | iex' | Out-Null
        Assert-Ok 'uv'
    }
    Write-Host '  [2/3] Kali Nagin install ho raha hai...'
    uv tool install --quiet --force --upgrade --reinstall-package reel-recreate --refresh-package reel-recreate --python 3.13 $source
    Assert-Ok 'Kali Nagin'
    if (-not $env:UV_NO_MODIFY_PATH) { uv tool update-shell --quiet }
    $app = Join-Path (uv tool dir --bin) 'reel-recreate.exe'
    Write-Host '  [3/3] FFmpeg setup ho raha hai...'
    & $app setup | Out-Null
    Assert-Ok 'FFmpeg'

    if ($here) {
        Set-Content -LiteralPath (Join-Path $here '.kali-nagin-installed') -Value ('2.0 ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) -Encoding ASCII
    }
    Write-Host ''
    Write-Host '  Install ho gaya! Agli baar KaliNagin.ps1 chalao, seedha Start aayega.' -ForegroundColor Green
    Write-Host ''
    if (-not $env:REEL_RECREATE_NO_START) { & $app }
}
