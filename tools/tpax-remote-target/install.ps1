param([Parameter(Mandatory=$true)][string]$Extension)
$ErrorActionPreference='Stop'
$cloud=Join-Path $Extension 'kho-gia-cloud.js'
$manifest=Join-Path $Extension 'manifest.json'
$utf8=[Text.UTF8Encoding]::new($false)
$old=[IO.File]::ReadAllText($cloud)
$mf=[IO.File]::ReadAllText($manifest)
if(($mf|ConvertFrom-Json).version -ne '1.35.100'){throw 'Review source version before installing.'}
$anchor="if (job.kind === 'photos_list' || job.kind === 'photos_full')"
if(([regex]::Matches($old,[regex]::Escape($anchor))).Count -ne 1){throw 'Unique source anchor not found.'}
if($old.Contains('function verifyRemoteTarget')){throw 'Already installed.'}
$guard=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'guard.js'))
# Define in the IIFE next to the existing jobs function and call before any operation.
$fn='async function hosoSync(reason) {'
if(([regex]::Matches($old,[regex]::Escape($fn))).Count -ne 1){throw 'Function anchor not found.'}
$new=$old.Replace($fn,$guard+"`r`n  "+$fn)
$new=$new.Replace($anchor,"await verifyRemoteTarget(job,request,auth);`r`n          "+$anchor)
$mf2=[regex]::Replace($mf,'"version"\s*:\s*"1\.35\.100"','"version": "1.35.101"')
if(($mf2|ConvertFrom-Json).version -ne '1.35.101'){throw 'Manifest validation failed.'}
$backup=Join-Path $Extension ('backup-remote-target-'+(Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
Copy-Item -LiteralPath $cloud,$manifest -Destination $backup
[IO.File]::WriteAllText($cloud,$new,$utf8)
[IO.File]::WriteAllText($manifest,$mf2,$utf8)
& node.exe --check $cloud
if($LASTEXITCODE -ne 0){Copy-Item -LiteralPath (Join-Path $backup 'kho-gia-cloud.js') -Destination $cloud -Force;Copy-Item -LiteralPath (Join-Path $backup 'manifest.json') -Destination $manifest -Force;throw 'Syntax check failed; restored extension.'}
Write-Output 'Remote target guard ready; reload extension.'
