#!/bin/bash
# Chạy trên macOS có Xcode + xcodegen: native/tests/bg-upload/run.sh
set -euo pipefail
cd "$(dirname "$0")"; APP=vn.tascodlk.bgtest
xcodegen -q
xcodebuild build -project BgTest.xcodeproj -scheme BgTest -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/bgdd CODE_SIGNING_ALLOWED=YES CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=- | grep -E "error:|warning: .*TascoBg|BUILD" || true
APPDIR=/tmp/bgdd/Build/Products/Debug-iphonesimulator/BgTest.app; test -d "$APPDIR"
UDID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if 'iPhone' in x['name']][-1])")
xcrun simctl boot "$UDID" || true; xcrun simctl bootstatus "$UDID" -b >/dev/null
python3 server.py & SV=$!; trap 'kill $SV; xcrun simctl shutdown "$UDID" || true' EXIT
xcrun simctl install "$UDID" "$APPDIR"
st(){ curl -s http://127.0.0.1:8765/; }
get(){ st | python3 -c "import json,sys;s=json.load(sys.stdin);t=sys.argv[1];L=lambda k:len({(x if k=='ok' else x[0]) for x in s[k] if (x if k=='ok' else x[0]).startswith(t+'-')});print($1)" "${2:-}"; }
note(){ get "'   [%5.0fs] $1: %d ảnh trên Drive, %d đã vào hồ sơ; iOS đánh thức lúc %s; trong máy %s (báo lúc %.0fs)'%(s['now'],L('ok'),L('commit'),s['wake'],s['state'],s['state_at'])" "$2"; }
waitfor(){ for _ in $(seq 1 "$3"); do [ "$(get "$1" "$2")" = True ] && return 0; sleep 1; done; note "LỖI quá giờ chờ" "$2"
  xcrun simctl spawn "$UDID" log show --last 12m --style compact --predicate 'process == "nsurlsessiond" OR process == "BgTest" OR process == "runningboardd"' 2>/dev/null | grep -iE "bgtest" | grep -iE "launch|wake|resum|suspend|delay|discretion|penalt|handleEvents" | cut -c1-260 | tail -40; return 1; }
run(){ SIMCTL_CHILD_SEED=$2 SIMCTL_CHILD_TAG=$1 xcrun simctl launch "$UDID" $APP >/dev/null; }
out(){ xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null; note "thoát app ra ngoài" "$1"; [ "$(get "L('ok')<$2" "$1")" = True ] || { echo "LỖI: ảnh lên gần hết trước khi thoát, phép thử không có ý nghĩa"; exit 1; }; }
xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null; sleep 5   # mở sẵn: lần đầu trên máy ảo mới có thể mất cả phút
echo "== 1. Thoát app khi mới tải được ít ảnh, không mở lại"
run a 40; waitfor "L('ok')>=1" a 120; out a 25
waitfor "L('ok')==40" a 300; note "đủ ảnh trên Drive, app vẫn ở ngoài" a
waitfor "L('commit')==40" a 300; note "đủ ảnh trong hồ sơ, chưa mở lại app" a
echo "== 2. Như trên nhưng vài ảnh bị Google báo bận; mở lại app thì xong hết"
xcrun simctl terminate "$UDID" $APP || true
run c 40; waitfor "L('ok')>=1" c 120; out c 25; sleep 120; note "sau 2 phút ở ngoài" c
xcrun simctl launch "$UDID" $APP >/dev/null; waitfor "L('commit')==40" c 300; note "sau khi mở lại app" c
echo "== 3. App bị tắt khi đang tải, mở lại"
xcrun simctl terminate "$UDID" $APP
run b 40; waitfor "L('ok')>=1" b 120; xcrun simctl terminate "$UDID" $APP; note "app bị tắt" b; sleep 40; note "sau 40 giây" b
xcrun simctl launch "$UDID" $APP >/dev/null; waitfor "L('commit')==40" b 300; note "sau khi mở lại app" b
echo "== 4. Phiên hết hiệu lực thì báo để web xin phiên mới"
xcrun simctl terminate "$UDID" $APP; run x 2
waitfor "(s['state'] or {}).get('err')==2 and s['state'].get('ok')==120" x 120; note "xong" x
get "'sai dữ liệu: %s; ghi trùng: %d; gửi hơn 2 lần: %d'%(s['bad'],len(s['commit'])-120,len([1 for v in s['put'].values() if v>2]))"
[ "$(get "s['bad']==[]")" = True ]
echo "ĐẠT"
