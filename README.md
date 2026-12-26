<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/art/logo-dark.svg">
  <img src="public/art/logo.svg" alt="Gopher Gains" width="560">
</picture>

### Write down every set. Then lift a little more.

![Angular 22](https://img.shields.io/badge/Angular-22-121512?style=flat-square&logo=angular&logoColor=F0EFE7)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-304B37?style=flat-square&logo=typescript&logoColor=F0EFE7)
![Tailwind CSS 3](https://img.shields.io/badge/Tailwind_CSS-3-899184?style=flat-square&logo=tailwindcss&logoColor=121512)
![Keycloak](https://img.shields.io/badge/Keycloak-sign_in-121512?style=flat-square&logo=keycloak&logoColor=F0EFE7)

[The tour](#the-tour) · [What it does](#what-it-does) · [Run it](#run-it) · [Design](#design) · [The API](https://github.com/JuD4Mo/gopher-gains)

</div>

![Landing page: the Gopher Gains logo next to a gopher biting a barbell](docs/screenshots/landing.webp)

A training log that looks like a hardcore flyer. No badges, no streak emails, no social feed. You, the bar and the number you have to beat.

## The tour

**Routines are records.** A small cover in the list, the full one when you open it.

![Routines in a list, each with a small cover](docs/screenshots/routines.webp)

**Sessions are tour dates.**

![Sessions listed like the dates on a tour poster](docs/screenshots/sessions.webp)

**The workout is quiet.** Between sets you only need the clock, the weight and the next line.

![A workout in progress, dark theme, with the exercise being filled marked "Now"](docs/screenshots/workout-dark.webp)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/dashboard.webp" alt="Dashboard with a session still open"></td>
    <td width="50%"><img src="docs/screenshots/progress.webp" alt="Progress: the best bench press set of each session, as a line going up"></td>
  </tr>
  <tr>
    <td align="center"><em>Pick up where you left off</em></td>
    <td align="center"><em>Each exercise, session by session</em></td>
  </tr>
</table>

<div align="center">

**It fits in your pocket too.**

<img src="docs/screenshots/mobile.webp" alt="Dashboard, a routine and a workout on a phone" width="780">

<sub>Screenshots use sample data.</sub>

</div>

## What it does

| | Member | Admin |
|---|:---:|:---:|
| Log workouts: weight in kg or lb, reps, effort as RIR or RPE per set, warm-up sets, and failure | ✓ | ✓ |
| Log an exercise by time, in seconds instead of reps (a plank, for example) | ✓ | ✓ |
| See progress, best sets and weekly volume in sets and tonnage, by muscle and exercise | ✓ | ✓ |
| Create routines and choose the order of their exercises | ✓ | ✓ |
| Edit their own profile and password | ✓ | ✓ |
| Light and dark theme | ✓ | ✓ |
| Add an exercise the catalog lacks, seen only by them | ✓ | |
| Manage the exercise catalog | | ✓ |
| Manage default routines | | ✓ |
| Manage members and assign routines | | ✓ |

Sign up, email verification and password recovery run on Keycloak. Tokens are sent only to the API.

### Exercises of your own

When the exercise someone does is not in the catalog, they make it. The form asks for the name first and shows the exercises that look like it ("These exercises are already in the app"); only after "None of these" does it ask for the rest, so the same exercise is not made twice. The routine and workout pickers link to it ("Not in the list? Make it") and come back once it is made. Only its owner sees it, marked *Your own*, with a *Yours* tab in the list.

### Without internet

A member can train without a connection: start and finish sessions, and log, edit and delete sets. Routines, exercises and progress still show, from what the app read last time; routines change only online.

- The member's sessions and sets live on the device (IndexedDB, with [Dexie](https://dexie.org)), one database per person. Every change is saved there first and sent to the API's `/sync` endpoints in the background: on start, when the connection comes back, after each change and every minute. The top bar says where things stand: *Synced*, *Offline · 3 to sync*.
- Other reads are kept on the device too, and the app prepares the exercises and routines a workout needs right after sign in.
- Signing in needs internet the first time; using the app without an account does not (below). The app asks Keycloak for `offline_access`, so the session lasts while the app is used at least every 30 days. The tokens are kept in `localStorage`: anyone who can run code in the page, or who has the unlocked device, can use them. *Sign out* removes them and the local copy, unless some changes were never sent.
- In builds, a service worker keeps the app's files, so the web version opens without internet and can be installed (`manifest.webmanifest`).
- Admins work online only, as before.

### Without an account

*Start without an account* on the home page opens the app straight away, with no server at all: the phone app works this way from its first start.

- Sessions, sets and routines live in the device database `gopher-gains-guest`. The app never calls Keycloak or the API in this mode, and the top bar says *Only on this device*.
- The exercise catalog ships inside the app, in English and Spanish ([`core/offline/catalog.ts`](src/app/core/offline/catalog.ts), loaded only in this mode). Write it again from the database with `sh tools/make-catalog.sh` after the exercises or their translations change.
- Exercises of one's own are kept on the device too, with negative ids.
- Signing in or creating an account (from *Account*) moves everything to the account: one's own exercises and the routines are created on the API, and the sessions and sets are sent by the sync like any offline change. Catalog exercises are matched by their English name, so a server that numbers them differently still works; sets of an exercise the server does not have are left out.
- *Backup* on the account page saves everything to a JSON file ([`core/offline/backup.ts`](src/app/core/offline/backup.ts)) and restores it. Restoring only adds: of two versions of the same session, set or exercise the newer one stays, and a routine that is on the device is left as it is. In the Android app the file goes out through the share menu (`MainActivity.kt`), because a web view cannot download.
- Deleted routines and sessions go to the *Trash* for 30 days ([`core/offline/trash.ts`](src/app/core/offline/trash.ts)); a set, or an exercise taken out of a routine, has an *Undo* right after instead of a question. Only without an account: with one, the API deletes at once. The trash is in the backup, and does not move to an account.
- *Erase my data* on the account page deletes it and goes back to the start.
- Keycloak now starts only when someone signs in, or comes back from signing in, or has a saved session. Before, it started on every visit and could hold a phone without a server on a blank screen.

### English and Spanish

The app speaks English and Spanish. It starts in the device's language and can be switched from the home page, the menu or *Account*; switching reloads the app.

- Texts are written in English in the code and go through `t()` (or the `| t` pipe in templates). The English text is the key of the Spanish dictionary, [`core/i18n/es.ts`](src/app/core/i18n/es.ts); a text missing there shows in English. Values go in braces: `t('Log set {n}', { n })`, and `plural(n, '{n} set', '{n} sets')` picks the singular.
- The shared components (page head, empty state, error, toast, confirm dialog, tabs, figures) translate what they are given, so a page passes plain English.
- Dates and numbers follow the language. The API sends exercise names and descriptions in the app's language (the `Accept-Language` header, added by `core/i18n/lang.interceptor.ts`); execution tips are English only for now. Searches find an exercise by its name in either language, with or without accents.
- To add a text: write it in English with `t`, and add the Spanish line to `es.ts`.

## Run it

You need **Node.js 24**, the [API](https://github.com/JuD4Mo/gopher-gains) running on `:8080` and Keycloak on `:8081`. The realm it expects is described in the [API README](https://github.com/JuD4Mo/gopher-gains#authentication).

```bash
git clone https://github.com/JuD4Mo/gopher-gains-front.git
cd gopher-gains-front
npm ci
npm start
```

Open **http://localhost:4200**.

The defaults work for local development. To change them, copy `.env.template` to `.env`:

| Variable | Default |
|---|---|
| `NG_APP_API_URL` | `http://localhost:8080/api/v1` |
| `NG_APP_TITLE` | `Gopher Gains` |
| `NG_APP_KEYCLOAK_URL` | `http://localhost:8081` |
| `NG_APP_KEYCLOAK_REALM` | `gopher-gains` |
| `NG_APP_KEYCLOAK_CLIENT` | `gopher-gains-web` |
| `NG_APP_ACCOUNTS` | `on`; `off` when there is no server to sign in to |

These values end up in the browser, so never put secrets here.

| Command | What it does |
|---|---|
| `npm start` | Dev server |
| `npm run build` | Production build |
| `npm run build:web` | Production build without accounts, for a static host |
| `python3 tools/make-art.py` | Draws the art again |
| `sh tools/make-catalog.sh` | Writes the exercise catalog for the app without an account, from the compose database |
| `npm run tauri dev` | Desktop app on top of the dev server |
| `npm run tauri build` | Desktop installer |
| `sh tools/build-apk.sh` | Android app in Docker, nothing for Android installed here: a signed APK in `dist/gopher-gains.apk`. Options (own signing key, servers, emulator) at the top of the script |
| `npm run tauri android build -- --apk` | Android app (needs the Android SDK and NDK, `ANDROID_HOME` and `NDK_HOME`); the project is in `src-tauri/gen/android` |

### On the web, and on an iPhone

`npm run build:web` makes a version with no accounts (`NG_APP_ACCOUNTS=off`): it needs no API and no Keycloak, only a static host with HTTPS. On Cloudflare it is a Worker with static files only (`wrangler.jsonc`), connected to this repository with:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `npm run build:web` |
| Deploy command | `npx wrangler deploy` |

`.node-version` picks Node. Every push to `main` publishes. Leave Cloudflare Web Analytics off: it changes `index.html`, and the service worker rejects a file that is not the one it was built with. Keep the address once people use it, since the data on each device belongs to it.

An iPhone installs it from Safari: *Share*, then *Add to Home Screen*. The installed app keeps its data apart from Safari's. iOS has no vibration for web apps, so the end of a rest only shows on screen.

### Desktop app

[Tauri 2](https://v2.tauri.app) wraps the same Angular app in a native window, using the system web view, so the installer is a few MB. The Rust side lives in `src-tauri/`.

You need [Rust](https://rustup.rs) and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your system. On Windows that is the Microsoft C++ Build Tools; WebView2 already comes with Windows 10 and 11.

```bash
npm run tauri dev     # opens a window on http://localhost:4200, so npm start must be running
npm run tauri build   # installers end up in src-tauri/target/release/bundle/
```

The built app serves itself from **http://localhost:4300** (`tauri-plugin-localhost`). Keycloak only sends the login back to http(s) addresses, and Tauri's own `tauri://localhost` is not one on macOS and Linux. So `http://localhost:4300` has to be an allowed origin in the API (`APP_SERVER.CORS_ALLOWED_ORIGINS`) and a redirect URI and web origin of the `gopher-gains-web` client in Keycloak. The realm in the launcher repo already has both. If another program is using port 4300, the app does not open.

**Releases without Rust on your machine.** `.github/workflows/desktop-release.yml` builds the installers for Windows, macOS (Apple silicon and Intel) and Linux on GitHub and attaches them to a published release. Raise `version` in `src-tauri/tauri.conf.json`, then push a tag (`git tag v0.1.0 && git push origin v0.1.0`), or run it from the Actions tab. The app talks to the servers in the repository variables `NG_APP_API_URL` and `NG_APP_KEYCLOAK_URL`; without them it uses localhost, which only works on a machine that runs the stack. The installers are not signed, so Windows warns before the first run.

The icons in `src-tauri/icons` come from `src-tauri/icon-source.svg`, the gopher sticker on the dark ground. It draws the sticker as a linked image, which many converters skip (they give an empty dark square), so export it with a browser: open it in Chrome and save it as `src-tauri/icon.png` at 1024 px, then run `npm run tauri icon src-tauri/icon.png`.

Android reads its own copies, in `src-tauri/gen/android/app/src/main/res`: an adaptive icon (the sticker alone on a transparent `ic_launcher_foreground`, at 60 % so no mask cuts it, over the `ic_launcher_background` colour `#121512`) and round and square ones for older phones. `tauri icon` does not write them there; copy them from `src-tauri/icons/android`. The web app's are `public/favicon.ico` and `public/icons` (`maskable-512.png` has the sticker smaller, for phones that crop it).

## Design

Loud where you look, quiet where you work. The landing and the empty pages shout like a flyer. The pages where you log sets stay out of the way. The landing also greets you for a moment each time the app opens, even when you are already signed in; a tap skips it.

<div align="center">
<table>
  <tr>
    <td align="center"><img src="public/art/gopher-sticker.svg" width="150" alt="Gopher biting a barbell"></td>
    <td align="center"><img src="public/art/moth-sticker.svg" width="150" alt="Moth with a dumbbell body"></td>
    <td align="center"><img src="public/art/bell-sticker.svg" width="150" alt="Kettlebell with fangs"></td>
    <td align="center"><img src="public/art/flower-sticker.svg" width="150" alt="Flower"></td>
  </tr>
</table>
</div>

Every drawing, logo included, comes out of one Python script: [`tools/make-art.py`](tools/make-art.py).

| Forest | Deep Green | Bone | Charcoal | Muted Sage |
|:---:|:---:|:---:|:---:|:---:|
| ![](https://img.shields.io/badge/-172019-172019?style=for-the-badge) | ![](https://img.shields.io/badge/-304B37-304B37?style=for-the-badge) | ![](https://img.shields.io/badge/-F0EFE7-F0EFE7?style=for-the-badge) | ![](https://img.shields.io/badge/-202220-202220?style=for-the-badge) | ![](https://img.shields.io/badge/-899184-899184?style=for-the-badge) |

Type is Archivo and Courier Prime, plus four display faces used only on routine covers. The full system is in [DESIGN.md](DESIGN.md).

The mood comes from early-2010s hardcore flyers and from Title Fight's *Floral Green* and *Hyperview*. This project is not affiliated with the band, and all its art is original.

## Inside

```
public/art/            drawings and logo
docs/screenshots/      images of this README
src/app/
  core/                session, guards, theme and layout
  core/offline/        local database, sync, offline reads and the app without an account
  core/i18n/           English and Spanish: t(), the t pipe and the Spanish dictionary
  features/            one folder per page
  models/              API types
  services/            API calls
  shared/              components, dates and numbers
src/styles.css         colors, type and base styles
tools/                 environment, art and catalog scripts
```
