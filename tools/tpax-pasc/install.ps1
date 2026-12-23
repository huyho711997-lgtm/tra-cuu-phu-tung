# Run locally on the verified intermediary. No credentials leave the machine.
param([Parameter(Mandatory=$true)][string]$Extension)
$ErrorActionPreference='Stop'
$local=Join-Path $env:LOCALAPPDATA 'TASCO-WebPush'
$manifest=Join-Path $Extension 'manifest.json'
$cloud=Join-Path $Extension 'kho-gia-cloud.js'
$utf8=[Text.UTF8Encoding]::new($false)
$old=[IO.File]::ReadAllText($cloud)
$mf=[IO.File]::ReadAllText($manifest)
$parsed=$mf | ConvertFrom-Json
if($parsed.version -ne '1.35.98'){throw 'Extension version changed; review installer before applying.'}
$anchor='await chrome.storage.local.set({ [HOSO_HASHES]: next });'
if(([regex]::Matches($old,[regex]::Escape($anchor))).Count -ne 1){throw 'Sync anchor differs.'}
if($old.Contains('tpax-pasc/v1')){throw 'Already patched.'}
$path=Join-Path $local 'tpax-pasc-key.txt'
if(Test-Path -LiteralPath $path){$key=[IO.File]::ReadAllText($path).Trim()}else{
  $bytes=New-Object byte[] 32
  $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
  try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
  $key=([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant()
  [IO.File]::WriteAllText($path,$key,$utf8)
}
if($key -notmatch '^[a-f0-9]{64}$'){throw 'Invalid pairing key.'}
$hook=@'
      // TPAX PASC: chỉ gửi trạng thái sau lần đồng bộ thành công. Không gửi token/ảnh/chi tiết hồ sơ.
      try {
        const noticeRows = rows.map(r => {
          const v = hosoRow(r, nowIso);
          const pending = v.trang_thai.normalize('NFC').toLowerCase() === 'chờ duyệt pasc';
          return {so:v.so_hs,pending,...(pending?{plate:v.bien_xe,garage:v.gara}:{})};
        });
        await fetch('http://127.0.0.1:48766/tpax-pasc/v1', {
          method:'POST', headers:{'Content-Type':'application/json',Authorization:'Bearer __PAIR_KEY__'},
          body:JSON.stringify({scope:String(cfg.scope||'ZONE')+':'+Math.max(30,Number(cfg.days)||365),at:Date.now(),total:rows.length,rows:noticeRows}),
          redirect:'error',signal:AbortSignal.timeout(6000)
        });
      } catch (_) { /* thông báo không bao giờ chặn luồng đồng bộ */ }
'@
$hook=$hook.Replace('__PAIR_KEY__',$key)
$updated=$old.Replace($anchor,$anchor+"`r`n"+$hook)
# Keep existing manifest formatting and permissions; add only exact loopback port, bump version.
if(([regex]::Matches($mf,'"http://127\.0\.0\.1:48765/\*"')).Count -ne 1){throw 'Manifest loopback anchor differs.'}
$mf2=$mf.Replace('"http://127.0.0.1:48765/*"','"http://127.0.0.1:48765/*", "http://127.0.0.1:48766/*"')
$mf2=[regex]::Replace($mf2,'"version"\s*:\s*"1\.35\.98"','"version": "1.35.99"')
if(($mf2|ConvertFrom-Json).version -ne '1.35.99'){throw 'Manifest version validation failed.'}
$backup=Join-Path $Extension ('backup-pasc-'+(Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
Copy-Item -LiteralPath $cloud,$manifest -Destination $backup
[IO.File]::WriteAllText($cloud,$updated,$utf8)
[IO.File]::WriteAllText($manifest,$mf2,$utf8)
& node.exe --check $cloud
if($LASTEXITCODE -ne 0){Copy-Item -LiteralPath (Join-Path $backup 'kho-gia-cloud.js') -Destination $cloud -Force;Copy-Item -LiteralPath (Join-Path $backup 'manifest.json') -Destination $manifest -Force;throw 'Syntax check failed; restored extension.'}
Write-Output 'PASC extension patch is ready. Reload extension.'
