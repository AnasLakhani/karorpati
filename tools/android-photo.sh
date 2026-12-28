#!/bin/bash
# Starts the finished app on a simulated Android phone without internet and uses it for a moment: the title has to appear, a finger on
# "Play" has to open the next screen, however long it stays there, and the back key of the phone has to lead back, again and again.
# Then the same for the smaller version that the store gets. Keeps photos. Made for GitHub's Linux machines; needs Node and Java.
# "android-photo.sh 36" takes Android 16, "android-photo.sh 37.2" a late Android 17.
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
# The connection to a phone as slow as this one breaks now and then. Then nothing has happened yet, and it can be tried again.
to_phone() {
  local try
  for try in 1 2 3 4 5; do
    timeout 300 adb "$@" && return
    echo "adb $1 $2 did not work, try $try" >&2
    sleep 5
  done
  return 1
}

# this user may use the processor's help for simulated machines
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules > /dev/null
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm
sudo udevadm settle
[ -w /dev/kvm ] || sudo chmod 666 /dev/kvm

(yes || true) | sdkmanager --licenses > /dev/null
sdkmanager --install emulator > /dev/null
image="system-images;android-${1:-36};google_apis;x86_64"
echo "Android: $image, simulator $(sed -n 's/^Pkg.Revision=//p' "$sdk/emulator/source.properties")"
sdkmanager --install "$image" > /dev/null
for device in pixel_7 pixel; do
  echo no | avdmanager create avd --force --name phone --package "$image" --device "$device" && break
done
# older versions of avdmanager write "android-0" for versions like 37.2, and then the simulated phone lacks what Android 17 needs
sed -i "s/^target=.*/target=android-${1:-36}/" "$ANDROID_AVD_HOME/phone.ini"
# without a graphics chip every dot costs time, so the screen has the size of a real one, but only a quarter of its dots
set_up() {
  sed -i "/^$1=/d" "$ANDROID_AVD_HOME/phone.avd/config.ini"
  echo "$1=$2" >> "$ANDROID_AVD_HOME/phone.avd/config.ini"
}
set_up hw.lcd.width 540
set_up hw.lcd.height 1200
set_up hw.lcd.density 210
set_up hw.cpu.ncore 4
set_up hw.ramSize 4096
set_up disk.dataPartition.size 3G

emulator -avd phone -no-window -gpu software -no-snapshot -noaudio -no-boot-anim > emulator.log 2>&1 &
phone=$!
trap 'kill "$phone" 2> /dev/null || true' EXIT
until_ready() {
  for i in $(seq 1 200); do
    [ "$(timeout 20 adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ] && break
    if [ "$i" = 200 ] || ! kill -0 "$phone" 2> /dev/null; then
      tail -n 40 emulator.log
      fail 'The simulated phone did not start.'
    fi
    sleep 3
  done
  # at first the phone is very busy with itself
  for i in $(seq 1 40); do
    timeout 20 adb shell dumpsys window 2> /dev/null | grep -q 'mCurrentFocus.*auncher' && break
    sleep 3
  done
  sleep 10
  echo "The phone was ready after $SECONDS seconds."
}
until_ready
grep -iE 'gpu|render|vulkan' emulator.log | head -n 8 || true

# Android closes an app that needs more than five seconds for a touch, which can happen here. So the phone gets more patience.
if [ -z "$(to_phone shell getprop ro.hw_timeout_multiplier | tr -d '\r')" ]; then
  for i in $(seq 1 30); do
    [ "$(timeout 20 adb shell id -u 2> /dev/null | tr -d '\r')" = 0 ] && break
    timeout 20 adb root || true
    sleep 3
  done
  to_phone shell 'setprop ro.hw_timeout_multiplier 10; stop; setprop sys.boot_completed 0; start'
  until_ready
fi

# unlocked, always awake, without internet, and without messages of the system in front of the game
to_phone shell 'input keyevent 82; svc power stayon true; settings put system screen_off_timeout 3600000
  settings put global hide_error_dialogs 1; settings put secure immersive_mode_confirmations confirmed
  cmd connectivity airplane-mode enable; svc wifi disable; svc data disable' || true
to_phone install -r "$apks/debug/app-debug.apk"
adb logcat -c || true
! adb shell ping -c 1 -W 3 8.8.8.8 > /dev/null 2>&1 || echo 'The internet is still there.'

bad=0
node --input-type=module - << 'JS' || bad=1
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const app = 'com.karorpati.toytown',
  adb = (...a) => String(run(...a)).trim(),
  wait = seconds => new Promise(r => setTimeout(r, seconds * 1000)),
  late = (seconds, text) => wait(seconds).then(() => Promise.reject(new Error(text))),
  photo = name => writeFileSync(name, run('exec-out', 'screencap', '-p'));

function run(...a) {
  for (let tries = 1; ; tries++)
    try {
      return execFileSync('adb', a, { timeout: 90000, maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      const why = String(e.stderr ?? '').trim();
      if (tries === 5 || !/closed|offline|refused|unable to connect|no devices|protocol fault|device .* not found/i.test(why)) throw e;
      console.log(`adb ${a.slice(0, 3).join(' ')} did not work, try ${tries}: ${why}`); // nothing has happened yet, so try again
      execFileSync('sleep', ['3']);
    }
}

// A debug build lets us look into its web view, just as Chrome's developer tools do.
async function connect(old) {
  let url;
  for (let i = 0; i < 60 && !url; i++) {
    await wait(2);
    try {
      adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + adb('shell', 'pidof', app));
      const pages = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(30000) })).json();
      url = pages.find(p => p.url.startsWith('https://localhost') && p.webSocketDebuggerUrl !== old)?.webSocketDebuggerUrl;
    } catch {} // not yet
  }
  if (!url) throw new Error('The app did not open its web view.');
  const socket = new WebSocket(url),
    answers = new Map(),
    errors = [];
  socket.onmessage = e => {
    const { id, method, params, result } = JSON.parse(e.data);
    answers.get(id)?.(result);
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
  };
  let n = 0;
  const ask = (method, params, seconds = 180) =>
    Promise.race([
      new Promise(r => {
        answers.set(++n, r);
        socket.send(JSON.stringify({ id: n, method, params }));
      }),
      late(seconds, 'The game does not answer.')
    ]);
  try {
    await Promise.race([new Promise(r => (socket.onopen = r)), late(30, 'The web view does not open.')]);
    await ask('Runtime.enable', {}, 45); // tells us about errors, also about earlier ones
  } catch (e) {
    socket.close();
    throw e;
  }
  const page = {
    url,
    errors,
    ask,
    js: async (expression, seconds) => {
      const r = await ask('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, seconds);
      if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r?.result.value;
    },
    until: async (what, seconds, sign) => {
      const began = Date.now(),
        after = () => Math.round((Date.now() - began) / 1000);
      for (; !(await page.js(sign)); await wait(0.5)) if (after() > seconds) throw new Error(`${what} did not appear within ${seconds} seconds.`);
      console.log(`${what} appeared after ${after()} seconds.`);
    }
  };
  return page;
}
async function look(old) {
  for (let tries = 1; ; tries++)
    try {
      return await connect(old);
    } catch (e) {
      if (tries === 6) throw e;
      console.log(`${e.message} Trying again.`); // for example when the web view was just opening the page
    }
}

const title = `document.body?.dataset.s === 'title' && !document.getElementById('load')`,
  noticed = `felt.splice(0).map(([what, at], i, all) => what + (i ? ' ' + (at - all[i - 1][1]) + ' ms later' : '')).join(', ')`;
let page;
try {
  for (let tries = 1; ; tries++)
    try {
      console.log(adb('shell', 'am', 'start', '-n', app + '/.MainActivity'));
      break;
    } catch (e) {
      if (tries === 4) throw e;
      console.log(e.message.split('\n')[0]); // a simulated phone sometimes falls over, all by itself, and gets up again
      await wait(30);
    }
  page = await look();
  console.log(await page.js('navigator.userAgent + (navigator.onLine ? ", online" : ", offline")'));
  // which part of loading takes long here?
  await page.js(`window.bar = []; setInterval(() => {
    const width = parseInt(document.querySelector('#bar i')?.style.width);
    if (width > (bar.at(-1)?.[0] ?? -1)) bar.push([width, Math.round(performance.now() / 1000)]);
  }, 100)`);
  await page.until('The title', 480, title);
  console.log('Loading: ' + (await page.js(`bar.map(([width, seconds]) => width + ' % after ' + seconds + ' s').join(', ')`)));
  const missing = await page.js(`['App', 'TextToSpeech'].filter(p => !Capacitor.isPluginAvailable(p)).join(' and ')`);
  if (missing) throw new Error(`${missing} is missing in the app.`);
  // where a button is, in dots of the screen; phones with an old web view have a strip at the top that does not belong to the page
  const spot = id =>
    page.js(`(() => {
      const { x, y, width, height } = document.getElementById('${id}').getBoundingClientRect();
      return [x + width / 2, y + height / 2 + screen.height - innerHeight].map(n => Math.round(n * devicePixelRatio));
    })()`);
  // Like a finger, which "input tap" is not: that one would not leave before the app has noticed it.
  const press = async ([x, y], seconds, slide = 0) => {
    const finger = (down, way) => adb('emu', 'event', 'mouse', `${x}`, `${y + way}`, '0', down);
    finger('1', 0);
    for (let step = 1; slide && step <= 4; step++) finger('1', (slide * step) / 4);
    await wait(seconds);
    finger('0', slide);
  };
  // Android explains full screens once on every phone. Usually it is told above that this phone knows them, but sometimes that comes too
  // late, and then its message is in front of the game and takes the back key.
  const gotIt = async () => {
    for (let i = 0; i < 9 && adb('shell', 'dumpsys window | grep mCurrentFocus').includes('ImmersiveModeConfirmation'); i++) {
      console.log('Android explains full screens. "Got it."');
      adb('shell', 'input', 'keyevent', 'KEYCODE_TAB', 'KEYCODE_ENTER');
      await wait(3);
    }
  };
  const setup = `document.body.dataset.s === 'setup' && !!document.querySelector('#dock .back') && !!document.getElementById('n2')`;
  const play = await spot('play');
  writeFileSync('play.txt', play.join(' '));
  console.log(`"Play" is at ${play.join(' ')}.`);
  await page.js(`window.felt = []; for (const what of ['pointerdown', 'pointerup', 'pointercancel', 'click'])
    addEventListener(what, e => felt.push([e.isTrusted ? what : what + ' made by the game', Math.round(performance.now())]), true)`);
  const pictures = await page.js(`new Promise(done => {
    let n = 0;
    const stop = World.every(() => void n++);
    setTimeout(() => done((stop(), n)), 10000);
  })`);
  console.log(`In 10 seconds the game drew ${pictures} pictures of ${await page.js('(c => c.width + " × " + c.height)(World.R.domElement)')} dots.`);
  for (let round = 1; round <= 8; round++) {
    await gotIt();
    const long = round % 3 === 0; // Android sends no click then
    await press(play, long ? 2 : 0.08);
    await page.until(`${round}. The screen after ${long ? 'a long press' : 'a tap'} on "Play"`, 90, setup);
    console.log('   ' + (await page.js(noticed)));
    if (round === 8) {
      await wait(5);
      photo('photo-android-play.png');
      // on the button for two children a finger slides a little, which must not count as scrolling
      await press(await spot('n2'), 0.1, 24);
      await page.until('The animals after a finger slid on "2"', 90, `!!document.getElementById('k-rabbit')`);
      console.log('   ' + (await page.js(noticed)));
      adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
      await page.until('The number of children after the back key', 90, setup);
    }
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
    await page.until(`${round}. The title after the back key`, 90, `document.body.dataset.s === 'title'`);
    await page.js(noticed); // the back key uses a button of the game, too
  }
  if (page.errors.length) throw new Error('The game reported an error: ' + page.errors[0]);
  // When a phone is short of memory, it closes the web view. The app then has to start the game again, and must not close itself.
  const number = adb('shell', 'pidof', app);
  page.ask('Page.crash').catch(() => {});
  page = await look(page.url);
  await page.until('The title of a new web view', 480, title);
  if (adb('shell', 'pidof', app) !== number) throw new Error('The app did not survive the end of its web view.');
  await wait(5);
} catch (e) {
  process.exitCode = 1;
  console.log('::error::' + e.message.split('\n')[0]);
  for (const [what, js] of [['On the screen', 'document.body.innerText'], ['What the game noticed of the finger', noticed]])
    console.log(`${what}: ${await page?.js(js, 20).catch(() => 'no answer')}`);
  for (const question of ['dumpsys window | grep -E "mCurrentFocus|mFocusedApp"', 'top -b -n 1 -m 12', 'logcat -d -b crash | tail -n 60'])
    try {
      console.log(adb('shell', question));
    } catch (problem) {
      console.log(problem.message.split('\n')[0]);
    }
  for (const error of page?.errors ?? []) console.log(error);
  const log = adb('logcat', '-d').split('\n');
  console.log(log.filter(l => /capacitor|chromium|AndroidRuntime|karorpati|ANR|not responding|watchdog|fatal|>>> /i.test(l)).slice(-80).join('\n'));
}
photo('photo-android.png');
process.exit();
JS

show() {
  echo "::group::$1: a small copy of the photo, for the address bar of a browser"
  node tools/photo.js "$2" --show || true
  echo '::endgroup::'
}
show 'The app to try out' photo-android.png
[ "$bad" = 0 ] || exit 1
show 'After a tap on "Play"' photo-android-play.png
share=$(node tools/photo.js photo-android.png)
echo "$share % of the screen have one colour."
[ "$share" -lt 50 ] || fail 'The screen is almost empty.'

# The version for the store is shrunk, which can go wrong, and nobody can look into it. So photos are compared with those from above.
expect() {
  local what=$1 seconds=$2 like=$3 name=$4 share=0 began=$SECONDS
  while [ "$share" -lt 50 ] && [ $((SECONDS - began)) -lt "$seconds" ]; do
    sleep 3
    adb exec-out screencap -p > "$name" || continue
    share=$(node tools/photo.js "$name" --like "$like" 2> /dev/null || echo 0)
  done
  echo "The version for the store, $what: $share % as expected after $((SECONDS - began)) seconds."
  if [ "$share" -lt 50 ]; then
    show "The version for the store, $what" "$name"
    adb logcat -d | grep -iE 'capacitor|chromium|AndroidRuntime|karorpati|ANR' | tail -n 60 || true
    fail "The version for the store does not work: $what."
  fi
}
to_phone uninstall "$app"
rm -f test.keystore
keytool -genkeypair -keystore test.keystore -storepass 'only for this test' -alias test -keyalg RSA -validity 99 -dname CN=Test
"$(ls -d "$sdk"/build-tools/* | sort -V | tail -1)/apksigner" sign --ks test.keystore --ks-pass 'pass:only for this test' \
  --out store.apk "$apks/release/app-release-unsigned.apk"
to_phone install -r store.apk
adb logcat -c || true
to_phone shell am start -n "$app/.MainActivity"
expect 'the title' 480 photo-android.png photo-android-store-1.png
to_phone emu event mouse $(cat play.txt) 0 1
sleep 0.08
to_phone emu event mouse $(cat play.txt) 0 0
expect 'after a tap on "Play"' 90 photo-android-play.png photo-android-store-2.png
to_phone shell input keyevent KEYCODE_BACK
expect 'after the back key' 90 photo-android.png photo-android-store-3.png
