Add-Type -AssemblyName System.Drawing

$width = 800
$height = 800
$bitmap = New-Object System.Drawing.Bitmap($width, $height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#102C3C'))

$teal = [System.Drawing.ColorTranslator]::FromHtml('#24B9A8')
$white = [System.Drawing.ColorTranslator]::FromHtml('#F8FAFC')
$navy = [System.Drawing.ColorTranslator]::FromHtml('#102C3C')
$accentBrush = New-Object System.Drawing.SolidBrush($teal)
$whiteBrush = New-Object System.Drawing.SolidBrush($white)
$navyBrush = New-Object System.Drawing.SolidBrush($navy)

$graphics.FillEllipse($accentBrush, 220, 96, 360, 360)

$markFont = New-Object System.Drawing.Font('Arial', 170, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$markFormat = New-Object System.Drawing.StringFormat
$markFormat.Alignment = [System.Drawing.StringAlignment]::Center
$markFormat.LineAlignment = [System.Drawing.StringAlignment]::Center
$graphics.DrawString('P+', $markFont, $navyBrush, (New-Object System.Drawing.RectangleF(220, 96, 360, 360)), $markFormat)

$nameFont = New-Object System.Drawing.Font('Arial', 58, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$nameFormat = New-Object System.Drawing.StringFormat
$nameFormat.Alignment = [System.Drawing.StringAlignment]::Center
$graphics.DrawString('Proposta Clara', $nameFont, $whiteBrush, (New-Object System.Drawing.RectangleF(45, 510, 710, 80)), $nameFormat)

$tagFont = New-Object System.Drawing.Font('Arial', 26, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$tagFormat = New-Object System.Drawing.StringFormat
$tagFormat.Alignment = [System.Drawing.StringAlignment]::Center
$graphics.DrawString('Propostas profissionais, sem complicação', $tagFont, $accentBrush, (New-Object System.Drawing.RectangleF(35, 620, 730, 45)), $tagFormat)

$bitmap.Save((Resolve-Path (Join-Path $PSScriptRoot '..')).Path + '\commercial\brand\proposta-clara-product.png', [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
