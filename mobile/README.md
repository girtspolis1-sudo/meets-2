# meets.lv phone app (Expo)

React Native app for iOS and Android, Expo SDK 58, plain JavaScript. A demo: home, events, map, sports,
saved events (kept on the phone) and the event page. No accounts, following or notifications yet.

- Rules (filters, dates, prices, sports, icons) are the website's own pure functions, imported from `../lib`
  (`metro.config.js` watches that folder). A change there changes both.
- Events come from `https://meets.lv/api/events` (`?window=8` first, then all) and `/api/events/[id]`. Without
  a connection the last week kept on the phone is shown, else `data/snapshot.json`
  (`scripts/make-snapshot.mjs`). The web demo always shows the snapshot.
- The phone map (`src/event-map.jsx`) is the website's: MapLibre with OpenFreeMap tiles, in a web view, because
  the native MapLibre package does not run in Expo Go. Its page is `scripts/map-page.html`; run
  `node scripts/make-map-page.mjs` after changing it. When it cannot start, `src/system-map.jsx` (Apple or Google
  Maps) is shown. The web demo draws an outline (`src/event-map.web.jsx`).

## Commands

- `npm install`, then `npx expo start`: run on a phone with Expo Go (same Expo account on both).
- `npm run export:web && node scripts/web-demo.mjs`: the browser demo in `dist/demo`.
- `eas init`, `eas update:configure` once, then `npm run publish:demo`: publish the demo for Expo Go. Expo Go
  opens it for the project's owner and members of its Expo organization. `runtimeVersion` follows the SDK
  version, as Expo Go needs; use `appVersion` or `fingerprint` before the first store build.
