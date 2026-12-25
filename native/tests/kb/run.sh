#!/bin/bash
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p /tmp/kbout; xcodegen -q
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
xcrun simctl list runtimes | grep iOS
UDID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];print([x['udid'] for k in sorted(d) if 'iOS-26' in k for x in d[k] if 'iPhone 17' in x['name']][-1])")
xcrun simctl boot "$UDID" || true; xcrun simctl bootstatus "$UDID" -b >/dev/null
xcrun simctl spawn "$UDID" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
xcodebuild test -project Kb.xcodeproj -scheme Kb -destination "id=$UDID" -derivedDataPath /tmp/kbdd CODE_SIGN_IDENTITY=- > /tmp/kbout/log.txt 2>&1; R=$?
grep -E "KQ|error:|Failing|\*\* TEST" /tmp/kbout/log.txt | cut -c1-420; exit $R
