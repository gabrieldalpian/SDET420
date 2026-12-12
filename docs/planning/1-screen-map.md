# 1. Screen map

## Mobile (30 screens)
Route files live in `mobile/src/app/`.

```
index (1 Splash)
 ├─ signed out ─ onboarding (2) ─ login (3) ─ register (4)
 │                                └─ forgot-password (5)
 └─ signed in ─ tab bar
     ├─ Home (6) ───────────── trip, destination, invitations
     ├─ Explore (7) ────────── search (8) ─ destination (9) ─ attractions (10) ─ attraction (11)
     │                         └─ favorites (12)
     ├─ Trips (13) ─────────── create trip (14) ─ trip details (15)
     │                              ├─ edit trip (16)
     │                              ├─ itinerary (17) ─ generate (18), edit itinerary (19)
     │                              ├─ map (20)
     │                              ├─ weather (21)
     │                              ├─ budget (23) ─ add expense (24), expense history (25)
     │                              ├─ packing (26)
     │                              └─ companions (27)
     ├─ Alerts (28) ────────── deep link to the related screen
     └─ Profile (29) ───────── settings (30), currency converter (22), favorites (12)
```

| # | Screen | Route | Main Cloud Function |
|---|---|---|---|
| 1 | Splash | `index` | `getProfile` |
| 2 | Onboarding | `onboarding` | none |
| 3 | Login | `(auth)/login` | Parse login |
| 4 | Registration | `(auth)/register` | Parse sign-up + `savePreferences` |
| 5 | Forgot password | `(auth)/forgot-password` | Parse password reset |
| 6 | Home | `(tabs)/home` | `getHome` |
| 7 | Explore | `(tabs)/explore` | `exploreDestinations` |
| 8 | Destination search | `search` | `searchDestinations` |
| 9 | Destination details | `destination/[id]` | `getDestination` |
| 10 | Attractions | `destination/[id]/attractions` | `recommendAttractions` |
| 11 | Attraction details | `attraction/[id]` | `getAttraction` |
| 12 | Favorites | `favorites` | `listFavorites`, `toggleFavorite` |
| 13 | My trips | `(tabs)/trips` | `listTrips`, `respondToInvite` |
| 14 | Create trip | `trip/new` | `createTrip` |
| 15 | Trip details | `trip/[id]` | `getTripSummary` |
| 16 | Edit trip | `trip/[id]/edit` | `updateTrip`, `deleteTrip` |
| 17 | Itinerary | `trip/[id]/itinerary` | `getItinerary` |
| 18 | Generate itinerary | `trip/[id]/generate` | `generateItinerary` |
| 19 | Edit itinerary | `trip/[id]/edit-itinerary` | `saveActivity`, `reorderActivities`, `deleteActivity`, `optimizeItinerary` |
| 20 | Map | `trip/[id]/map` | `getItinerary` |
| 21 | Weather | `trip/[id]/weather`, `destination/[id]/weather` | `getWeather`, `checkWeather` |
| 22 | Currency converter | `currency` | `convertCurrency` |
| 23 | Budget dashboard | `trip/[id]/budget` | `calculateTripBudget` |
| 24 | Add expense | `trip/[id]/expense` | `saveExpense` |
| 25 | Expense history | `trip/[id]/expenses` | `listExpenses`, `deleteExpense` |
| 26 | Packing checklist | `trip/[id]/packing` | `generatePackingList`, `savePackingItem` |
| 27 | Travel companions | `trip/[id]/companions` | `inviteTripMember`, `removeTripMember` |
| 28 | Notification center | `(tabs)/alerts` | `listNotifications` |
| 29 | Profile | `(tabs)/profile` | `updateProfile` |
| 30 | Settings | `settings` | `savePreferences`, `registerDevice` |

## Admin web (8 screens)
Login, Dashboard, Users, Trips, Push notifications, API monitoring, Notification history, Settings. Everything after login sits behind a server-side admin check.

Wireframes: [`../wireframes/wireframes.html`](../wireframes/wireframes.html)
