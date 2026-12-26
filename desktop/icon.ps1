# Build a multi-resolution icon from the same original paths as assets/mark.svg.
param([string] $Target)
Add-Type -AssemblyName System.Drawing
$files = [System.Collections.Generic.List[byte[]]]::new()
$sizes = @(16,24,32,48,64,128,256)
foreach ($w in $sizes) {
    $bitmap = [Drawing.Bitmap]::new($w,$w)
    $g=[Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.ScaleTransform($w/64.0,$w/64.0)
    $base = [Drawing.Drawing2D.GraphicsPath]::new()
    $base.AddArc(0,0,26,26,180,90)
    $base.AddArc(38,0,26,26,270,90)
    $base.AddArc(38,38,26,26,0,90)
    $base.AddArc(0,38,26,26,90,90)
    $base.CloseFigure()
    $orange = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#ff5827'))
    $black = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#131419'))
    $g.FillPath($orange,$base)
    foreach ($coords in @('12,1 47,1 47,11 21,11 16,13 16,31 17,35 21,36 47,36 47,46 13,46 6,43 5,38 5,9 7,4','23,16 33,16 33,25 48,25 48,32 23,32')){
        [Drawing.PointF[]]$poly=foreach($pair in $coords.Split(' ')){
            $x,$y=$pair.Split(',')
            [Drawing.PointF]::new(11+[float]$x-.2125*[float]$y,8+[float]$y)
        }
        $g.FillPolygon($black,$poly)
    }
    $g.FillPolygon([Drawing.Brushes]::White,[Drawing.PointF[]]@(
        [Drawing.PointF]::new(1,31),[Drawing.PointF]::new(26,31),
        [Drawing.PointF]::new(16,35),[Drawing.PointF]::new(1,35)))
    $stream=[IO.MemoryStream]::new()
    $bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
    $files.Add($stream.ToArray())
    $stream.Dispose()
    $orange.Dispose()
    $black.Dispose()
    $g.Dispose()
    $bitmap.Dispose()
    $base.Dispose()
}
$writer=[IO.BinaryWriter]::new([IO.File]::Create($Target))
$writer.Write([uint16]0)
$writer.Write([uint16]1)
$writer.Write([uint16]$sizes.Length)
$offset=6+16*$sizes.Length
for ($i=0;$i -lt $sizes.Length;$i++) {
    [byte]$d=$sizes[$i]%256
    $writer.Write($d)
    $writer.Write($d)
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]32)
    $writer.Write([int]$files[$i].Length)
    $writer.Write([int]$offset)
    $offset+=$files[$i].Length
}
foreach ($bytes in $files){$writer.Write([byte[]]$bytes)}
$writer.Close()
