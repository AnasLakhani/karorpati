#!/bin/bash
# Starts the finished app on a simulated iPhone, or with "ios-photo.sh iPad" on a simulated iPad, waits until the toy town is there and
# keeps a photo. "ios-photo.sh iPhone 18" takes an iPhone with iOS 18, otherwise it is the newest iOS that is there.
# Needs a Mac with Xcode, Node, and the app in build/Build/Products/Debug-iphonesimulator.
set -euo pipefail
name=com.karorpati.toytown
app=build/Build/Products/Debug-iphonesimulator/App.app
kind=${1:-iPhone}
photo="photo-$kind.png"
log="photo-$kind.log"

# Stops a command that takes longer than so many seconds: a simulated device can hang and would then block the machine for hours.
within() {
  perl -e 'alarm shift; exec @ARGV' "$@"
}
say() {
  echo "$((SECONDS / 60)) min $((SECONDS % 60)) s, load$(uptime | sed 's/.*averages*://'): $1"
}
busiest() {
  echo 'The busiest programs (processor in percent, memory in kilobytes):'
  within 20 ps -Aceo pcpu,rss,comm -r | head -n 9 || true
  within 20 memory_pressure -Q | tail -n 1 || true
  df -h / | tail -n 1
}

# The smallest iPad is enough, because the large ones are too much for GitHub's machines.
case $kind in
  iPad) model='iPad mini' ;;
  *) model='iPhone [0-9]+ Pro' ;;
esac
list=$(within 180 xcrun simctl list devices available)
# lines like "iOS 26.5, iPhone 17 Pro (00000000-0000-0000-0000-000000000000)"; the newest iOS comes last
devices=$(awk '/^-- /{ os = $2 " " $3 } / \([0-9A-F-]+\) /{ sub(/^ */, ""); print os ", " $0 }' <<< "$list" | grep -E "^iOS ${2:-[0-9]}.*, $model \(") || {
  echo "$list"
  echo "::error::There is no simulated $kind."
  exit 1
}
: > "$log"

running=
finish() {
  [ -z "$running" ] || kill "$running" 2> /dev/null || true
  within 60 xcrun simctl shutdown "$id" > /dev/null 2>&1 || true
}
trap finish EXIT
trap 'exit 1' INT TERM
fail() {
  busiest
  echo "::error::$device: $1"
  exit 1
}

# Sometimes a simulated device hangs when it is switched on. Then the one with the iOS before gets a chance.
for try in 1 2 3; do
  line=$(tail -n "$try" <<< "$devices" | head -n 1)
  device=${line%% (*}
  id=$(grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' <<< "$line")
  say "switching on $device"
  within 330 xcrun simctl bootstatus "$id" -b && break
  [ "$try" -lt 3 ] || fail 'It did not start, and two others did not either.'
  say 'it hangs'
  busiest
  within 60 xcrun simctl shutdown "$id" || true
  pkill -9 -f 'launchd_sim|CoreSimulatorService' || true
  sleep 10
done
say 'it is switched on'
# at first a new device is very busy with itself, on a slow Mac for longer than it is worth waiting
for i in $(seq 1 9); do
  [ "$(uptime | sed -E 's/.*averages*: *([0-9]+).*/\1/')" -ge 8 ] || break
  sleep 10
done
say 'going on'
busiest

within 180 xcrun simctl install "$id" "$app" || fail 'The app could not be installed.'
start() {
  xcrun simctl launch --console-pty "$id" "$name" >> "$log" 2>&1 & # this goes on for as long as the app runs
  running=$!
}
start
say 'the app is starting'
problem='The title did not appear within 7 minutes.'
until=$((SECONDS + 420))
while [ "$SECONDS" -lt "$until" ]; do
  sleep 8
  if ! kill -0 "$running" 2> /dev/null; then
    if [ "$SECONDS" -lt "$((until - 240))" ] && grep -q 'An error was encountered processing the command' "$log"; then
      start # the simulated device was still too busy to open an app
      continue
    fi
    problem='The app stopped.'
    break
  fi
  within 60 xcrun simctl io "$id" screenshot "$photo" > /dev/null 2>&1 || {
    say 'it was too busy for a photo'
    continue
  }
  share=$(node tools/photo.js "$photo")
  say "$share % of the screen have one colour"
  if [ "$share" -lt 50 ]; then
    problem=
    break
  fi
done
if [ -z "$problem" ] && grep -qE 'STARTUP JS ERROR|WebView process terminated|WebView failed' "$log"; then problem='The game reported an error.'; fi
if [ -z "$problem" ]; then
  sleep 5 # until the loading sign has faded away
  within 60 xcrun simctl io "$id" screenshot "$photo" > /dev/null 2>&1 || say 'it was too busy for a last photo'
fi
if [ -s "$photo" ]; then
  echo '::group::A small copy of the photo, for the address bar of a browser'
  node tools/photo.js "$photo" --show || true
  echo '::endgroup::'
fi
echo "::group::What the app said"
tail -n 60 "$log"
echo '::endgroup::'
[ -z "$problem" ] || {
  within 90 xcrun simctl spawn "$id" log show --last 5m --style compact --predicate \
    '(process == "App" OR process BEGINSWITH "com.apple.WebKit") AND (messageType == error OR messageType == fault)' | tail -n 40 || true
  fail "$problem"
}
say 'the title is there'
