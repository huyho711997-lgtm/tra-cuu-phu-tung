param([switch]$SkipSetup)
$ErrorActionPreference = 'Stop'
$workDir = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$node = (Get-Command node.exe -ErrorAction Stop).Source
$major = [int]((& $node -p 'process.versions.node.split(".")[0]') | Select-Object -Last 1)
if ($major -lt 22) { throw 'Can Node.js 22 tro len.' }
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    & npm.cmd ci --ignore-scripts --omit=dev
    if ($LASTEXITCODE -ne 0) { throw 'npm ci that bai.' }
    if (!$SkipSetup) { & (Join-Path $PSScriptRoot 'setup.ps1') }
}
finally { Pop-Location }

if (!(Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'TASCO-WebPush\pilot.dpapi'))) {
    throw 'Chua co cau hinh bo gui.'
}
# Same user and DPAPI context. Does not change Windows login settings or OCR.
$runner = Join-Path $PSScriptRoot 'run.cjs'
$action=New-ScheduledTaskAction -Execute $node -Argument ('"' + $runner + '"') -WorkingDirectory $workDir
$user=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$trigger=New-ScheduledTaskTrigger -AtLogOn -User $user
$principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$taskName='TASCO Web Push (Spark)'
try {
    Register-ScheduledTask -TaskName $taskName -Action $action -Principal $principal -Trigger $trigger -Settings $settings -Force | Out-Null
    Start-ScheduledTask -TaskName $taskName
    Write-Host 'Da yeu cau bat bo gui. Kiem tra bang run.cjs --test sau khi bat chuong tren iPhone.'
}
catch {
    Write-Warning 'Khong dang ky duoc Task Scheduler. Co the chay bo gui trong cua so rieng bang Node, khong dong cua so khi dang theo doi.'
    Write-Host ('node "' + $runner + '"')
}
