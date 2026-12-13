# Screen inventory

30 mobile screens and 8 admin screens. Pictures were taken from the running app with live data.

Some calls sit in shared code: `lib/session.tsx` and `components/`.

## Mobile
| # | Screen | File in `mobile/src/app/` | Main functions | Picture |
|---|---|---|---|---|
| 1 | Splash | `index.tsx` | getProfile | [open](screenshots/mobile/01-splash.png) |
| 2 | Onboarding | `onboarding.tsx` |  | [open](screenshots/mobile/02-onboarding.png) |
| 3 | Login | `(auth)/login.tsx` | Parse login | [open](screenshots/mobile/03-login.png) |
| 4 | Registration | `(auth)/register.tsx` | Parse sign-up, savePreferences | [open](screenshots/mobile/04-register.png) |
| 5 | Forgot password | `(auth)/forgot-password.tsx` | Parse password reset | [open](screenshots/mobile/05-forgot.png) |
| 6 | Home | `(tabs)/home.tsx` | getHome | [open](screenshots/mobile/06-home.png) |
| 7 | Explore | `(tabs)/explore.tsx` | exploreDestinations | [open](screenshots/mobile/07-explore.png) |
| 8 | Destination search | `search.tsx` | searchDestinations | [open](screenshots/mobile/08-search.png) |
| 9 | Destination details | `destination/[id]/index.tsx` | getDestination | [open](screenshots/mobile/09-destination.png) |
| 10 | Attractions | `destination/[id]/attractions.tsx` | recommendAttractions | [open](screenshots/mobile/10-attractions.png) |
| 11 | Attraction details | `attraction/[id].tsx` | getAttraction, saveActivity | [open](screenshots/mobile/11-attraction.png) |
| 12 | Favorites | `favorites.tsx` | listFavorites, toggleFavorite | [open](screenshots/mobile/12-favorites.png) |
| 13 | My trips | `(tabs)/trips.tsx` | listTrips, respondToInvite | [open](screenshots/mobile/13-trips.png) |
| 14 | Create trip | `trip/new.tsx` | createTrip | [open](screenshots/mobile/14-new.png) |
| 15 | Trip details | `trip/[id]/index.tsx` | getTripSummary | [open](screenshots/mobile/15-trip.png) |
| 16 | Edit trip | `trip/[id]/edit.tsx` | updateTrip, deleteTrip | [open](screenshots/mobile/16-edit.png) |
| 17 | Itinerary | `trip/[id]/itinerary.tsx` | getItinerary | [open](screenshots/mobile/17-itinerary.png) |
| 18 | Generate itinerary | `trip/[id]/generate.tsx` | generateItinerary | [open](screenshots/mobile/18-generate.png) |
| 19 | Edit itinerary | `trip/[id]/edit-itinerary.tsx` | saveActivity, reorderActivities, optimizeItinerary, deleteActivity | [open](screenshots/mobile/19-edit-itinerary.png) |
| 20 | Map | `trip/[id]/map.tsx` | getItinerary | [open](screenshots/mobile/20-map.png) |
| 21 | Weather | `trip/[id]/weather.tsx`, `destination/[id]/weather.tsx` | getWeather, checkWeather | [open](screenshots/mobile/21-weather.png) |
| 22 | Currency converter | `currency.tsx` | getCurrencies, convertCurrency | [open](screenshots/mobile/22-currency.png) |
| 23 | Budget dashboard | `trip/[id]/budget.tsx` | calculateTripBudget | [open](screenshots/mobile/23-budget.png) |
| 24 | Add expense | `trip/[id]/expense.tsx` | saveExpense, deleteExpense | [open](screenshots/mobile/24-expense.png) |
| 25 | Expense history | `trip/[id]/expenses.tsx` | listExpenses | [open](screenshots/mobile/25-expenses.png) |
| 26 | Packing checklist | `trip/[id]/packing.tsx` | listPacking, generatePackingList, savePackingItem | [open](screenshots/mobile/26-packing.png) |
| 27 | Travel companions | `trip/[id]/companions.tsx` | listTripMembers, inviteTripMember, updateTripMember, removeTripMember | [open](screenshots/mobile/27-companions.png) |
| 28 | Notification center | `(tabs)/alerts.tsx` | listNotifications, markNotificationsRead | [open](screenshots/mobile/28-alerts.png) |
| 29 | Profile | `(tabs)/profile.tsx` | updateProfile | [open](screenshots/mobile/29-profile.png) |
| 30 | Settings | `settings.tsx` | savePreferences, registerDevice, sendPushNotification | [open](screenshots/mobile/30-settings.png) |

Every screen that loads data has a loading, empty, error with retry, and offline state. Offline shows the last saved copy with its age. Light and dark: [home](screenshots/mobile/dark-home.png), [trip](screenshots/mobile/dark-trip.png), [itinerary](screenshots/mobile/dark-itinerary.png), [budget](screenshots/mobile/dark-budget.png). Service down: [weather](screenshots/mobile/failure-weather-service-down.png).

The numbered pictures come from the web build at phone size. The same app running natively in the iOS simulator: [home](screenshots/ios/home.png), [trip](screenshots/ios/trip.png), [itinerary](screenshots/ios/itinerary.png), [map](screenshots/ios/map.png), [budget](screenshots/ios/budget.png), [packing](screenshots/ios/packing.png), [destination](screenshots/ios/destination.png), [alerts](screenshots/ios/alerts.png), [settings](screenshots/ios/settings.png).

## Admin
| # | Screen | File in `admin/src/pages/` | What it does | Picture |
|---|---|---|---|---|
| 1 | Login | `Login.tsx` | Server checks the Admin role | [open](screenshots/admin/1-login.png) |
| 2 | Dashboard | `Dashboard.tsx` | Counts, jobs with *Run now*, admin activity | [open](screenshots/admin/2-dashboard.png) |
| 3 | User management | `Users.tsx` | Search, disable with confirmation, enable | [open](screenshots/admin/3-users.png) |
| 4 | Trip management | `Trips.tsx` | Metadata only | [open](screenshots/admin/4-trips.png) |
| 5 | Push notifications | `Push.tsx` | One person, or everyone after confirmation | [open](screenshots/admin/5-push.png) |
| 6 | API monitoring | `ApiMonitoring.tsx` | Calls, failures, times, cache | [open](screenshots/admin/6-api.png) |
| 7 | Notification history | `History.tsx` | Delivery status and receipts | [open](screenshots/admin/7-history.png) |
| 8 | Application settings | `Settings.tsx` | Limits, push switch, failure simulation, featured cities | [open](screenshots/admin/8-settings.png) |

More: [non-admin rejected](screenshots/admin/1-login-rejected.png), [confirm disabling](screenshots/admin/3-users-confirm.png), [confirm a broadcast](screenshots/admin/5-push-confirm.png).
