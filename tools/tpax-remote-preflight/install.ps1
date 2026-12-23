param([Parameter(Mandatory=$true)][string]$Extension)
$ErrorActionPreference='Stop'
$cloud=Join-Path $Extension 'kho-gia-cloud.js'
$manifest=Join-Path $Extension 'manifest.json'
$utf8=[Text.UTF8Encoding]::new($false)
$old=[IO.File]::ReadAllText($cloud)
$mf=[IO.File]::ReadAllText($manifest)
if(($mf|ConvertFrom-Json).version -ne '1.35.102'){throw 'Review source version before installing.'}
if($old.Contains('function remotePrereqInTab')){throw 'Already installed.'}
$guard=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'guard.js'))
$fn='async function hosoSync(reason) {'
$anchor='await verifyRemoteTarget(job,request,auth);'
foreach($needle in @($fn,$anchor)){if(([regex]::Matches($old,[regex]::Escape($needle))).Count -ne 1){throw 'Unique anchor not found.'}}
$new=$old.Replace($fn,$guard+"`r`n  "+$fn)
$branch=@'
await verifyRemoteTarget(job,request,auth);
          if (job.kind === 'photos_list' && ['check','savePerson'].includes(job.changes?.remote_prereq)) {
            const mode=job.changes.remote_prereq;
            const result=await runRemotePrereq(job,tabs,request,auth,mode);
            await finish('done',JSON.stringify(result));
            continue;
          }
          await enforceRemotePrereq(job,tabs,request,auth);
'@
$new=$new.Replace($anchor,$branch)
$mf2=[regex]::Replace($mf,'"version"\s*:\s*"1\.35\.102"','"version": "1.35.103"')
if(($mf2|ConvertFrom-Json).version -ne '1.35.103'){throw 'Manifest validation failed.'}
$backup=Join-Path $Extension ('backup-remote-preflight-'+(Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
Copy-Item -LiteralPath $cloud,$manifest -Destination $backup
[IO.File]::WriteAllText($cloud,$new,$utf8)
[IO.File]::WriteAllText($manifest,$mf2,$utf8)
& node.exe --check $cloud
if($LASTEXITCODE -ne 0){Copy-Item -LiteralPath (Join-Path $backup 'kho-gia-cloud.js') -Destination $cloud -Force;Copy-Item -LiteralPath (Join-Path $backup 'manifest.json') -Destination $manifest -Force;throw 'Syntax check failed; restored extension.'}
Write-Output 'Remote preflight ready; reload extension.'
