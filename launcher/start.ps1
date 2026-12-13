# Starts the game on Windows (called by "Start Game (Windows).bat").
# First start without Node.js: downloads the official Node.js into the "runtime" folder.
# Then checks for a newer version of the game (server\update.js) and starts it.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Host.UI.RawUI.WindowTitle = 'Kessler County Land Bank (game running)'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$NodeVersion = 'v26.15.0'
$Sums = @{ 'x64' = '879421a4c4fc4c77a55c8e12ac1e1dadb3c4d4a52292d89d86a853468ba97f53'; 'arm64' = 'bc314197252db356d936f0e3d9c5e6f7fe3440769d1e34360994dae99cbdf32b' }

function Done($msg) { Write-Host ''; Write-Host "  $msg"; Write-Host ''; Read-Host '  Press Enter to close this window' | Out-Null; exit 1 }

function Find-Node {
  $own = Join-Path $root 'runtime\node\node.exe'
  if (Test-Path $own) { return $own }
  $sys = Get-Command node -ErrorAction SilentlyContinue
  if ($sys) {
    try { $v = & $sys.Source -p 'process.versions.node.split(".")[0]' } catch { $v = 0 }
    if ([int]$v -ge 18) { return $sys.Source }
  }
  return $null
}

$node = Find-Node
if (-not $node) {
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
  $name = "node-$NodeVersion-win-$arch"
  Write-Host ''
  Write-Host '  First start: downloading Node.js, which the game needs (about 35 MB).'
  Write-Host '  This happens only once. Please keep this window open.'
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $rt = Join-Path $root 'runtime'
    New-Item -ItemType Directory -Force -Path $rt | Out-Null
    $zip = Join-Path $rt "$name.zip"
    Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/$NodeVersion/$name.zip" -OutFile $zip
    if ((Get-FileHash -Algorithm SHA256 $zip).Hash.ToLower() -ne $Sums[$arch]) { Remove-Item $zip; throw 'the download was damaged' }
    $tmp = Join-Path $rt 'unpack'
    if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
    New-Item -ItemType Directory -Path $tmp | Out-Null
    $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
    if (Test-Path $tar) { & $tar -xf $zip -C $tmp } else { Expand-Archive -Path $zip -DestinationPath $tmp }
    Move-Item (Join-Path $tmp $name) (Join-Path $rt 'node')
    Remove-Item -Recurse -Force $tmp, $zip
  } catch {
    Done "Node.js could not be downloaded ($($_.Exception.Message)). Check the internet connection and try again, or see README.md, ""Installing Node.js""."
  }
  $node = Find-Node
  if (-not $node) { Done 'Node.js could not be set up. Please see README.md, "Installing Node.js".' }
  Write-Host '  Done.'
}

$ErrorActionPreference = 'Continue'
& $node (Join-Path $root 'server\update.js')
& $node (Join-Path $root 'server\main.js')
if ($LASTEXITCODE -eq 3) { Start-Sleep -Seconds 4; exit 0 }
Write-Host ''
Write-Host '  The game has stopped. You can close this window.'
Write-Host ''
Read-Host '  Press Enter to close this window' | Out-Null
