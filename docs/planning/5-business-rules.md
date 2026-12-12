# 5. Business rules

## Itinerary generation
1. The caller must be owner or editor. Trip is 1 to 30 days, has a destination, and interests come from the known list.
2. Attractions come from Overpass (or the fallback), are ranked by Wikidata popularity, and are cached.
3. `score = interests matched (10, +4 for a second) + 6·log10(1 + popularity) − 0.4·km from the centre`. A repeat of the same category costs points, so a day is not five churches.
4. Pick `days × daily limit` sights. The limit comes from the pace (relaxed 3, balanced 4, packed 6), capped by the admin setting.
5. Group them by distance into one cluster per day, with a size cap on each cluster.
6. Forecast available → rainy days get the clusters with the most indoor sights, then outdoor sights swap with indoor ones from dry days if that adds under 8 km. Beyond the 16-day horizon → no weather assumptions, and the app says so.
7. Walk each day nearest-neighbour. Start 09:30, realistic durations per category, travel time by distance, one hour for lunch, finish by 19:00. Whatever does not fit is dropped. No overlaps, no sight twice.
8. Regenerating replaces generated activities and **keeps the ones a person added**, planning around them.
9. Save, then send one "Itinerary ready" notification.

A day is *rainy* when: rain chance ≥ 60 % with ≥ 1 mm, or ≥ 5 mm, or a storm/snow code.

## Budget
- Each expense stores amount, currency, rate, rate date and the converted amount in the trip currency. The rate is that of the expense day.
- Totals are recalculated from the rows after every add, edit, delete, never incremented.
- First time spending reaches 80 % (admin setting) → one warning to all members. Changing the budget arms the warning again.
- Changing the trip currency converts the budget and every expense again.

## Packing
- Rules use nights, forecast, interests and whether the trip is abroad.
- Generating again adds what is missing and drops unchecked suggestions that no longer apply. Items a person added or checked are never touched.

## Invitations
- Only the owner invites, by e-mail, as viewer or editor. One membership per person per trip; inviting a declined person again re-opens the same row.
- An unregistered e-mail gets the invitation when it signs up. The owner is not told whether an e-mail has an account.
- Access starts on accept and ends at once on removal.

## Notifications
| Trigger | Type | Dedupe key |
|---|---|---|
| Trip starts within 3 days | `trip_reminder` | `reminder:<trip>:<startDate>:<user>` |
| Rain or worse expected tomorrow | `weather_alert` | `weather:<trip>:<date>:<user>` |
| Spending crosses 80 % | `budget_warning` | `budget:<trip>:<currency><budget>:<user>` |
| Invitation created | `trip_invitation` | `invite:<member>:<times invited>` |
| Itinerary saved | `itinerary_ready` | `itinerary:<trip>:<generation>:<user>` |

Order in `notify()`: claim the dedupe key → save history → check the opt-out → find active devices → send → store tickets. Tokens that Expo reports as `DeviceNotRegistered` are switched off. Receipts are checked 15 minutes later.
