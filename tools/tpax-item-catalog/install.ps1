param([Parameter(Mandatory=$true)][string]$Extension)
$ErrorActionPreference='Stop'
$cloud=Join-Path $Extension 'kho-gia-cloud.js'
$manifest=Join-Path $Extension 'manifest.json'
$utf8=[Text.UTF8Encoding]::new($false)
$old=[IO.File]::ReadAllText($cloud)
$mf=[IO.File]::ReadAllText($manifest)
if(($mf|ConvertFrom-Json).version -ne '1.35.99'){throw 'Review source version before installing.'}
$anchor='async function hosoSync(reason) {'
$sync='await chrome.storage.local.set({ [HOSO_HASHES]: next });'
$job="if (job.kind === 'tt_catalog') {"
foreach($a in @($anchor,$sync,$job)){if(([regex]::Matches($old,[regex]::Escape($a))).Count -ne 1){throw 'Unique source anchor not found.'}}
if($old.Contains('function readItemCatalogInTab')){throw 'Already installed.'}
$relay=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'relay.js'))
$new=$old.Replace($anchor,$relay+"`r`n  "+$anchor)
$new=$new.Replace($sync,$sync+"`r`n      await syncItemCatalog(tabs,auth).catch(()=>{});")
$new=$new.Replace($job,$job+"`r`n            await syncItemCatalog(tabs,auth,true).catch(()=>{});")
$mf2=[regex]::Replace($mf,'"version"\s*:\s*"1\.35\.99"','"version": "1.35.100"')
if(($mf2|ConvertFrom-Json).version -ne '1.35.100'){throw 'Manifest validation failed.'}
$backup=Join-Path $Extension ('backup-item-catalog-'+(Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
Copy-Item -LiteralPath $cloud,$manifest -Destination $backup
[IO.File]::WriteAllText($cloud,$new,$utf8)
[IO.File]::WriteAllText($manifest,$mf2,$utf8)
& node.exe --check $cloud
if($LASTEXITCODE -ne 0){Copy-Item -LiteralPath (Join-Path $backup 'kho-gia-cloud.js') -Destination $cloud -Force;Copy-Item -LiteralPath (Join-Path $backup 'manifest.json') -Destination $manifest -Force;throw 'Syntax check failed; restored extension.'}
Write-Output 'TPAX master item catalog ready; reload extension.'
