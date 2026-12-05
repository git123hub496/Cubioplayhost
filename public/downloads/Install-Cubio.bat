@echo off
set "SELF=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t = Get-Content -LiteralPath $env:SELF -Raw; iex $t.Substring($t.LastIndexOf('#PS#') + 4)"
if errorlevel 1 pause
exit /b
#PS#
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$site = 'https://cubioplay.com/'
$dir = Join-Path $env:LOCALAPPDATA 'Cubio'
$links = @((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Cubio.lnk'), (Join-Path ([Environment]::GetFolderPath('Programs')) 'Cubio.lnk'))
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Cubio'
function Tell($text) { [Windows.Forms.MessageBox]::Show($text, 'Cubio Setup', 'OK', 'Information') | Out-Null }

try {
    if ([Windows.Forms.MessageBox]::Show('Install Cubio on this PC?', 'Cubio Setup', 'YesNo', 'Question') -ne 'Yes') { exit 0 }

    $browser = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
        "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $browser) { throw 'Microsoft Edge or Google Chrome is needed.' }
    New-Item -ItemType Directory -Force $dir | Out-Null

    # Use the site's favicon as the app icon
    $icon = Join-Path $dir 'cubio.ico'
    try {
        $found = @()
        $html = (Invoke-WebRequest $site -UseBasicParsing).Content
        foreach ($tag in [regex]::Matches($html, '<link\b[^>]*>', 'IgnoreCase')) {
            if ($tag.Value -match 'rel\s*=\s*["''][^"'']*icon' -and $tag.Value -match 'href\s*=\s*["'']([^"'']+)["'']') {
                $found += (New-Object Uri([Uri]$site, $matches[1])).AbsoluteUri
            }
        }
        $found += "${site}favicon.ico"
        $saved = $false
        foreach ($address in $found) {
            try {
                $raw = Join-Path $dir 'favicon.tmp'
                Invoke-WebRequest $address -UseBasicParsing -OutFile $raw
                $bytes = [IO.File]::ReadAllBytes($raw)
                if ($bytes.Length -gt 4 -and $bytes[0] -eq 0 -and $bytes[1] -eq 0 -and $bytes[2] -eq 1) {
                    [IO.File]::WriteAllBytes($icon, $bytes)       # already an .ico
                } else {
                    $source = [Drawing.Image]::FromFile($raw)     # PNG etc: wrap as .ico
                    $small = New-Object Drawing.Bitmap($source, 256, 256)
                    $png = New-Object IO.MemoryStream
                    $small.Save($png, [Drawing.Imaging.ImageFormat]::Png)
                    $source.Dispose(); $small.Dispose()
                    $out = New-Object IO.MemoryStream
                    $w = New-Object IO.BinaryWriter($out)
                    $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]1)
                    $w.Write([byte[]](0, 0, 0, 0)); $w.Write([uint16]1); $w.Write([uint16]32)
                    $w.Write([uint32]$png.Length); $w.Write([uint32]22); $w.Write($png.ToArray())
                    [IO.File]::WriteAllBytes($icon, $out.ToArray())
                }
                $saved = $true
                break
            } catch {}
        }
        Remove-Item (Join-Path $dir 'favicon.tmp') -ErrorAction SilentlyContinue
        if (-not $saved) { throw 'no icon' }
    } catch { $icon = $null }

    $shell = New-Object -ComObject WScript.Shell
    foreach ($path in $links) {
        $link = $shell.CreateShortcut($path)
        $link.TargetPath = $browser
        # own profile: Cubio gets its own resizable window and remembers its size
        $link.Arguments = "--app=$site --user-data-dir=`"$dir\profile`" --window-size=1280,800 --no-first-run --no-default-browser-check"
        if ($icon) { $link.IconLocation = "$icon,0" }
        $link.Description = 'Cubio'
        $link.Save()
    }

    # Uninstaller, listed in Settings > Apps
    $remove = @"
Remove-Item -LiteralPath '$($links[0].Replace("'", "''"))', '$($links[1].Replace("'", "''"))' -ErrorAction SilentlyContinue
Remove-Item -LiteralPath '$($key.Replace("'", "''"))' -Recurse -ErrorAction SilentlyContinue
Remove-Item -LiteralPath '$($dir.Replace("'", "''"))' -Recurse -Force -ErrorAction SilentlyContinue
"@
    Set-Content (Join-Path $dir 'uninstall.ps1') $remove -Encoding UTF8
    New-Item $key -Force | Out-Null
    Set-ItemProperty $key DisplayName 'Cubio'
    Set-ItemProperty $key DisplayVersion '1.0'
    Set-ItemProperty $key Publisher 'Cubio'
    if ($icon) { Set-ItemProperty $key DisplayIcon $icon }
    Set-ItemProperty $key UninstallString "powershell -NoProfile -ExecutionPolicy Bypass -File `"$dir\uninstall.ps1`""

    $note = if ($icon) { '' } else { "`n`nThe icon could not be downloaded. Run setup again later to retry." }
    Tell "Cubio is installed. You will find it on your desktop and in the Start menu.$note"
    Start-Process $links[0]
} catch {
    Tell "Setup failed: $($_.Exception.Message)"
    exit 1
}
