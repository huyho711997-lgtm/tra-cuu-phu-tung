# Cai dat "May chuyen bieu mau Office -> PDF" cho app Tasco tren Windows. Chay 1 lan, co the chay lai de cap nhat.
# Dung: mo PowerShell, dan lenh:
#   irm https://raw.githubusercontent.com/huyho711997-lgtm/tra-cuu-phu-tung/main/tools/doc-converter/cai-dat.ps1 | iex
# (Khong dung dau tieng Viet trong thong bao de console Windows khong bi loi font.)

$ErrorActionPreference = 'Stop'
$Dir   = 'C:\tasco-doc-converter'
$Task  = 'TascoDocConverter'
$Port  = 8788
$Https = 8443
$Url   = 'https://raw.githubusercontent.com/huyho711997-lgtm/tra-cuu-phu-tung/main/tools/doc-converter/server.js'

function Say($m)  { Write-Host ''; Write-Host "==> $m" -ForegroundColor Cyan }
function Ok($m)   { Write-Host "    OK: $m" -ForegroundColor Green }
function Warn($m) { Write-Host "    CHU Y: $m" -ForegroundColor Yellow }
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Find-Soffice {
  foreach ($base in @($env:ProgramFiles, ${env:ProgramFiles(x86)})) {
    if ($base) {
      $p = Join-Path $base 'LibreOffice\program\soffice.exe'
      if (Test-Path $p) { return $p }
    }
  }
  return $null
}
function Find-Node {
  $c = Get-Command node -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  $p = Join-Path $env:ProgramFiles 'nodejs\node.exe'
  if (Test-Path $p) { return $p }
  return $null
}
function Find-Tailscale {
  $c = Get-Command tailscale -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($base in @($env:ProgramFiles, ${env:ProgramFiles(x86)})) {
    if ($base) {
      $p = Join-Path $base 'Tailscale\tailscale.exe'
      if (Test-Path $p) { return $p }
    }
  }
  return $null
}
function Winget-Install($id) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw 'May chua co winget (App Installer). Cai "App Installer" tu Microsoft Store roi chay lai, hoac cai tay LibreOffice va Node.js.'
  }
  winget install --id $id -e --silent --accept-package-agreements --accept-source-agreements
  Refresh-Path
}

try {
  # 1. LibreOffice
  Say 'Kiem tra LibreOffice'
  $soffice = Find-Soffice
  if (-not $soffice) {
    Warn 'Chua co LibreOffice, dang cai (co the hien hop thoai xin quyen, hay bam Yes)...'
    Winget-Install 'TheDocumentFoundation.LibreOffice'
    $soffice = Find-Soffice
  }
  if (-not $soffice) { throw 'Khong tim thay LibreOffice sau khi cai. Hay cai tay tu libreoffice.org roi chay lai.' }
  Ok $soffice

  # 2. Node.js
  Say 'Kiem tra Node.js'
  $node = Find-Node
  if (-not $node) {
    Warn 'Chua co Node.js, dang cai...'
    Winget-Install 'OpenJS.NodeJS.LTS'
    $node = Find-Node
  }
  if (-not $node) { throw 'Khong tim thay Node.js sau khi cai. Dong PowerShell, mo lai roi chay lai lenh nay.' }
  Ok ("$node  (" + (& $node --version) + ')')

  # 3. Tai server.js
  Say "Tai server.js ve $Dir"
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile (Join-Path $Dir 'server.js')
  Ok (Join-Path $Dir 'server.js')

  # 4. Dung ban cu (neu dang chay) roi dang ky tu chay khi dang nhap Windows
  Say 'Dang ky tu chay khi mo may'
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*tasco-doc-converter*server.js*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  $arg = '-WindowStyle Hidden -NoProfile -Command "& ''' + $node + ''' ''' + (Join-Path $Dir 'server.js') + '''"'
  $action    = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg -WorkingDirectory $Dir
  $trigger   = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
  $settings  = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $Task -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
  Start-ScheduledTask -TaskName $Task
  Ok "Da dang ky va khoi dong tac vu '$Task'"

  # 5. Cho dich vu san sang
  Say 'Kiem tra dich vu'
  $healthy = $false
  for ($i = 0; $i -lt 20; $i++) {
    try {
      $r = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/health" -TimeoutSec 2
      if ($r.ok) { $healthy = $true; break }
    } catch { }
    Start-Sleep -Seconds 1
  }
  if (-not $healthy) { throw "Dich vu chua tra loi o cong $Port. Thu chay tay: & '$node' '$Dir\server.js' de xem loi." }
  Ok "Dich vu dang chay (127.0.0.1:$Port) va da nhan LibreOffice"

  # 6. Tailscale serve
  Say 'Mo cho dien thoai qua Tailscale'
  $ts = Find-Tailscale
  if (-not $ts) {
    Warn 'Khong thay Tailscale tren may nay. Hay cai/dang nhap Tailscale roi chay lai lenh nay.'
  } else {
    & $ts serve --bg --https=$Https "http://127.0.0.1:$Port"
    if ($LASTEXITCODE -ne 0) {
      Warn 'Lenh tailscale serve bao loi. Neu no yeu cau bat HTTPS/MagicDNS, mo lien ket no hien ra de bat roi chay lai.'
    } else {
      Ok 'Da cau hinh tailscale serve'
      try {
        $st  = (& $ts status --json) | ConvertFrom-Json
        $dns = ([string]$st.Self.DNSName).TrimEnd('.')
        if ($dns) {
          $addr = "https://${dns}:$Https"
          Write-Host ''
          Write-Host "    Dia chi tren dien thoai: $addr/health" -ForegroundColor White
          try {
            $r = Invoke-RestMethod -Uri "$addr/health" -TimeoutSec 8
            if ($r.ok) { Ok 'Truy cap qua Tailscale thanh cong' }
          } catch { Warn 'Chua truy cap duoc qua Tailscale tu chinh may nay (co the do DNS). Hay thu mo dia chi tren bang Safari tren iPhone.' }
        }
      } catch { Warn 'Khong doc duoc ten may Tailscale.' }
    }
  }

  Write-Host ''
  Write-Host 'XONG. Mo app, vao Bieu mau dung chung, mo thu file .doc.' -ForegroundColor Green
}
catch {
  Write-Host ''
  Write-Host ('LOI: ' + $_.Exception.Message) -ForegroundColor Red
  Write-Host 'Gui nguyen dong LOI nay cho Claude de duoc sua tiep.' -ForegroundColor Red
}
