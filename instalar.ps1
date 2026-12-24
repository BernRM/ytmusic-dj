# Instala o YT Music (Pear Desktop) com o DJ, o vinil e o tema. Pode rodar de novo quando quiser.
# Uso: botão direito > Executar com PowerShell, ou: powershell -ExecutionPolicy Bypass -File instalar.ps1
$ErrorActionPreference = 'Stop'
$versao = '3.12.1'  # as mudanças foram feitas para esta versão
$app = "$HOME\scoop\apps\pear-desktop\current"
$config = "$env:APPDATA\YouTube Music\config.json"

function Invoke-Checked([string]$oque, [scriptblock]$acao) {
    Write-Host "-> $oque" -ForegroundColor Cyan
    & $acao
    if ($LASTEXITCODE) { throw "Falhou: $oque" }
}

if (-not (Get-Command scoop -ErrorAction Ignore)) {
    Write-Host 'Falta o Scoop, o instalador de programas usado aqui. Instale por https://scoop.sh e rode este arquivo de novo.' -ForegroundColor Yellow
    exit 1
}
if (Get-Process 'YouTube Music' -ErrorAction Ignore) {
    Write-Host 'Feche o YT Music e rode este arquivo de novo.' -ForegroundColor Yellow
    exit 1
}

if (-not (Test-Path "$app\YouTube Music.exe")) {
    if (-not (Get-Command git -ErrorAction Ignore)) { Invoke-Checked 'Git (o Scoop precisa dele)' { scoop install git } }
    if (-not (Test-Path "$HOME\scoop\buckets\extras")) { Invoke-Checked 'Lista de programas extras' { scoop bucket add extras } }
    Invoke-Checked "YT Music $versao" { scoop install "extras/pear-desktop@$versao" }
}
if (-not (Get-Command ffplay -ErrorAction Ignore)) { Invoke-Checked 'ffmpeg (toca a voz do DJ)' { scoop install ffmpeg } }
if (-not (Get-Command python -ErrorAction Ignore) -or -not (python --version 2>$null)) { Invoke-Checked 'Python' { scoop install python } }

$py = "$PSScriptRoot\.venv\Scripts\python.exe"
if (-not (Test-Path $py)) { Invoke-Checked 'Ambiente do DJ' { python -m venv "$PSScriptRoot\.venv" } }
Invoke-Checked 'Voz do DJ' { & $py -m pip install --quiet --disable-pip-version-check -r "$PSScriptRoot\app\requirements.txt" }

if (-not (Test-Path $config)) {
    Write-Host '-> Abrindo o YT Music pela primeira vez para criar a configuração' -ForegroundColor Cyan
    $p = Start-Process "$app\YouTube Music.exe" -PassThru
    for ($i = 0; $i -lt 60 -and -not (Test-Path $config); $i++) { Start-Sleep 1 }
    Start-Sleep 5
    [void]$p.CloseMainWindow(); Start-Sleep 3
    Get-Process 'YouTube Music' -ErrorAction Ignore | Stop-Process -Force
    if (-not (Test-Path $config)) { throw 'O YT Music não criou a configuração.' }
}
Invoke-Checked 'Configuração' { & $py -X utf8 "$PSScriptRoot\app\configurar.py" }
Invoke-Checked 'DJ, vinil e transições' { & $py -X utf8 "$PSScriptRoot\app\aplicar-mods.py" }

Start-Process "$app\YouTube Music.exe"
Write-Host "`nPronto! Falta só o que depende de você:" -ForegroundColor Green
Write-Host '  1. Entre na sua conta do YouTube Music.'
Write-Host '  2. Permita o DJ na janela que vai aparecer.'
Write-Host '  3. No menu Plugins > Scrobbler, conecte seu Last.fm (o DJ aprende seu gosto por ele) e reabra o app.'
