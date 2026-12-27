#!/bin/bash
# Starts the finished app on a simulated iPhone and iPad, waits until the toy town is there and keeps a photo of each. Needs a Mac with
# Xcode, and Node. "ios-photo.sh iPad" takes only the iPad.
set -euo pipefail
name=com.karorpati.toytown
app=build/Build/Products/Debug-iphonesimulator/App.app

# How much of a photo has one and the same colour, in percent. Empty, loading and error screens have 90 and more, the toy town about 20.
plain() {
  node --input-type=module - "$1" << 'JS'
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const file = readFileSync(process.argv[2]),
  packed = [];
let head;
for (let at = 8, size; at < file.length; at += size + 12) {
  size = file.readUInt32BE(at);
  const kind = file.toString('latin1', at + 4, at + 8),
    body = file.subarray(at + 8, at + 8 + size);
  if (kind === 'IHDR') head = body;
  if (kind === 'IDAT') packed.push(body);
}
const colours = { 2: 3, 6: 4 }[head[9]],
  one = head[8] / 8, // bytes for one number
  px = colours * one,
  row = head.readUInt32BE(0) * px,
  data = inflateSync(Buffer.concat(packed));
if (!colours) throw new Error('This photo is not in full colour.');
let last = Buffer.alloc(row); // a PNG file describes numbers by their neighbours: on the left (a), above (b) and above on the left (c)
const seen = new Map();
for (let at = 0; at < data.length; at += row + 1) {
  const line = data.subarray(at + 1, at + 1 + row),
    way = data[at];
  for (let x = 0; way && x < row; x++) {
    const a = x < px ? 0 : line[x - px],
      b = last[x],
      c = x < px ? 0 : last[x - px];
    if (way === 1) line[x] += a;
    else if (way === 2) line[x] += b;
    else if (way === 3) line[x] += (a + b) >> 1;
    else {
      const da = Math.abs(b - c),
        db = Math.abs(a - c),
        dc = Math.abs(a + b - 2 * c);
      line[x] += da <= db && da <= dc ? a : db <= dc ? b : c;
    }
  }
  for (let x = 0; x < row; x += px * 3) {
    const colour = ((line[x] >> 4) << 8) | ((line[x + one] >> 4) << 4) | (line[x + 2 * one] >> 4);
    seen.set(colour, (seen.get(colour) ?? 0) + 1);
  }
  last = line;
}
const counts = [...seen.values()];
console.log(Math.round((100 * Math.max(...counts)) / counts.reduce((a, b) => a + b)));
JS
}

# Stops a command that takes longer than so many seconds: a simulated device can hang and would then block the machine for hours.
within() {
  perl -e 'alarm shift; exec @ARGV' "$@"
}

start() {
  xcrun simctl launch --console-pty "$id" "$name" >> "$log" 2>&1 & # this goes on for as long as the app runs
  running=$!
}

id=
running=
finish() {
  [ -z "$running" ] || kill "$running" 2> /dev/null || true
  [ -z "$id" ] || within 60 xcrun simctl shutdown "$id" > /dev/null 2>&1 || true
  id=
  running=
}
trap finish EXIT
trap 'exit 1' INT TERM

bad=0
list=$(within 180 xcrun simctl list devices available)
for kind in 'iPhone [0-9]+ Pro' 'iPad Pro 13-inch'; do
  [[ $kind = ${1:-}* ]] || continue
  device=$(grep -m 1 -E "$kind \(" <<< "$list") || {
    echo "$list"
    echo "::error::There is no simulated $kind."
    exit 1
  }
  id=$(grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' <<< "$device")
  photo="photo-${kind%% *}.png"
  log="photo-${kind%% *}.log"
  : > "$log"
  echo "$device"
  within 720 xcrun simctl bootstatus "$id" -b > /dev/null || {
    echo "::error::$device did not start within 12 minutes."
    exit 1
  }
  echo "It is switched on after $SECONDS seconds."
  within 180 xcrun simctl install "$id" "$app"
  start
  problem='The title did not appear.'
  for i in $(seq 1 36); do
    sleep 10
    if ! kill -0 "$running" 2> /dev/null; then
      if [ "$i" -lt 12 ] && grep -q 'An error was encountered processing the command' "$log"; then
        start # the simulated device was still too busy to open an app
        continue
      fi
      problem='The app stopped.'
      break
    fi
    within 60 xcrun simctl io "$id" screenshot "$photo" > /dev/null 2>&1 || continue
    share=$(plain "$photo")
    echo "After $SECONDS seconds $share % of the screen have one colour; load:$(uptime | sed 's/.*averages*://')"
    if [ "$share" -lt 50 ]; then
      problem=
      break
    fi
  done
  if [ -z "$problem" ] && grep -qE 'STARTUP JS ERROR|WebView process terminated|WebView failed' "$log"; then problem='The game reported an error.'; fi
  if [ -z "$problem" ]; then
    sleep 5 # until the loading sign has faded away
    within 60 xcrun simctl io "$id" screenshot "$photo"
  else
    bad=1
    tail -n 80 "$log"
    within 90 xcrun simctl spawn "$id" log show --last 5m --style compact --predicate \
      '(process == "App" OR process BEGINSWITH "com.apple.WebKit") AND (messageType == error OR messageType == fault)' | tail -n 40 || true
    echo "::error::$device: $problem"
  fi
  finish
done
exit $bad
