# Running TripSmart

## Every time
Run these in the project folder, each in its own terminal.

```bash
npm run backend      # 1. wait for "TripSmart backend is running"
npm run mobile       # 2. then press i (iOS simulator), a (Android) or w (browser)
npm run admin        # 3. only when you need the admin panel: http://localhost:5199
```
Using Back4App instead of the local backend? Skip the first line.

## First time only
```bash
npm run install:all
cp mobile/.env.example mobile/.env
cp admin/.env.example admin/.env
```
In `mobile/.env`, replace the values with the three local lines at the bottom of that file:
```
EXPO_PUBLIC_PARSE_APP_ID=tripsmart-local
EXPO_PUBLIC_PARSE_JS_KEY=local-js-key
EXPO_PUBLIC_PARSE_SERVER_URL=http://localhost:1337/parse
```
**Admin account for the local backend:** register in the app, then
```bash
npm --prefix server run make-admin -- you@example.com
```

## On a real phone
1. Phone and computer on the same Wi-Fi.
2. `npm run backend` prints a line like `Phone (Wi-Fi)  http://192.168.1.159:1337/parse`. Put that address in `mobile/.env`. **It changes when you change networks**, so check it each time.
3. Stop and start `npm run mobile`, then scan the QR code.

Expo Go is enough to try the screens. Remote push needs a development build: [docs/PUSH_SETUP.md](docs/PUSH_SETUP.md). With that build installed, start with:
```bash
npm --prefix mobile run dev-client
```

## Useful shortcuts
| I want to | Command |
|---|---|
| Send the trip reminders now | `npm --prefix server run job -- sendTripReminders` |
| Check the weather for all trips now | `npm --prefix server run job -- checkTripWeather` |
| Ask Expo what was delivered | `npm --prefix server run job -- checkPushReceipts` |
| Read a "forgot password" mail locally | open the newest file in `server/.outbox/` |
| Start with an empty local database | stop the backend, delete `server/.data`, start it again |
| Run all tests | `npm test` |
| Deploy Cloud Code changes | `npm run deploy` |
| Show an API failure in the demo | Admin > Settings > Simulate a failure |

The job commands use the server in `server/.env`, or the local one when that file is missing.

## When something does not work
Most likely first.

| What you see | Reason and fix |
|---|---|
| App on the phone: "No connection" | The address in `mobile/.env` is `localhost` or from another network. Use the Wi-Fi address from `npm run backend`, restart Expo. |
| I changed `.env` and nothing happened | Expo reads it at start: `npm --prefix mobile start -- --clear`. Vite needs a restart too. |
| "The app has no server keys yet" | `mobile/.env` is missing or empty. |
| `EADDRINUSE: 1337` | The backend already runs in another terminal. `lsof -i :1337` shows it. |
| First load of a new city takes long or has no photos | Wikipedia allows 10 requests a minute without contact details. Photos are added when you open the city again later. Setting *API contact URL* in the admin panel raises the limit to 200. |
| Settings says "Remote alerts need a phone with a TripSmart development build" | You are in Expo Go, a simulator or a browser. See the push guide. |
| "This build has no Expo project id" | Run `npx eas-cli init` in `mobile/`, then build again. |
| Admin: "This account is not an administrator" | Run the `make-admin` command above, for the same server. |
| Back4App: "Invalid function" | The Cloud Code is not deployed: `npm run deploy`. |
| Back4App: "Permission denied" for everything | The setup did not run: `npm run setup`. |
| Warning about `NODE_TLS_REJECT_UNAUTHORIZED` | Your terminal turns certificate checks off. Run `unset NODE_TLS_REJECT_UNAUTHORIZED` and find out which program sets it. |
