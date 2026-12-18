# TripSmart

Smart travel planner and trip companion. Search a real city, get a multi-day plan built around your interests, pace and the forecast, track spending in any currency, share the trip, and get push alerts.

| Part | Technology | Folder |
|---|---|---|
| Mobile app, 30 screens | Expo SDK 58, React Native, Expo Router, TypeScript | [`mobile/`](mobile) |
| Backend, 55 Cloud Functions and 3 jobs | Back4App (Parse Server 7.5), JavaScript Cloud Code | [`cloud/`](cloud) |
| Admin panel, 8 screens | React, Vite, TypeScript | [`admin/`](admin) |
| Local backend, setup scripts, tests | Node, Parse Server, `node --test` | [`server/`](server) |

![Home, trip, itinerary and map on iOS](docs/screenshots/overview.png)

## Run it in five minutes
No account needed: the repository has its own local backend.

```bash
npm run install:all
cp mobile/.env.example mobile/.env      # then use the three "Local backend" lines in that file
cp admin/.env.example admin/.env
npm run backend                         # terminal 1
npm run mobile                          # terminal 2, then press i, a or w
npm run admin                           # terminal 3, http://localhost:5199
```
Details, phone setup and troubleshooting: [RUNNING.md](RUNNING.md).

## Deploy to Back4App
1. **Create an app** at back4app.com with Parse Server **7.5 or 8.6** (the live app runs 8.6). Copy the keys from *App Settings > Security & Keys*.
2. **Keys.** Copy `server/.env.example` to `server/.env` and fill in all four lines. This is the only place for the master key, and git ignores the file.
3. **Link a folder** (asks which app to use, choose the existing one):
   ```bash
   b4a new --loc deploy
   ```
   No Back4App account key? Put the app's own keys in `deploy/config/global.json` instead. Git ignores the folder, because this file holds the master key:
   ```json
   { "global": { "parseVersion": "latest" },
     "applications": { "TripSmart": { "applicationId": "...", "masterKey": "..." }, "_default": { "link": "TripSmart" } } }
   ```
4. **Deploy the Cloud Code, then create classes, permissions, indexes and schedules:**
   ```bash
   npm run deploy
   npm run setup -- -- --schedules
   ```
   Both are safe to run again.
5. **Point the clients at Back4App:** App ID and JavaScript key in `mobile/.env` and `admin/.env`, server `https://parseapi.back4app.com`. Restart Expo and Vite.
6. **First administrator:** register in the app, then
   ```bash
   npm --prefix server run make-admin -- you@example.com
   ```
7. **Check it with the real APIs:** `npm run smoke`. The result is written to `docs/evidence/live-run.md`.
8. **Admin panel online** (optional): turn on web hosting for the app in Back4App, then `npm run deploy -- --admin`.
9. **Recommended:** turn on e-mail verification in Back4App, then *Only verified e-mail addresses can accept invitations* in the admin settings.

Push on a real phone needs a development build: [docs/PUSH_SETUP.md](docs/PUSH_SETUP.md).

## Environment files
| File | Holds | Secret |
|---|---|---|
| `mobile/.env` | App ID, JavaScript key, server URL | No, ships inside the app |
| `admin/.env` | The same three values | No, ships to the browser |
| `server/.env` | The same plus the **master key** | **Yes**, git-ignored |

The clients cannot write to the database. Class permissions allow reading only, each trip is readable by its own role, and every change goes through a Cloud Function that checks who is asking.

## Tests
```bash
npm test          # 22 unit + 26 integration tests for the backend, 17 for the app
npm run check     # TypeScript and lint
npm run smoke     # the whole flow against the real travel APIs
npm run journey   # clicks through the app in Chrome, needs "npm run backend" running
```

## Documents
| Deliverable | Where |
|---|---|
| Planning package and wireframes | [docs/planning/](docs/planning), [docs/wireframes/wireframes.pdf](docs/wireframes/wireframes.pdf) |
| Database schema | [docs/planning/2-database-schema.md](docs/planning/2-database-schema.md) |
| API documentation | [docs/API.md](docs/API.md) |
| Cloud Code and jobs | [docs/CLOUD_CODE.md](docs/CLOUD_CODE.md) |
| Screen inventory with pictures | [docs/SCREENS.md](docs/SCREENS.md) |
| Test results | [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) |
| Development log | [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) |
| Demo video script | [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) |
| Evidence | [docs/evidence/](docs/evidence) |

## Data sources
Weather and city search: [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Texts, photos and popularity: [Wikipedia](https://www.wikipedia.org) (CC BY-SA) and [Wikidata](https://www.wikidata.org) (CC0). Exchange rates: [Frankfurter](https://frankfurter.dev). Public holidays: [Nager.Date](https://date.nager.at). Places: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Map: [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, drawn with MapLibre.
