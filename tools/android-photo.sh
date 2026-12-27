#!/bin/bash
# Starts the finished app on a simulated Android phone without internet and uses it for a moment: the title has to appear, "Play" has to
# open the next screen, and the back key of the phone has to lead back. Then the same for the smaller version that the store gets.
# Keeps photos. Made for GitHub's Linux machines; needs Node.
set -euo pipefail
app=com.karorpati.toytown
apks=android/app/build/outputs/apk
sdk=${ANDROID_HOME:?where is the Android SDK?}
export PATH="$sdk/cmdline-tools/latest/bin:$sdk/platform-tools:$sdk/emulator:$PATH"
export ANDROID_AVD_HOME="$HOME/.android/avd" # on GitHub avdmanager and emulator would otherwise look in different places
mkdir -p "$ANDROID_AVD_HOME"

fail() {
  echo "::error::$1"
  exit 1
}

# this user may use the processor's help for simulated machines
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules > /dev/null
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm
sudo udevadm settle
[ -w /dev/kvm ] || sudo chmod 666 /dev/kvm

# the newest Android that can be had
(yes || true) | sdkmanager --licenses > /dev/null
sdkmanager --install emulator > /dev/null
for version in 36 35 34; do
  image="system-images;android-$version;google_apis;x86_64"
  sdkmanager --install "$image" > /dev/null || true
  [ -d "$sdk/system-images/android-$version/google_apis/x86_64" ] && break
  image=
done
[ -n "$image" ] || fail 'There is no Android to simulate.'
echo "Android: $image"
for device in pixel_7 pixel; do
  echo no | avdmanager create avd --force --name phone --package "$image" --device "$device" && break
done
printf 'hw.cpu.ncore=4\nhw.ramSize=4096\ndisk.dataPartition.size=3G\n' >> "$ANDROID_AVD_HOME/phone.avd/config.ini"

emulator -avd phone -no-window -gpu swiftshader_indirect -no-snapshot -noaudio -no-boot-anim > emulator.log 2>&1 &
phone=$!
trap 'kill "$phone" 2> /dev/null || true' EXIT
for i in $(seq 1 200); do
  [ "$(timeout 20 adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ] && break
  if [ "$i" = 200 ] || ! kill -0 "$phone" 2> /dev/null; then
    tail -n 40 emulator.log
    fail 'The simulated phone did not start.'
  fi
  sleep 3
done
echo "The phone was ready after $SECONDS seconds."

# unlocked, always awake, without internet, and without messages of the system in front of the game
adb shell 'input keyevent 82; svc power stayon true; settings put system screen_off_timeout 3600000
  settings put global hide_error_dialogs 1; settings put secure immersive_mode_confirmations confirmed
  cmd connectivity airplane-mode enable; svc wifi disable; svc data disable' || true
adb install -r "$apks/debug/app-debug.apk"
adb logcat -c || true

bad=0
node --input-type=module - << 'JS' || bad=1
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const app = 'com.karorpati.toytown',
  run = (...a) => execFileSync('adb', a, { timeout: 90000, maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }),
  adb = (...a) => String(run(...a)).trim(),
  wait = seconds => new Promise(r => setTimeout(r, seconds * 1000)),
  late = (seconds, text) => wait(seconds).then(() => Promise.reject(new Error(text)));

// A debug build lets us look into its web view, just as Chrome's developer tools do.
async function look() {
  let url;
  for (let i = 0; i < 60 && !url; i++) {
    await wait(2);
    try {
      adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + adb('shell', 'pidof', app));
      const pages = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(30000) })).json();
      url = pages.find(p => p.url.startsWith('https://localhost'))?.webSocketDebuggerUrl;
    } catch {} // not yet
  }
  if (!url) throw new Error('The app did not open its web view.');
  const socket = new WebSocket(url),
    answers = new Map(),
    errors = [];
  await Promise.race([new Promise(r => (socket.onopen = r)), late(60, 'The web view does not answer.')]);
  socket.onmessage = e => {
    const { id, method, params, result } = JSON.parse(e.data);
    answers.get(id)?.(result);
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
  };
  let n = 0;
  const ask = (method, params) =>
    Promise.race([
      new Promise(r => {
        answers.set(++n, r);
        socket.send(JSON.stringify({ id: n, method, params }));
      }),
      late(180, 'The game does not answer.')
    ]);
  await ask('Runtime.enable'); // tells us about errors, also about earlier ones
  const page = {
    errors,
    js: async expression => {
      const r = await ask('Runtime.evaluate', { expression, returnByValue: true });
      if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r?.result.value;
    },
    until: async (what, seconds, sign) => {
      for (const end = Date.now() + seconds * 1000; !(await page.js(sign)); await wait(1))
        if (Date.now() > end) throw new Error(`${what} did not appear within ${seconds} seconds.`);
      console.log(what + ' appeared.');
    }
  };
  return page;
}

let page;
try {
  console.log(adb('shell', 'am', 'start', '-n', app + '/.MainActivity'));
  page = await look();
  console.log(await page.js('navigator.userAgent + (navigator.onLine ? ", online" : ", offline")'));
  await page.until('The title', 480, `document.body?.dataset.s === 'title' && !document.getElementById('load')`);
  const missing = await page.js(`['App', 'TextToSpeech'].filter(p => !Capacitor.isPluginAvailable(p)).join(' and ')`);
  if (missing) throw new Error(`${missing} is missing in the app.`);
  // where to tap in the version for the store, in dots of the screen
  const spot = await page.js(`(() => {
    const { x, y, width, height } = document.getElementById('play').getBoundingClientRect();
    return [x + width / 2, y + height / 2].map(n => Math.round(n * devicePixelRatio)).join(' ');
  })()`);
  writeFileSync('play.txt', spot);
  await page.js(`document.getElementById('play').click()`);
  await page.until('The screen after "Play"', 90, `document.body.dataset.s === 'setup' && !!document.querySelector('#dock .back')`);
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
  await page.until('The title after the back key', 90, `document.body.dataset.s === 'title'`);
  if (page.errors.length) throw new Error('The game reported an error: ' + page.errors[0]);
  await wait(5);
} catch (e) {
  process.exitCode = 1;
  console.log('On the screen: ' + (await page?.js('document.body.innerText').catch(() => 'no answer')));
  for (const error of page?.errors ?? []) console.log(error);
  const log = adb('logcat', '-d').split('\n');
  console.log(log.filter(l => /capacitor|chromium|AndroidRuntime|karorpati/i.test(l)).slice(-80).join('\n'));
  console.log('::error::' + e.message.split('\n')[0]);
}
writeFileSync('photo-android.png', run('exec-out', 'screencap', '-p'));
process.exit();
JS

show() {
  echo "::group::$1: a small copy of the photo, for the address bar of a browser"
  node tools/photo.js "$2" --show
  echo '::endgroup::'
}
show 'The app to try out' photo-android.png
[ "$bad" = 0 ] || exit 1
share=$(node tools/photo.js photo-android.png)
echo "$share % of the screen have one colour."
[ "$share" -lt 50 ] || fail 'The screen is almost empty.'

# The version for the store is shrunk, which can go wrong, and nobody can look into it. So a finger and photos have to do.
adb uninstall "$app"
"$(ls -d "$sdk"/build-tools/* | sort -V | tail -1)/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android \
  --out store.apk "$apks/release/app-release-unsigned.apk"
adb install store.apk
adb shell am start -n "$app/.MainActivity"
for i in $(seq 1 60); do
  sleep 5
  adb exec-out screencap -p > photo-android-store-1.png
  share=$(node tools/photo.js photo-android-store-1.png 2> /dev/null || echo 100)
  [ "$share" -ge 50 ] || break
done
sleep 5
adb exec-out screencap -p > photo-android-store-1.png
show 'The version for the store' photo-android-store-1.png
adb shell pidof "$app" > /dev/null || fail 'The version for the store stopped.'
[ "$share" -lt 50 ] || fail 'The title did not appear in the version for the store.'
adb shell input tap $(cat play.txt)
sleep 15
adb exec-out screencap -p > photo-android-store-2.png
show 'After a tap on "Play"' photo-android-store-2.png
adb shell pidof "$app" > /dev/null || fail 'The version for the store stopped after "Play".'
