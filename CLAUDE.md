# TripSmart: rules for Claude Code

Smart travel planner. Student final project. The assignment spec is the source of truth; the design is in `docs/planning/`.

## Stack
| Part | Tech | Folder |
|---|---|---|
| Mobile | Expo SDK 58, React Native, Expo Router (`src/app`), TypeScript strict | `mobile/` |
| Backend | Back4App (Parse Server 7.5), CommonJS Cloud Code, no npm dependencies | `cloud/` |
| Admin | React + Vite + TypeScript | `admin/` |
| Local backend, setup scripts, tests | Parse Server 7.5 + MongoDB, `node --test` | `server/` |

## Architecture rules
1. Clients **never** write a class directly. Every write goes through a Cloud Function in `cloud/functions/`. CLPs block create/update/delete for clients.
2. Clients never call a travel API directly. Cloud Code calls it through `cloud/lib/http.js` so it is cached, logged, timed out and retried.
3. Every function that touches a trip starts with `requireTrip(request, tripId, level)`. Strangers get "Trip not found", never "forbidden", so ids do not leak.
4. Admin functions start with `requireAdmin(request)` and write an `AdminLog` row when they change something.
5. Trip data is readable through the per-trip role `trip_<id>`. Removing a member from the role revokes access to everything at once.
6. Money is an integer in minor units plus a currency code. Never store or add floats. Use `cloud/lib/money.js`.
7. Trip dates are `YYYY-MM-DD` strings (a calendar day, not an instant). Use `cloud/lib/dates.js`.
8. Notifications only go out through `notify()` in `cloud/lib/push.js` and always carry a `dedupeKey`.
9. Planner, packing, money, weather rules and dates are pure modules with unit tests. Keep Parse out of them.

## Secrets
- Master key only in `server/.env` (git-ignored). Never in `mobile/`, `admin/` or a commit.
- `EXPO_PUBLIC_*` and `VITE_*` values are public by definition: App ID and JS key only.

## Conventions
- Cloud: CommonJS, 2 spaces, single quotes, throw `Parse.Error` through helpers in `lib/errors.js`, messages written for the traveller.
- Mobile: screens stay thin. Data through `useCloud()` / `callCloud()`, colours only from `useTheme()`, every data screen handles loading, empty, error+retry and stale/offline.
- Read https://docs.expo.dev/versions/v58.0.0/ before touching an Expo API. Install with `npx expo install`.

## Before every commit
```bash
npm test                 # repo root: cloud unit + integration tests
npm run check            # typecheck + lint mobile, typecheck admin
```

## Workflow
Plan → one phase at a time (`docs/planning/7-implementation-plan.md`) → test → commit → add a line to `docs/DEVELOPMENT_LOG.md`.
