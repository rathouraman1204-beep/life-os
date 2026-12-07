# LIFE OS

Architect Your Future.

LIFE OS is a local-first workspace for finance, study, habits, goals, journaling, and planning. It starts with clearly marked demo data. Use the setup card or **Data & Backups** to remove it.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Use **Ctrl+K** or **Command+K** to navigate and **Quick add** to create common records. Set the profile, timezone, and daily study target in Settings. To choose a currency other than INR, remove demo records before adding financial records.

## Verify

```sh
npm test
npm run build
```

With Vite running on port 3000 and Chromium installed:

```sh
npm run test:browser
```

Set `CHROMIUM_PATH` if Chromium lives somewhere besides `/usr/bin/chromium`. Set `LIFE_OS_URL` if the test server uses a different address. The browser suite uses an isolated browser context and disposable test records.

The build is written to `dist`. Configure a static host to serve `index.html` on client-side routes.

## Data and privacy

Data persists in the current browser and site origin. IndexedDB is not an encrypted vault. Clearing browser storage can erase the workspace. Use **Data & Backups** to save a copy and keep it somewhere private. Restoring a backup replaces the current workspace after confirmation. The journal stays local unless you export it.

## Project notes

- [Architecture](ARCHITECTURE.md)
- [Design system](DESIGN_SYSTEM.md)
- [Data model](DATA_MODEL.md)
- [Implementation plan](IMPLEMENTATION_PLAN.md)
- [Implemented features, limitations, and roadmap](TASKS.md)
