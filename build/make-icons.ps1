# Draws the tray and app icons: a pointer on a rounded tile, blue when on and gray when off.
# Writes multi-size .ico files with PNG frames (supported since Windows Vista).
param([string]$OutDir = (Join-Path $PSScriptRoot 'icons'))
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force $OutDir | Out-Null

function New-Frame([int]$size, [string]$fill) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.Clear([System.Drawing.Color]::Transparent)
    $r = [single]($size * 0.22)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $w = [single]($size - 1)
    $path.AddArc(0, 0, $r * 2, $r * 2, 180, 90)
    $path.AddArc($w - $r * 2, 0, $r * 2, $r * 2, 270, 90)
    $path.AddArc($w - $r * 2, $w - $r * 2, $r * 2, $r * 2, 0, 90)
    $path.AddArc(0, $w - $r * 2, $r * 2, $r * 2, 90, 90)
    $path.CloseFigure()
    $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($fill))), $path)
    # Mouse pointer arrow, in unit coordinates scaled to the tile.
    $pts = @(@(0.30, 0.18), @(0.30, 0.80), @(0.45, 0.65), @(0.56, 0.86), @(0.66, 0.81), @(0.55, 0.61), @(0.76, 0.61))
    $poly = $pts | ForEach-Object { New-Object System.Drawing.PointF ([single]($_[0] * $size)), ([single]($_[1] * $size)) }
    $g.FillPolygon([System.Drawing.Brushes]::White, [System.Drawing.PointF[]]$poly)
    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    return , $ms.ToArray()
}

function Write-Ico([string]$file, [string]$fill) {
    $sizes = 16, 20, 24, 32, 48, 256
    $frames = $sizes | ForEach-Object { , (New-Frame $_ $fill) }
    $out = New-Object System.IO.MemoryStream
    $bw = New-Object System.IO.BinaryWriter $out
    $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$sizes.Count)
    $offset = 6 + 16 * $sizes.Count
    for ($i = 0; $i -lt $sizes.Count; $i++) {
        $s = $sizes[$i]; $len = $frames[$i].Length
        $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s }))); $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
        $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([uint16]1); $bw.Write([uint16]32)
        $bw.Write([uint32]$len); $bw.Write([uint32]$offset)
        $offset += $len
    }
    foreach ($f in $frames) { $bw.Write($f) }
    $bw.Flush()
    [System.IO.File]::WriteAllBytes($file, $out.ToArray())
}

Write-Ico (Join-Path $OutDir 'clickly.ico') '#2f6fd6'
Write-Ico (Join-Path $OutDir 'clickly-off.ico') '#8a8984'
Write-Host "Icons written to $OutDir"
