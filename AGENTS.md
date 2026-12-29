# Notes for coding agents

Karorpati is a calm 3D board game for children. The plain files in `game/` are the website, and [Capacitor](https://capacitorjs.com) packs the same files into the Android and the iPhone app. [README.md](README.md) says what is where, [CONTRIBUTING.md](CONTRIBUTING.md) what makes this game what it is, and [docs/PUBLISHING.md](docs/PUBLISHING.md) how the apps get into the stores. This page holds what the code alone does not tell you.

## Be careful with these

- **`main` is live.** Whatever is pushed to `main` is on https://karorpati.vercel.app about a minute later, and children play there. Test first, and use a branch for everything that is not finished.
- **The repository is public.** Passwords, tokens and keys never belong into it, nor anything about a real child. The owner keeps the key that signs the Android app; `.gitignore` keeps `*.jks` and `keystore.properties` out.
- **The privacy policy is a promise.** No accounts, no tracking, no requests to other servers. If a change keeps or sends anything new, `game/privacy.html`, the forms in `docs/PUBLISHING.md` and `ios/App/App/PrivacyInfo.xcprivacy` have to say so, too.
- **Old copies of the game stay in use.** A child with an older app can sit in the same online room as a child on the website, and nobody compares versions. What this means for a change is explained under [Online rooms](#online-rooms).

## Set up and test

```sh
npm ci
npx playwright install --with-deps chromium   # once; this and npm ci need the internet
npm start                                     # http://localhost:3000, with online rooms
npm test                                      # rules and room server, a few seconds
npm run test:browser                          # whole games in a real browser, about two minutes
npx prettier --check .                        # npm run format repairs it
```

- The project is made for Node 24. All of the above also runs with Node 22; only `npx cap` and the scripts that use it (`sync`, `android`, `ios`) refuse to start.
- On a small or slow machine set `CI=1`, so that the browser tests wait longer, and run them in the three parts that `.github/workflows/tests.yml` lists.
- On a machine without a graphics chip, Chromium needs the options in `tools/studio.js` to draw the town.
- GitHub repeats the browser tests in WebKit, the engine of iPhone and iPad, after every push. That finds what Chromium forgives.
- A passing test says nothing about beauty. After every change of the screen, take pictures at 390 × 780 and in a wide window, and look at them.

## Code

- There is no build step, and there are no modules in the browser. `game/js/start.js` loads the files in a fixed order, and each one offers its things under one global name (`Engine`, `Toys`, `World`, `Net` …). A new file has to be added to the list there.
- `vercel.json` sends a strict content security policy: no inline scripts and nothing from other servers. `npm start` and the tests send the same headers.
- `api/` and `server/` use nothing but Node itself. Vercel installs no packages for this project (`installCommand` is empty), so an import from npm would break the online rooms.
- The oldest browsers are Safari 15.4, Chrome 105 and Firefox 121. Everything newer needs a second way. This has gone wrong twice: `roundRect` on a canvas stopped the car wash on older iPhones, and `paint-order` on ordinary text hid the letters in older Chromes. One test plays a whole game without the newer functions (`old` in `test/game.test.js`), but no test knows about CSS.
- The game also runs on cheap phones. A slow device gets fewer pixels, and its shadows follow less often (`weak` in `game/js/world.js`).
- The money, homes, animals and buildings are toys made in code, and the pictures on buttons and cards are photos of them (`World.pic`). Please use neither emojis nor a set of icons.
- Cards are read aloud, so a text has to sound right, too.

## Online rooms

- Every move carries the whole game to the server, and every other device rebuilds it in `game/js/check.js` before showing it. New numbers and yes/no fields pass through by themselves. New texts, lists, events (`FX`) and notes (`NOTES`) have to be added there by name; otherwise they are missing on the other devices.
- An older copy refuses a game with a phase that it does not know, or with other stops on the board, and says that something is wrong with the room. So a new field is better than a new phase, and a change of the board needs new versions of the apps at the same time.
- The rooms live in a Redis database of Upstash, which is connected to the project in Vercel. After a deployment, `/api/room` on the website has to answer `{"on":true}`. The README says what to do when it answers `false`.
- `npm start` keeps its rooms in memory. `REDIS=1 npm test` repeats the room tests with a real `redis-server`.

## The apps

- `npm run sync` copies `game/` into both app projects. These copies are not in git, so do it before every build.
- You need neither the Android tools nor a Mac to see whether the apps still start. After a push to `main`, GitHub builds the Android app if the game or `android/` has changed, and the iPhone app if `ios/` has changed, starts them on simulated devices and keeps photos (**Actions**).
- GitHub often has no free Mac. The iPhone job is then cancelled after about 15 minutes, because it "was not acquired by Runner". This says nothing about the app: run the failed job again.
- A new version is raised in `android/app/build.gradle` (`versionCode`, `versionName`), `ios/App/App.xcodeproj/project.pbxproj` (`CURRENT_PROJECT_VERSION` and `MARKETING_VERSION`, each twice), `package.json` and `package-lock.json`. The news go into `store/google/en-US/changelogs/<versionCode>.txt` and `store/apple/en-US/release_notes.txt`.
- When the game looks different, `npm run shots` makes new pictures for the stores.
- The ID `com.karorpati.toytown` never changes.
