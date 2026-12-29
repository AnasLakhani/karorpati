# Karorpati

![The toy town with its six animals](store/google/en-US/images/featureGraphic.png)

A calm 3D board game for children. Everybody starts with nothing but a cardboard box, helps out in a toy town made of painted wood, answers the owl's questions, buys a stall, and moves from the box to a tent, a house, a mansion and at last a castle worth a million toy dollars.

**Play it: https://karorpati.vercel.app**

- 1 to 4 children on one device, with computer friends for the free seats, or on several devices with a four-digit room number
- six small jobs: burger place, mango tree, magic tent, balloon cart, car wash, post office
- a quiz show with three levels, from about 4 years up
- questions, answers and cards can be read aloud, and no clock is ticking
- no accounts, no ads, no purchases, no tracking ([privacy policy](game/privacy.html))
- a website and apps for Android, iPhone and iPad from the same code
- runs in Chrome and Edge from version 105, Firefox from 121 and Safari from 15.4, and draws lighter pictures on slow devices

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 or newer. The game itself needs nothing else, so there is nothing to install:

```sh
npm start
```

Then open http://localhost:3000. Online rooms work, too: the addresses for other devices in your network are printed in the terminal.

## Put it on the web

The game is a folder of plain files (`game/`) and one small function for the online rooms (`api/room.js`). [Vercel](https://vercel.com) can host both for free, as long as nobody earns money with it:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAnasLakhani%2Fkarorpati&project-name=karorpati&repository-name=karorpati&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22upstash%22%2C%22productSlug%22%3A%22upstash-kv%22%2C%22protocol%22%3A%22storage%22%7D%5D)

The button copies the source into your own GitHub account, sets up a small **Upstash for Redis** database that remembers the online rooms (the free plan is enough), and puts your copy on the web.

You can also do it by hand:

1. Fork this repository, choose **Add New → Project** in Vercel and import it. No settings are needed.
2. Open **Storage** in the project, create an **Upstash for Redis** database and connect it to the project.
3. Deploy once more, so that the rooms find their database.

**If online play stops one day:** Upstash puts a free database aside when nobody has used it for 14 days or longer. It sends warning mails before that, and one online game is enough to keep the database. The page `/api/room` of your website shows `{"on":true}` as long as the database answers. If it shows `false`, create a new database as in step 2 and deploy once more (**Deployments → … → Redeploy**). Nothing gets lost, because every room disappears by itself one day after its last move.

Without a database everything works except playing on several devices. For your own copy, please also change the two addresses in `game/js/site.js` and the contact in `game/privacy.html`, `game/terms.html` and `game/support.html`.

## Build the apps

The apps are made with [Capacitor](https://capacitorjs.com) and contain the whole game. They use the internet only for online rooms.

```sh
npm install
npm run android   # opens Android Studio
npm run ios       # opens Xcode, on a Mac
```

GitHub builds the Android app after every change of the game, and the iPhone app when the project in `ios/` changes. It starts them on simulated devices and keeps photos: see **Actions → Android app** and **iPhone app**. In the first one you also find `app-debug.apk`, which you can install on an Android phone for a try.

[docs/PUBLISHING.md](docs/PUBLISHING.md) explains step by step how the apps get into Google Play and the App Store. All texts and pictures for the stores are in [store/](store).

## What is where

| Folder     | What it holds                                                               |
| ---------- | --------------------------------------------------------------------------- |
| `game/`    | The game: plain HTML, CSS and JavaScript, no build step                     |
| `api/`     | The address `/api/room` on Vercel                                           |
| `server/`  | The rules of the online rooms, their memory, and the server for `npm start` |
| `android/` | The Android app                                                             |
| `ios/`     | The iPhone and iPad app                                                     |
| `store/`   | Texts and pictures for Google Play and the App Store                        |
| `tools/`   | Draws the icons and store pictures from the game's own toys                 |
| `test/`    | Tests for the rules, the rooms and the whole game                           |

In `game/js/`, `engine.js` knows the rules and `quiz.js` the questions. `toys.js`, `places.js` and `things.js` build every toy from simple shapes, `world.js` draws the town, `minis1.js` and `minis2.js` hold the six jobs, `show.js` the quiz show, `net.js` the online rooms, and `app.js` leads through the game.

## Test it

```sh
npm install
npx playwright install chromium
npm test                # rules and room server, a few seconds
npm run test:browser    # whole games in a real browser, about two minutes
```

The browser tests also run in WebKit, the engine of Safari and of every app on iPhone and iPad: `npx playwright install webkit`, then `ENGINE=webkit npm run test:browser`. GitHub does both after every change.

## License

[MIT](LICENSE). The parts made by others are listed in [game/credits.html](game/credits.html): three.js, Grandstander, Phosphor Icons and Capacitor.
