# 2. Database schema (Back4App)

Generated from `cloud/schema.js` with `npm run schema-doc`. Do not edit by hand.
Every class also has `objectId`, `createdAt`, `updatedAt` and `ACL`.

```mermaid
erDiagram
  _User ||--|| UserPreferences : has
  _User ||--o{ Trip : owns
  _User ||--o{ TripMember : "is member"
  _User ||--o{ Favorite : saves
  _User ||--o{ Notification : receives
  _User ||--o{ DeviceToken : registers
  Destination ||--o{ Attraction : contains
  Destination ||--o{ Trip : "is visited in"
  Destination ||--o{ Favorite : "saved as"
  Attraction ||--o{ Favorite : "saved as"
  Attraction ||--o{ Activity : "is stop in"
  Trip ||--o{ TripMember : has
  Trip ||--o{ ItineraryDay : has
  ItineraryDay ||--o{ Activity : has
  Trip ||--o{ Expense : has
  Trip ||--o{ PackingItem : has
  Trip ||--o{ Notification : about
```

## _User
Built-in account. `username` is the lower-case e-mail.  
**Row access:** The user only. **Client writes:** own row only.

| Field | Type | Notes |
|---|---|---|
| displayName | String | Name shown to travel companions |
| homeCity | String | Home city, free text |
| disabled | Boolean | Set by an admin. Blocks sign-in |

## UserPreferences
One row per user.  
**Row access:** The user. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| user | Pointer → _User | Owner |
| interests | Array | Subset of the interest list, e.g. `food`, `art` |
| homeCurrency | String | ISO 4217 code |
| alerts | Object | `push`, `trip_reminder`, `weather_alert`, `budget_warning`, `trip_invitation`, `itinerary_ready`, `announcement` → boolean |
| pace | String | `relaxed`, `balanced` or `packed` |
| units | String | `metric` or `imperial` |
| uniqueKey | String | User id. One row per user |

Indexes: `{_p_user:1}`, `{uniqueKey:1}`

## Destination
A city from the geocoding API, enriched with Wikipedia text and photo.  
**Row access:** Public data. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| name | String | City name |
| country | String | Country name |
| countryCode | String | ISO 3166-1 alpha-2 |
| region | String | State or district |
| latitude | Number |  |
| longitude | Number |  |
| sourceId | String | GeoNames id from Open-Meteo. Unique |
| timezone | String | IANA name |
| population | Number |  |
| summary | String | Wikipedia intro |
| imageUrl | String | Wikipedia thumbnail |
| wikiUrl | String | Article link (attribution) |
| tags | Array | Interests this city is featured for |
| infoFetchedAt | Date | When the Wikipedia data was read |
| attractionsFetchedAt | Date | When sights were last loaded |
| attractionsSource | String | `overpass` or `wikipedia` (fallback) |

Indexes: `{sourceId:1}`

## Attraction
A point of interest near a destination.  
**Row access:** Public data. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| destination | Pointer → Destination |  |
| sourceId | String | `osm:node/123` or `wiki:456`. Unique per destination |
| name | String |  |
| category | String | `museum`, `historic`, `park`, ... |
| latitude | Number |  |
| longitude | Number |  |
| indoor | Boolean | Good for rainy days |
| interests | Array | Interests it matches |
| popularity | Number | Number of Wikipedia language editions |
| hidden | Boolean | No longer listed by the source. Kept because trips may point at it |
| wikidataId | String |  |
| wikiTitle | String | English article title |
| summary | String | Short description |
| imageUrl | String |  |
| address | String |  |
| openingHours | String | OSM opening_hours text |
| website | String |  |

Indexes: `{_p_destination:1,popularity:-1}`

## Trip
A trip. The central object.  
**Row access:** Role `trip_<id>`. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| owner | Pointer → _User |  |
| destination | Pointer → Destination |  |
| title | String |  |
| startDate | String | `YYYY-MM-DD`, a calendar day |
| endDate | String | `YYYY-MM-DD`, inclusive |
| budget | Number | Integer, minor units of `currency` |
| currency | String | ISO 4217 |
| spent | Number | Integer, minor units. Recalculated from Expense |
| interests | Array |  |
| pace | String | `relaxed`, `balanced` or `packed` |
| notes | String |  |
| itineraryVersion | Number | How many times the itinerary was generated |

Indexes: `{_p_owner:1,startDate:1}`, `{startDate:1}`

## TripMember
Membership or invitation.  
**Row access:** Role `trip_<id>` and the invited user. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| trip | Pointer → Trip |  |
| user | Pointer → _User | Empty until the e-mail has an account |
| invitedEmail | String | Lower case |
| role | String | `owner`, `editor` or `viewer` |
| status | String | `pending`, `accepted`, `declined` or `removed` |
| invitedBy | Pointer → _User |  |
| inviteCount | Number | Times invited |
| uniqueKey | String | `<trip>:<email>`. Prevents duplicates |

Indexes: `{uniqueKey:1}`, `{_p_user:1,status:1}`, `{_p_trip:1}`, `{invitedEmail:1}`

## ItineraryDay
One day of a trip.  
**Row access:** Role `trip_<id>`. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| trip | Pointer → Trip |  |
| date | String | `YYYY-MM-DD` |
| weather | Object | Forecast used when planning, or empty |
| uniqueKey | String | `<trip>:<date>` |

Indexes: `{_p_trip:1,date:1}`, `{uniqueKey:1}`

## Activity
One stop in a day.  
**Row access:** Role `trip_<id>`. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| trip | Pointer → Trip |  |
| day | Pointer → ItineraryDay |  |
| attraction | Pointer → Attraction | Empty for free-text activities |
| title | String |  |
| category | String |  |
| startTime | String | `HH:MM`, local time |
| duration | Number | Minutes |
| order | Number | Position in the day, from 0 |
| indoor | Boolean |  |
| latitude | Number |  |
| longitude | Number |  |
| notes | String |  |
| source | String | `generated` or `manual` |

Indexes: `{_p_trip:1}`, `{_p_day:1,order:1}`

## Expense
One purchase. Both the original and the converted amount are stored.  
**Row access:** Role `trip_<id>`. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| trip | Pointer → Trip |  |
| creator | Pointer → _User |  |
| title | String |  |
| amount | Number | Integer, minor units of `currency` |
| currency | String | ISO 4217 |
| category | String | `food`, `transport`, `lodging`, `activities`, `shopping`, `other` |
| convertedAmount | Number | Integer, minor units of `tripCurrency` |
| tripCurrency | String | Trip currency at conversion time |
| rate | Number | 1 `currency` in `tripCurrency` |
| rateDate | String | Day of the rate |
| spentOn | String | `YYYY-MM-DD` |

Indexes: `{_p_trip:1,spentOn:-1}`

## Favorite
Saved city or sight.  
**Row access:** The user. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| user | Pointer → _User |  |
| destination | Pointer → Destination | Set for a city |
| attraction | Pointer → Attraction | Set for a sight |
| uniqueKey | String | `<user>:<kind>:<id>`. Prevents duplicates |

Indexes: `{uniqueKey:1}`, `{_p_user:1}`

## PackingItem
Checklist item.  
**Row access:** Role `trip_<id>`. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| trip | Pointer → Trip |  |
| label | String |  |
| category | String |  |
| quantity | Number |  |
| completed | Boolean |  |
| source | String | `suggested` or `manual` |
| uniqueKey | String | `<trip>:<label in lower case>` |

Indexes: `{_p_trip:1}`, `{uniqueKey:1}`

## Notification
History of every alert, sent or not.  
**Row access:** The recipient. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| recipient | Pointer → _User |  |
| trip | Pointer → Trip |  |
| type | String | See business rules |
| title | String |  |
| message | String |  |
| route | String | Screen the app opens on tap |
| readAt | Date | Empty = unread |
| dedupeKey | String | One notification per key |
| pushStatus | String | `sending`, `sent`, `delivered`, `failed`, `no_device`, `opted_out`, `push_disabled` |
| pushError | String |  |
| tickets | Array | Expo tickets: `{ id, tokenId, status, error }` |
| sentAt | Date |  |
| receiptsCheckedAt | Date |  |

Indexes: `{dedupeKey:1}`, `{_p_recipient:1}`, `{pushStatus:1}`

## DeviceToken
Expo push token of a device.  
**Row access:** Server only. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| user | Pointer → _User | Account signed in on the device |
| expoToken | String | Unique. Moves to the new user when someone else signs in |
| platform | String | `ios` or `android` |
| active | Boolean | Off after sign-out or when Expo says the token is dead |
| lastSeenAt | Date |  |
| disabledReason | String |  |

Indexes: `{expoToken:1}`, `{_p_user:1,active:1}`

## APICache
Saved API answers.  
**Row access:** Server only. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| cacheKey | String | Unique |
| api | String |  |
| payload | String | JSON text |
| fetchedAt | Date | Shown to the user as the data time |
| expiresAt | Date |  |
| hits | Number | Times served from cache |

Indexes: `{cacheKey:1}`, `{expiresAt:1}`

## ApiLog
One row per real call to an external API. Extra class for the admin monitor.  
**Row access:** Server only. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| api | String |  |
| host | String |  |
| ok | Boolean |  |
| status | Number | HTTP status, 0 when there was no answer |
| durationMs | Number |  |
| error | String |  |

Indexes: `{api:1}`

## AppConfig
One row with the admin settings. Extra class.  
**Row access:** Server only. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| key | String | Always `main` |
| values | Object | See `cloud/lib/config.js` |

## AdminLog
Audit trail of admin actions. Extra class.  
**Row access:** Server only. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| admin | Pointer → _User |  |
| action | String |  |
| target | String |  |
| details | Object |  |

## JobRun
Result of each scheduled job run. Extra class.  
**Row access:** Server only. **Client writes:** none.

| Field | Type | Notes |
|---|---|---|
| job | String |  |
| trigger | String | `schedule` or `admin` |
| status | String | `running`, `succeeded` or `failed` |
| summary | String |  |
| stats | Object |  |
| finishedAt | Date |  |
