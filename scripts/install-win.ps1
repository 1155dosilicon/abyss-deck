$ErrorActionPreference = 'Stop'

$RepoDir = Split-Path -Parent $PSScriptRoot
$DistDir = Join-Path $RepoDir 'dist\win-unpacked'
$ExeSrc = Join-Path $DistDir 'Abyss Deck.exe'
$InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\Abyss Deck'
$ExeDst = Join-Path $InstallDir 'Abyss Deck.exe'
$StartMenuDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$DesktopDir = [Environment]::GetFolderPath('Desktop')

if (-not (Test-Path $ExeSrc)) {
  Write-Error "Binario nao encontrado em '$DistDir'. Execute 'npm run build:win' primeiro."
  exit 1
}

# Encerra instancia em execucao antes de substituir arquivos
Get-Process -Name 'Abyss Deck' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 300

Write-Host "Instalando Abyss Deck em $InstallDir ..."
if (Test-Path $InstallDir) {
  Remove-Item -Path $InstallDir -Recurse -Force
}
New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
Copy-Item -Path (Join-Path $DistDir '*') -Destination $InstallDir -Recurse -Force

$WshShell = New-Object -ComObject WScript.Shell
foreach ($lnkDir in @($StartMenuDir, $DesktopDir)) {
  if ($lnkDir -and (Test-Path $lnkDir)) {
    $lnkPath = Join-Path $lnkDir 'Abyss Deck.lnk'
    $sc = $WshShell.CreateShortcut($lnkPath)
    $sc.TargetPath = $ExeDst
    $sc.WorkingDirectory = $InstallDir
    $sc.Description = 'Abyss Deck - Roguelike de cartas em pixel art'
    $sc.IconLocation = "$ExeDst,0"
    $sc.Save()
  }
}

Write-Host "Abyss Deck instalado com sucesso!"
Write-Host "  Pasta:         $InstallDir"
Write-Host "  Menu Iniciar:  $StartMenuDir\Abyss Deck.lnk"
if ($DesktopDir -and (Test-Path $DesktopDir)) {
  Write-Host "  Desktop:       $DesktopDir\Abyss Deck.lnk"
}
Write-Host "  Saves mantidos em %APPDATA%\abyss-deck."
