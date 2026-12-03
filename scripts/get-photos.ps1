# Downloads the race photos used on the posters (Pexels licence: free for commercial use).
$ErrorActionPreference = 'Continue'
$dir = Join-Path $PSScriptRoot '..\public\photos'
New-Item -ItemType Directory -Force $dir | Out-Null
$photos = @{
  'race-1.jpg' = 'https://images.pexels.com/photos/12801/pexels-photo-12801.jpeg'
  'race-2.jpg' = 'https://images.pexels.com/photos/38041829/pexels-photo-38041829.jpeg'
  'race-3.jpg' = 'https://images.pexels.com/photos/11111684/pexels-photo-11111684.jpeg'
  'race-4.jpg' = 'https://images.pexels.com/photos/13602247/pexels-photo-13602247.jpeg'
}
foreach ($name in $photos.Keys) {
  $out = Join-Path $dir $name
  if (Test-Path $out) { Write-Host "  have $name"; continue }
  try {
    Invoke-WebRequest -Uri ($photos[$name] + '?auto=compress&cs=tinysrgb&w=1600') -OutFile $out -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0' }
    Write-Host "  downloaded $name"
  } catch {
    Write-Warning "  could not download $name - the drawn poster art is used instead"
  }
}