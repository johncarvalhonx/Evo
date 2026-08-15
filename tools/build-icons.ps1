# Gera todo o conjunto de icones do EVO a partir dos SVG mestres.
#
#   pwsh tools/build-icons.ps1
#
# Etapas:
#   1. rasteriza icon.svg e icon-small.svg em 1024px (Edge/Chrome headless);
#   2. roda `tauri icon` para o conjunto PNG/icns;
#   3. remonta o .ico do Windows com arte diferente por faixa de tamanho.
#
# O passo 3 existe porque o `tauri icon` gera o .ico reduzindo uma arte so, e
# a 16px o gradiente vira uma cor media, os tracos finos somem e as duas
# metades do arco viram uma mancha.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$raiz = Split-Path $PSScriptRoot -Parent
$tauri = Join-Path $raiz 'src-tauri'
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) "evo-icons-$PID"
New-Item -ItemType Directory -Path $tmp -Force | Out-Null

function Find-Browser {
  $candidatos = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
  )
  $achado = $candidatos | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $achado) { throw "Edge ou Chrome sao necessarios para rasterizar o SVG." }
  return $achado
}

function Render-Svg([string]$svg, [string]$destino, [int]$size) {
  # Um HTML minimo fixa a dimensao: SVG sozinho herda a margem do body.
  $html = Join-Path $tmp ("render-" + [System.IO.Path]::GetFileNameWithoutExtension($svg) + ".html")
  $uri = "file:///" + ($svg -replace '\\', '/')
  @"
<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:transparent}
img{display:block;width:${size}px;height:${size}px}
</style></head><body><img src="$uri"></body></html>
"@ | Set-Content -Path $html -Encoding UTF8

  if (Test-Path $destino) { [System.IO.File]::Delete($destino) }
  & (Find-Browser) --headless=new --disable-gpu --hide-scrollbars `
    --allow-file-access-from-files --force-device-scale-factor=1 `
    --default-background-color=00000000 --window-size=$size,$size `
    --screenshot="$destino" ("file:///" + ($html -replace '\\', '/')) 2>&1 | Out-Null

  $limite = (Get-Date).AddSeconds(30)
  while (-not (Test-Path $destino) -and (Get-Date) -lt $limite) { Start-Sleep -Milliseconds 250 }
  if (-not (Test-Path $destino)) { throw "falha ao rasterizar $svg" }
}

function Resize-Png([System.Drawing.Image]$src, [int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.PixelOffsetMode = 'HighQuality'
  $g.SmoothingMode = 'HighQuality'
  $g.CompositingQuality = 'HighQuality'
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $size, $size)))
  $g.Dispose()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $bytes = $ms.ToArray()
  $ms.Dispose()
  return , [byte[]]$bytes
}

function Build-Ico([string]$mainPng, [string]$smallPng, [string]$outIco) {
  $main = [System.Drawing.Image]::FromFile($mainPng)
  $small = [System.Drawing.Image]::FromFile($smallPng)

  $tamanhos = @(16, 20, 24, 32, 48, 64, 128, 256)
  $pequenos = @(16, 20, 24)

  # Lista tipada: PowerShell achata array de arrays e o .ico sairia vazio.
  $imagens = New-Object 'System.Collections.Generic.List[byte[]]'
  foreach ($size in $tamanhos) {
    $fonte = if ($pequenos -contains $size) { $small } else { $main }
    $imagens.Add((Resize-Png $fonte $size))
  }
  $main.Dispose(); $small.Dispose()

  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter($ms)

  # ICONDIR
  $bw.Write([uint16]0)                # reservado
  $bw.Write([uint16]1)                # tipo: 1 = icone
  $bw.Write([uint16]$tamanhos.Count)

  $offset = 6 + (16 * $tamanhos.Count)
  for ($i = 0; $i -lt $tamanhos.Count; $i++) {
    $len = $imagens[$i].Length
    # 256 e gravado como 0 no campo de um byte.
    $dim = if ($tamanhos[$i] -ge 256) { 0 } else { $tamanhos[$i] }
    $bw.Write([byte]$dim)             # largura
    $bw.Write([byte]$dim)             # altura
    $bw.Write([byte]0)                # cores da paleta
    $bw.Write([byte]0)                # reservado
    $bw.Write([uint16]1)              # planos
    $bw.Write([uint16]32)             # bits por pixel
    $bw.Write([uint32]$len)
    $bw.Write([uint32]$offset)
    $offset += $len
  }
  foreach ($arr in $imagens) { $bw.Write($arr, 0, $arr.Length) }

  $bw.Flush()
  $final = $ms.ToArray()
  $bw.Dispose(); $ms.Dispose()

  $esperado = 6 + (16 * $tamanhos.Count)
  foreach ($img in $imagens) { $esperado += $img.Length }
  if ($final.Length -ne $esperado) {
    throw "ico inconsistente: gravou $($final.Length), esperava $esperado"
  }

  [System.IO.File]::WriteAllBytes($outIco, $final)
  Write-Host "  .ico: $([math]::Round($final.Length / 1KB, 1)) KB, $($tamanhos -join ', ')"
}

try {
  Write-Host "1/3 rasterizando os SVG"
  $mainPng = Join-Path $tmp 'main.png'
  $smallPng = Join-Path $tmp 'small.png'
  Render-Svg (Join-Path $tauri 'icon.svg') $mainPng 1024
  Render-Svg (Join-Path $tauri 'icon-small.svg') $smallPng 1024
  Copy-Item $mainPng (Join-Path $tauri 'app-icon.png') -Force

  Write-Host "2/3 gerando o conjunto com tauri icon"
  Push-Location $raiz
  npx tauri icon src-tauri/app-icon.png | Out-Null
  Pop-Location
  # App so desktop: os conjuntos mobile do tauri icon nao servem para nada.
  Get-ChildItem (Join-Path $tauri 'icons') -Directory |
    ForEach-Object { Remove-Item $_.FullName -Recurse -Force }

  Write-Host "3/3 remontando o .ico multi-resolucao"
  Build-Ico $mainPng $smallPng (Join-Path $tauri 'icons\icon.ico')

  Write-Host "pronto."
}
finally {
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
