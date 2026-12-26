# Regenerates games-data.js from games.json for instant offline (file://) auto-loading.
$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$jsonPath = Join-Path $dir "games.json"
$outPath = Join-Path $dir "games-data.js"

$raw = [System.IO.File]::ReadAllText($jsonPath, [System.Text.Encoding]::UTF8)
$null = $raw | ConvertFrom-Json

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$js = "window.__GAMES_DATA__ = " + $raw.Trim() + ";`n"
[System.IO.File]::WriteAllText($outPath, $js, $utf8NoBom)

Write-Host "Updated $outPath from $jsonPath"
