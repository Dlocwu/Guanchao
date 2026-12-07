Add-Type -AssemblyName System.Drawing

$size = 1024
$bitmap = [System.Drawing.Bitmap]::new($size, $size)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::Transparent)

$graphics.TranslateTransform(512, 512)
$graphics.RotateTransform(-6)
$graphics.TranslateTransform(-512, -512)

$rect = [System.Drawing.RectangleF]::new(70, 70, 884, 884)
$shape = [System.Drawing.Drawing2D.GraphicsPath]::new()
$radius = 315
$shape.AddArc($rect.Left, $rect.Top, $radius, $radius, 180, 90)
$shape.AddArc($rect.Right - $radius, $rect.Top, $radius, $radius, 270, 90)
$shape.AddArc($rect.Right - $radius, $rect.Bottom - $radius, $radius, $radius, 0, 90)
$shape.AddArc($rect.Left, $rect.Bottom - $radius, $radius, $radius, 90, 90)
$shape.CloseFigure()

$gradient = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    $rect,
    [System.Drawing.ColorTranslator]::FromHtml('#7fbde8'),
    [System.Drawing.ColorTranslator]::FromHtml('#c5e0f5'),
    135
)
$graphics.FillPath($gradient, $shape)

$curve = [System.Drawing.Drawing2D.GraphicsPath]::new()
$curve.AddBezier(215, 690, 360, 565, 600, 600, 820, 630)
$pen = [System.Drawing.Pen]::new([System.Drawing.Color]::White, 56)
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$graphics.DrawPath($pen, $curve)

$output = Join-Path $PSScriptRoot 'guanchao-current-icon-1024.png'
$bitmap.Save($output, [System.Drawing.Imaging.ImageFormat]::Png)
$pen.Dispose()
$curve.Dispose()
$gradient.Dispose()
$shape.Dispose()
$graphics.Dispose()
$bitmap.Dispose()
Write-Output $output
