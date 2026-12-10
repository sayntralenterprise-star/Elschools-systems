$ErrorActionPreference = "Stop"

$repoRoot = "C:\Users\Chris Gadgets Ug\Desktop\elschools"
$nsisTemplate = Join-Path $repoRoot "apps\desktop\src-tauri\target\release\nsis\x64\installer.nsi"
$nsisDir = Split-Path $nsisTemplate -Parent
$makensis = "C:\Users\Chris Gadgets Ug\AppData\Local\tauri\NSIS\makensis.exe"
$stageDir = Join-Path $repoRoot "dist-installers"
$workRoot = Join-Path $repoRoot "apps\desktop\src-tauri\target\release\nsis\editions"

if (-not (Test-Path -LiteralPath $nsisTemplate)) {
  throw "NSIS template not found at $nsisTemplate. Run 'npx tauri build --bundles nsis' first."
}
if (-not (Test-Path -LiteralPath $makensis)) {
  throw "makensis.exe not found at $makensis."
}

New-Item -ItemType Directory -Path $stageDir -Force | Out-Null
New-Item -ItemType Directory -Path $workRoot -Force | Out-Null

$editions = @(
  @{
    Slug = "early_childhood"
    ProductName = "EduManage Pro - Early Childhood"
    BundleId = "ug.emp.earlychildhood"
    OutExe = "EduManage-Pro-Early-Childhood_0.1.0_x64-setup.exe"
  },
  @{
    Slug = "primary"
    ProductName = "EduManage Pro - Primary"
    BundleId = "ug.emp.primary"
    OutExe = "EduManage-Pro-Primary_0.1.0_x64-setup.exe"
  },
  @{
    Slug = "secondary"
    ProductName = "EduManage Pro - Secondary"
    BundleId = "ug.emp.secondary"
    OutExe = "EduManage-Pro-Secondary_0.1.0_x64-setup.exe"
  },
  @{
    Slug = "higher_ed"
    ProductName = "EduManage Pro - Higher Education"
    BundleId = "ug.emp.highered"
    OutExe = "EduManage-Pro-Higher-Education_0.1.0_x64-setup.exe"
  },
  @{
    Slug = "institution_suite"
    ProductName = "EduManage Pro - Institution Suite"
    BundleId = "ug.emp.suite"
    OutExe = "EduManage-Pro-Institution-Suite_0.1.0_x64-setup.exe"
  }
)

$baseTemplate = [System.IO.File]::ReadAllText($nsisTemplate, [System.Text.Encoding]::UTF8)

foreach ($ed in $editions) {
  $edDir = Join-Path $workRoot $ed.Slug
  New-Item -ItemType Directory -Path $edDir -Force | Out-Null

  $lockFile = Join-Path $edDir "edition.lock"
  [System.IO.File]::WriteAllText($lockFile, $ed.Slug, [System.Text.UTF8Encoding]::new($false))

  $outExePath = Join-Path $stageDir $ed.OutExe
  $nsiPath = Join-Path $nsisDir ("installer-" + $ed.Slug + ".nsi")

  $nsi = $baseTemplate
  $nsi = $nsi.Replace('!define PRODUCTNAME "Education Management Platform"', ('!define PRODUCTNAME "' + $ed.ProductName + '"'))
  $nsi = $nsi.Replace('!define BUNDLEID "ug.emp.desktop"', ('!define BUNDLEID "' + $ed.BundleId + '"'))
  $nsi = $nsi.Replace('!define OUTFILE "nsis-output.exe"', ('!define OUTFILE "' + $outExePath + '"'))

  $webViewCopy = '    File /a "/oname=WebView2Loader.dll" "C:\Users\Chris Gadgets Ug\Desktop\elschools\apps\desktop\src-tauri\target\release\WebView2Loader.dll"'
  if (-not $nsi.Contains($webViewCopy)) {
    $webViewCopy = '    File /a "/oname=WebView2Loader.dll" "C:\Users\CHRISG~1\Desktop\ELSCHO~1\apps\desktop\SRC-TA~1\target\release\WebView2Loader.dll"'
  }
  if (-not $nsi.Contains($webViewCopy)) {
    throw "Could not find WebView2Loader.dll install marker in $nsisTemplate"
  }
  $nsi = $nsi.Replace(
    $webViewCopy,
    ($webViewCopy + "`r`n" + '    File "/oname=edition.lock" "' + $lockFile + '"')
  )

  $webViewDelete = '    Delete "$INSTDIR\WebView2Loader.dll"'
  if (-not $nsi.Contains($webViewDelete)) {
    throw "Could not find WebView2Loader.dll uninstall marker in $nsisTemplate"
  }
  $nsi = $nsi.Replace(
    $webViewDelete,
    ($webViewDelete + "`r`n" + '    Delete "$INSTDIR\edition.lock"')
  )

  [System.IO.File]::WriteAllText($nsiPath, $nsi, [System.Text.UTF8Encoding]::new($true))

  Write-Host "Packaging $($ed.ProductName) -> $($ed.OutExe)"
  & $makensis "/V2" $nsiPath
  if ($LASTEXITCODE -ne 0) {
    throw "makensis failed for $($ed.Slug) with exit code $LASTEXITCODE"
  }
}

$oldMono = Join-Path $stageDir "Education Management Platform_0.1.0_x64-setup.exe"
if (Test-Path -LiteralPath $oldMono) {
  Remove-Item -LiteralPath $oldMono -Force
}

Get-ChildItem -LiteralPath $stageDir -Filter "*-setup.exe" | Sort-Object Name | ForEach-Object {
  "$($_.Name) | $($_.Length) bytes | $([math]::Round($_.Length / 1MB, 2)) MB"
}
