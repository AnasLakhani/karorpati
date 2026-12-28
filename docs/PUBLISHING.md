# Getting the apps into the stores

All texts and pictures are ready in [`store/`](../store). This page says which file belongs in which field, and gives the answers for the forms. The stores change their forms now and then, so a question may have a slightly different name. The answers were written in December 2026.

**Before the first upload, decide four things:**

1. **Who publishes the app?** Both stores show the name of the publisher to everybody. Put the same name into `store/apple/copyright.txt`, `game/privacy.html` and `game/terms.html`.
2. **How can parents reach you?** Both stores want a working contact, and Google Play shows your email address to everybody. The project page on GitHub is not enough, because everything there is public, and questions about a child should not be. Choose an email address that you do not mind being public, and put it into `game/privacy.html`, `game/terms.html` and `game/support.html`. The law may also ask for your postal address and phone number: COPPA, the American law on children's privacy, does, and so do several European countries.
3. **Are you a trader?** Both stores ask this because of the Digital Services Act of the European Union. The address, phone number and email address of a trader are shown in the store. Somebody who gives away a game as a hobby, without ads and purchases, usually is not a trader, but only you can answer this.
4. **Are the name and the ID right?** Check that nobody else has the rights to this name, or to one that sounds like it, for a game or a quiz show. Inside, the apps are called `com.karorpati.toytown`. After the first upload this ID can never be changed.

Have the privacy policy and the terms read by somebody who knows the law where you live. They describe exactly what this game does, but they are no legal advice. If you live in Europe, also look at the data processing agreements of [Vercel](https://vercel.com/legal/dpa) and [Upstash](https://upstash.com/trust/dpa.pdf).

## Before you build

1. Put the game on the web, as the [README](../README.md#put-it-on-the-web) describes. The stores ask for the web addresses of the privacy policy and the help page, and the apps find their online rooms there.
2. Write this web address and the address of your source code into `game/js/site.js`. Without the web address the apps work, but online play stays off in them, although the store texts promise it and the reviewers will want to try it.
3. The apps contain a copy of `game/`. After every later change there, run `npm run sync` before you build again.

## Google Play

You need a [Play Console](https://play.google.com/console) account (25 US dollars, once). **Personal accounts made after November 13, 2023 must first run a closed test: at least 12 testers have to join it and stay in it for 14 days in a row.** Only then can you ask for the release to everybody. Look for your testers early, and invite a few more in case somebody drops out.

### 1. Make your key

Google recognizes you by a key. Make it once and keep a copy in a safe place. It never belongs in the repository, and `.gitignore` keeps it out.

```sh
cd android
keytool -genkeypair -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Then write a file `android/keystore.properties`:

```properties
storeFile=upload.jks
storePassword=your password
keyAlias=upload
keyPassword=your password
```

### 2. Build the app

You need [Android Studio](https://developer.android.com/studio) for its building tools.

```sh
npm install
npx cap sync android
cd android && ./gradlew bundleRelease
```

The finished file is `android/app/build/outputs/bundle/release/app-release.aab`. For every later upload, raise `versionCode` in `android/app/build.gradle` by one.

### 3. Fill in the store page

Create the app as a **game**, free of charge, in English (United States).

| Field                                 | File in `store/google/en-US/`                                         |
| ------------------------------------- | --------------------------------------------------------------------- |
| App name                              | `title.txt`                                                           |
| Short description                     | `short_description.txt`                                               |
| Full description                      | `full_description.txt`                                                |
| App icon                              | `images/icon.png`                                                     |
| Feature graphic                       | `images/featureGraphic.png`                                           |
| Phone screenshots                     | `images/phoneScreenshots/`                                            |
| 7-inch and 10-inch tablet screenshots | `images/sevenInchScreenshots/`, `images/tenInchScreenshots/`          |
| Release notes                         | `changelogs/1.txt`                                                    |
| Category                              | Game, Board                                                           |
| Website, privacy policy               | https://karorpati.vercel.app and https://karorpati.vercel.app/privacy |
| Email address                         | Yours. Everybody can see it.                                          |

### 4. Answer the forms under "App content"

| Form                     | Answer                                                                                                                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Privacy policy           | https://karorpati.vercel.app/privacy                                                                                                                                                                                                                             |
| Ads                      | No                                                                                                                                                                                                                                                               |
| App access               | Everything can be used without a login. Add: "The area for grown-ups and online play open after solving a multiplication."                                                                                                                                       |
| Content rating           | Category "Game". No violence, fear, sexuality, bad language or drugs. No gambling, not even simulated: the dice only decide how far an animal walks, and nobody bets anything. Players cannot talk to each other or exchange content. No location, no purchases. |
| Target audience          | 5 and under, 6 to 8, 9 to 12. The app then has to follow Google's Families policy, for which it was made: no ads, no chat, and online play only after a grown-up has read the safety note and switched it on.                                                    |
| Advertising ID           | No, the app does not use it.                                                                                                                                                                                                                                     |
| Financial features       | None. The money is toy money.                                                                                                                                                                                                                                    |
| Health, news, government | No                                                                                                                                                                                                                                                               |
| Trader status            | See point 3 at the top. Google may ask for it in the settings of your account instead.                                                                                                                                                                           |

**Data safety**

| Question                                 | Answer                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Does the app collect or share user data? | Yes, only for online play                                                                                    |
| Which data?                              | App activity → Other actions (the moves of a game in an online room)                                         |
| Collected or shared?                     | Collected, not shared. Vercel and Upstash only work on our behalf.                                           |
| Processed only for a moment?             | No. A room is kept until the last player leaves, at most 24 hours after the last sign of life from a device. |
| Required or optional?                    | Optional. Online play is off until a grown-up switches it on.                                                |
| Why?                                     | App functionality                                                                                            |
| Encrypted on the way?                    | Yes                                                                                                          |
| Can people create an account?            | No                                                                                                           |
| Can people ask for deletion?             | The data is deleted automatically within 90 days (really about a day after the game)                         |

### 5. Test, then release

Upload the `.aab` under **Testing → Closed testing**, add your testers, and wait for the 14 days. Afterwards the console offers to apply for production.

## App Store

You need the [Apple Developer Program](https://developer.apple.com/programs/) (99 US dollars a year) and a Mac with Xcode 27 or newer.

### 1. Upload the app

1. Create the app in [App Store Connect](https://appstoreconnect.apple.com): iOS, English (U.S.), bundle ID `com.karorpati.toytown`, SKU `karorpati`.
2. On the Mac, run `npm install` and `npm run ios`. Xcode opens the project.
3. Click **App** on the left, then **Signing & Capabilities**, and choose your team.
4. Choose **Any iOS Device** at the top, then **Product → Archive**, then **Distribute App → App Store Connect**.

For every later upload, raise the build number (**General → Build**) by one.

### 2. Fill in the store page

| Field                                    | File in `store/apple/`                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Name, subtitle                           | `en-US/name.txt`, `en-US/subtitle.txt`                                                                                           |
| Promotional text, description            | `en-US/promotional_text.txt`, `en-US/description.txt`                                                                            |
| Keywords                                 | `en-US/keywords.txt`                                                                                                             |
| Support, marketing and privacy addresses | `en-US/support_url.txt`, `en-US/marketing_url.txt`, `en-US/privacy_url.txt`                                                      |
| Copyright                                | `copyright.txt`                                                                                                                  |
| iPhone 6.9-inch pictures                 | `screenshots/en-US/iphone-6.9/` (Apple shrinks them for smaller phones; `iphone-6.3/` is there if you want to add your own size) |
| iPad 13-inch pictures                    | `screenshots/en-US/ipad-13/`                                                                                                     |
| Notes for the review                     | `review_notes.txt`                                                                                                               |
| What's new                               | `en-US/release_notes.txt`. Apple asks for it only from the second version on.                                                    |
| Category                                 | Games: Board and Family                                                                                                          |
| Price                                    | Free                                                                                                                             |

The icon is already inside the app. Apple asks for a support page with a real way to reach you, so add your contact there first.

### 3. Answer the forms

| Form                 | Answer                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Made for Kids        | Yes, ages 6 to 8. An app that says it is for children has to be in this category. After the first approval, this choice stays.              |
| Age rating           | "None" or "No" everywhere, with the two exceptions below. The result should be 4+. The Kids Category allows 4+ and 9+.                      |
| App privacy          | Data is collected: User Content → **Gameplay Content**, for App Functionality, not linked to the user, not used for tracking. Nothing else. |
| Export compliance    | Nothing to do. The app says itself that it uses only ordinary encryption (https).                                                           |
| Content rights       | It contains work of others, and you have the right to use it: the licenses are in the app under For grown-ups → Credits.                    |
| Digital Services Act | Trader or not, see point 3 at the top. Without an answer the app cannot appear in the European Union.                                       |

The two exceptions in the age rating:

- **Contests: Infrequent.** Apple counts quizzes among them, and 4 of the 24 stops on the board are quiz stops.
- **Parental controls: Yes.** Only a grown-up can switch online play on.

There is no simulated gambling, because the dice only decide how far an animal walks and nobody bets anything. There are no loot boxes either, because the surprises cannot be bought.

Then choose the build you uploaded and send it for review.

## Making new pictures

`npm run icons` draws the icon, the start pictures and the feature graphic, and `npm run shots` plays the game to its best moments and makes all store pictures. Both use the game's own toys, so they always fit the newest version.
