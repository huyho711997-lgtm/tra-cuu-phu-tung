param([switch]$Read,[switch]$UseOcr,[string]$SenderUid,[string]$RecipientUid)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'TASCO-WebPush'
$file = Join-Path $dir 'pilot.dpapi'

function Decode-Secure([Security.SecureString]$secret) {
    $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}
if ($Read) {
    # This mode is consumed by Node via a private pipe. Do not run it manually.
    [Console]::OutputEncoding=[System.Text.Encoding]::UTF8
    [Console]::Write((Decode-Secure (Get-Content -Raw $file | ConvertTo-SecureString)))
    exit
}
if (!(Test-Path (Join-Path $PSScriptRoot '..\node_modules\web-push'))) {
    throw 'Chay npm ci trong server/case-web-push truoc.'
}
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$cached = $null
if (Test-Path $file) { $cached = Decode-Secure (Get-Content -Raw $file | ConvertTo-SecureString) | ConvertFrom-Json }
if ($UseOcr) {
    if ($SenderUid -cnotmatch '^[A-Za-z0-9_-]{1,128}$' -or $RecipientUid -cnotmatch '^[A-Za-z0-9_-]{1,128}$' -or $SenderUid -ceq $RecipientUid) {
        throw 'Can UID rieng cho tai khoan gui va tai khoan nhan.'
    }
    if (!(Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'codex-antigravity-bridge\local-settings.json'))) {
        throw 'Khong tim thay cau hinh OCR hien co.'
    }
    $config=@{useOcr=$true;senderUid=$SenderUid;recipientUid=$RecipientUid}
} else {
    $email=(Read-Host 'Email dang nhap giam dinh (cung tai khoan tren iPhone)').Trim()
    if (!$email.Contains('@')) { throw 'Email khong hop le.' }
    $secret=Read-Host 'Mat khau Firebase cua tai khoan giam dinh' -AsSecureString
    if ($secret.Length -eq 0) { throw 'Chua nhap mat khau.' }
    $config=@{email=$email;password=(Decode-Secure $secret)}
}
if ($cached) { $keys=$cached }
else {
    $keys = & node (Join-Path $PSScriptRoot 'run.cjs') --generate-keys | ConvertFrom-Json
    if (!$keys.publicKey -or !$keys.privateKey) { throw 'Khong tao duoc khoa Web Push.' }
}
$config.publicKey=$keys.publicKey
$config.privateKey=$keys.privateKey
$json=$config | ConvertTo-Json -Compress
$protected=ConvertTo-SecureString -String $json -AsPlainText -Force | ConvertFrom-SecureString
$tmp=$file + '.tmp'
$protected | Set-Content -Path $tmp -Encoding ASCII -NoNewline
Move-Item $tmp $file -Force
Write-Host 'Da luu cau hinh ma hoa cho tai khoan Windows nay.'
Write-Host 'Chay: node server/case-web-push/windows/run.cjs'
