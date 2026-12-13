# Cloud Code and jobs

Entry: [`cloud/main.js`](../cloud/main.js). No npm packages, so nothing has to be installed on Back4App.

| Folder | Content |
|---|---|
| `cloud/functions/` | 55 Cloud Functions by topic. Request and result: [API.md](API.md) |
| `cloud/lib/providers/` | One file for each travel API |
| `cloud/lib/http.js` | Every outside call: timeout, retry, log row, cache, old copy when the API is down |
| `cloud/lib/planner.js`, `packing.js`, `money.js`, `weatherRules.js`, `dates.js`, `geo.js` | Pure rules, tested without a database |
| `cloud/lib/push.js` | `notify()`: the only way a notification leaves the system |
| `cloud/triggers.js` | `beforeSave` and `beforeLogin` rules for accounts |
| `cloud/jobs.js` | Scheduled jobs |
| `cloud/schema.js` | Classes, permissions, indexes. Used by the setup script and the schema document |

## Functions required by the assignment
| Requirement | Function |
|---|---|
| Destination search | `searchDestinations` |
| Attraction recommendations | `recommendAttractions` |
| Generate itinerary | `generateItinerary` |
| Optimise itinerary | `optimizeItinerary` |
| Budget calculation | `calculateTripBudget` |
| Currency conversion | `convertCurrency` |
| Weather check | `checkWeather` |
| Packing list | `generatePackingList` |
| Invitations | `inviteTripMember`, `respondToInvite` |
| Notification dispatch | `sendPushNotification` |

## How an itinerary is made
1. Load sights of the city (stored for 30 days, 1 day when they come from the fallback) and the forecast.
2. Score each sight: interests, popularity, distance. Places that no longer exist are left out.
3. Choose as many as the pace allows (3, 4 or 6 a day), with variety between categories.
4. Group nearby sights into days. Wet days get indoor sights. Days beyond the 16-day forecast are marked as unknown, not guessed.
5. Order each day by the shortest route and set times with travel and a lunch break.
6. Activities a person added or changed stay, and new stops are planned around them.

## Jobs
Created by `npm run setup -- -- --schedules`. Times are UTC. They can also be set by hand in Back4App: *Server Settings > Background Jobs*.

| Job | When | What | Never twice because |
|---|---|---|---|
| `sendTripReminders` | daily, 13:00 | Trips that start within 3 days (admin setting) | key `reminder:<trip>:<start date>:<user>` |
| `checkTripWeather` | every 3 hours | Trips running tomorrow: rain, snow, storm, wind, heat, frost | key with trip, date and user |
| `checkPushReceipts` | every hour | Asks Expo what was delivered, turns off dead tokens, removes old logs | only looks at `sent` rows |

`Notification.dedupeKey` is checked again after saving, so two runs at the same moment still produce one message. Each run writes a `JobRun` row, visible on the admin dashboard.

Start one by hand: `npm --prefix server run job -- sendTripReminders`, or *Run now* on the dashboard.

## Security rules
- Functions start with `requireUser`, `requireTrip(request, id, level)` or `requireAdmin`.
- People who are not in a trip get "Trip not found", the same answer as for a trip that does not exist.
- The master key is used only inside Cloud Code after those checks. Clients never have it.
- Admin changes are written to `AdminLog`.
