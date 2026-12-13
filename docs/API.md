# API documentation

## Calling a function
```
POST {server}/functions/{name}
X-Parse-Application-Id: <app id>
X-Parse-Javascript-Key: <javascript key>
X-Parse-Session-Token: <session of the signed-in person>
Content-Type: application/json
```
```json
{ "query": "Lisbon" }
```
The answer is `{"result": {...}}`, or `{"code": 101, "error": "Trip not found."}`.

Registration, sign-in, password reset and sign-out use the standard Parse endpoints `/users`, `/login`, `/requestPasswordReset` and `/logout`.

| Code | Meaning |
|---|---|
| 101 | Not found, or you are not part of it |
| 119 | Not allowed for your role, or the account is disabled |
| 142 | A value is missing or wrong. The text says which |
| 209 | Session ended |
| **1001** | A travel service is down and there is no saved copy |
| **1002** | Needs confirmation: new dates would remove planned activities |

**Conventions.** Money is an integer in the smallest unit (`12.50 EUR` is `1250`, `1500 JPY` is `1500`). Dates are `YYYY-MM-DD`, times `HH:MM` local to the city. Answers with outside data contain `fetchedAt`, and `stale: true` when the saved copy is old because the service is down.

**Who**: *user* = signed in, *viewer / editor / owner* = at least that role in the trip, *admin* = Admin role.

## Account
| Function | Who | Parameters | Result |
|---|---|---|---|
| `getProfile` | user | | `user, preferences, isAdmin` |
| `updateProfile` | user | `displayName?, homeCity?` | `user` |
| `savePreferences` | user | `interests?, homeCurrency?, pace?, units?, alerts?` | `preferences` |
| `registerDevice` | user | `expoToken, platform` | the token now belongs to this person only |
| `unregisterDevice` | user | `expoToken` | |

## Discovery
| Function | Who | Parameters | Result |
|---|---|---|---|
| `getHome` | user | | `trips, tripCount, invitations, unread, recommended` |
| `exploreDestinations` | user | `interest?` | featured cities, best match first |
| `searchDestinations` | user | `query` (2+ letters), `filter?`: `all, capitals, large` | `results, fetchedAt` |
| `getDestination` | user | `destinationId` | `destination, weather, holidays` |
| `recommendAttractions` | user | `destinationId, interests?, category?, indoor?, text?, refresh?` | `attractions, total, source, fetchedAt, stale` |
| `getAttraction` | user | `attractionId` | `attraction, article` |
| `toggleFavorite` | user | `destinationId` or `attractionId`, `favorite?` | `favorite` |
| `listFavorites` | user | | `destinations, attractions` |

## Trips
| Function | Who | Parameters | Result |
|---|---|---|---|
| `listTrips` | user | | `upcoming, past, invitations` |
| `createTrip` | user | `destinationId, startDate, endDate` (30 days at most), `budget, currency, interests, pace, title?, notes?` | `trip` |
| `getTripSummary` | viewer | `tripId` | `trip, stats, focus, weather, holidays` |
| `updateTrip` | owner | `tripId` + changed fields, `confirmRemoveDays?` | `trip, removedActivities, budget`. A new currency converts budget and expenses |
| `deleteTrip` | owner | `tripId, confirm: true` | deletes everything in the trip |

## Itinerary
Each answer contains the full itinerary: `trip, days[{date, weather, holidays, activities, distanceKm}], weatherAvailable`.

| Function | Who | Parameters |
|---|---|---|
| `getItinerary` | viewer | `tripId` |
| `generateItinerary` | editor | `tripId, interests?, pace?, dayStart?` (06:00 to 14:00). Adds `generated{planned, kept, wetDays, daysWithoutForecast, source}` |
| `saveActivity` | editor | `tripId, activityId?, date?, attractionId?, title, category, startTime?, duration, notes?`. Refuses overlaps |
| `deleteActivity` | editor | `tripId, activityId` |
| `reorderActivities` | editor | `tripId, date, activityIds` |
| `optimizeItinerary` | editor | `tripId, date?`. One day, or all days. Adds `optimized{changed, beforeKm, afterKm}` |

## Money
| Function | Who | Parameters | Result |
|---|---|---|---|
| `getCurrencies` | user | | `currencies[{code, name}]` |
| `convertCurrency` | user | `amount, from, to, date?` | `converted, rate, rateDate, fetchedAt, stale, source` |
| `calculateTripBudget` | viewer | `tripId` | `trip, budget{spent, remaining, byCategory, byPerson, warning...}` |
| `listExpenses` | viewer | `tripId, category?, creatorId?` | `expenses, people, total` |
| `saveExpense` | editor | `tripId, expenseId?, title, amount, currency, category, spentOn` | `expense, budget`. Uses the rate of `spentOn`. Others' expenses: owner only |
| `deleteExpense` | editor | `tripId, expenseId` | `budget` |

## Weather and packing
| Function | Who | Parameters | Result |
|---|---|---|---|
| `getWeather` | user / viewer | `destinationId` or `tripId` | `current, days, horizon, fetchedAt, stale` |
| `checkWeather` | viewer | `tripId` | adverse days. Sends an alert when tomorrow is a trip day with bad weather |
| `listPacking` | viewer | `tripId` | `items, completed` |
| `generatePackingList` | editor | `tripId` | `items, added, removed, usedForecast`. Keeps own and ticked items |
| `savePackingItem` | editor | `tripId, itemId?, label?, completed?, quantity?` | `item` |
| `deletePackingItem` | editor | `tripId, itemId` | |

## Companions
| Function | Who | Parameters | Result |
|---|---|---|---|
| `listTripMembers` | viewer | `tripId` | `trip, members` |
| `inviteTripMember` | owner | `tripId, email, role`: `viewer, editor` | sends a notification, or waits until that e-mail registers |
| `respondToInvite` | invited person | `memberId, accept` | `tripId` |
| `updateTripMember` | owner | `tripId, memberId, role` | `members` |
| `removeTripMember` | owner, or yourself | `tripId, memberId` | access ends at once |

## Notifications
| Function | Who | Parameters | Result |
|---|---|---|---|
| `listNotifications` | user | | `notifications, unread` |
| `markNotificationsRead` | user | `ids` or `all: true` | `updated, unread` |
| `sendPushNotification` | user | `target: "me"` | test message to the own phones |
| `sendPushNotification` | admin | `target`: e-mail or `"all"`, `title, message, route, requestId, confirm` | `recipients, sent, statuses`. `all` needs `confirm: true`; the same `requestId` never sends twice |

Data inside a push message: `{"route": "/trip/<id>/budget", "type": "budget_warning", "notificationId": "..."}`.

## Administration
All *admin*. Lists have 25 rows: `total, page, pages`.

| Function | Parameters |
|---|---|
| `adminMe` | |
| `adminDashboard` | |
| `adminListUsers` | `search?, status?`: `active, disabled`, `page?` |
| `adminSetUserStatus` | `userId, disabled, confirm`. Ends all sessions. Not for yourself or other admins |
| `adminListTrips` | `status?`: `upcoming, active, past`, `page?`. No budgets, notes or plans |
| `adminApiUsage` | `hours`: `1, 24, 168` |
| `adminListNotifications` | `status?, type?, page?` |
| `adminCheckReceipts` | |
| `adminGetSettings`, `adminSaveSettings` | `settings` |
| `adminRunJob` | `job` |

## Outside services
Addresses, limits and licences: [planning/3-api-inventory.md](planning/3-api-inventory.md).
