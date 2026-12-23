param([Parameter(Mandatory=$true)][string]$Extension)
$ErrorActionPreference='Stop'
$cloud=Join-Path $Extension 'kho-gia-cloud.js'
$manifest=Join-Path $Extension 'manifest.json'
$utf8=[Text.UTF8Encoding]::new($false)
$old=[IO.File]::ReadAllText($cloud)
$mf=[IO.File]::ReadAllText($manifest)
if(($mf|ConvertFrom-Json).version -ne '1.35.103'){throw 'Review source version before installing.'}
$relay=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'relay.js'))
$anchors=@('async function hosoFetchInTab(scope, fromYmd, toYmd) {',"trang_thai: [''], so_hs: '', bien_xe:",'async function hosoSync(reason) {','await enforceRemotePrereq(job,tabs,request,auth);')
foreach($a in $anchors){if(([regex]::Matches($old,[regex]::Escape($a))).Count -ne 1){throw "Missing unique source anchor: $a"}}
$new=$old.Replace($anchors[0],'async function hosoFetchInTab(scope, fromYmd, toYmd, exactSo) {').Replace($anchors[1],"trang_thai: [''], so_hs: exactSo || '', bien_xe:").Replace($anchors[2],$relay+"`r`n  "+$anchors[2])
$branch=@'
if (job.kind === 'photos_list' && ['zone','case'].includes(job.changes?.tpax_sync_now)) {
            await finish('done',JSON.stringify(await runManualTpaxSync(job,tabs,auth)));
            continue;
          }
          await enforceRemotePrereq(job,tabs,request,auth);
'@
$new=$new.Replace($anchors[3],$branch)
$mf2=[regex]::Replace($mf,'"version"\s*:\s*"1\.35\.103"','"version": "1.35.104"')
if(($mf2|ConvertFrom-Json).version -ne '1.35.104'){throw 'Manifest validation failed.'}
$backup=Join-Path $Extension ('backup-manual-refresh-'+(Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
Copy-Item -LiteralPath $cloud,$manifest -Destination $backup
[IO.File]::WriteAllText($cloud,$new,$utf8)
[IO.File]::WriteAllText($manifest,$mf2,$utf8)
& node.exe --check $cloud
if($LASTEXITCODE -ne 0){Copy-Item -LiteralPath (Join-Path $backup 'kho-gia-cloud.js') -Destination $cloud -Force;Copy-Item -LiteralPath (Join-Path $backup 'manifest.json') -Destination $manifest -Force;throw 'Syntax check failed; restored extension.'}
Write-Output 'Manual refresh installed; reload extension.'
