# 3. External API inventory

Checked live on 2026-12-12. All are free and need no key. All calls are made by Cloud Code, never by the app.

| API | Used for | Endpoint | Cache | Terms / attribution |
|---|---|---|---|---|
| Open-Meteo Forecast | 16-day forecast, planner, alerts, packing | `api.open-meteo.com/v1/forecast` | 1 h | Free for non-commercial use, under 10,000 calls/day, CC BY 4.0: "Weather data by Open-Meteo.com" |
| Open-Meteo Geocoding | City search, coordinates, time zone | `geocoding-api.open-meteo.com/v1/search` | 30 d | Same terms; data from GeoNames |
| MediaWiki (Wikipedia + Wikidata) | City and sight descriptions, photos, popularity | `en.wikipedia.org/w/api.php`, `www.wikidata.org/w/api.php` | 14 d | Text CC BY-SA: link back to the article. Needs a descriptive User-Agent |
| Frankfurter v2 | Daily exchange rates, incl. historical | `api.frankfurter.dev/v2/rates` | 6 h (latest), 1 y (past date) | Free, no key. Reference rates, not for trading |
| Nager.Date | Public holidays during the trip | `date.nager.at/api/v3/PublicHolidays/{year}/{country}` | 30 d | Free, no key. Some countries return 204/404 |
| Overpass (OpenStreetMap) | Museums, parks, landmarks near the city | `overpass.kumi.systems`, `overpass.private.coffee`, or your own server (admin setting) | 30 d | ODbL: "© OpenStreetMap contributors". Shared server, keep load light |
| OpenFreeMap (map tiles) | Map background | `tiles.openfreemap.org/styles/liberty` | device | Free, no key: "OpenFreeMap © OpenMapTiles, data from OpenStreetMap" |
| Expo Push | Remote notifications (not counted) | `exp.host/--/api/v2/push/send`, `/getReceipts` | none | 600 notifications/second per project |

## What testing showed
- **Overpass is not dependable, and its main server refused us.** `overpass-api.de` first answered 502, then its status page said that queries from this connection are permanently banned and asked us to run our own server or use a commercial one. We respect that: the app no longer contacts that operator. The two independent servers were down on 2026-12-12: one timed out, the other returned **HTTP 200 with an HTML error page**. So: check that the body is JSON, reject `remark: runtime error`, try the servers within a time budget, then fall back to Wikipedia GeoSearch. Results from the fallback are cached for 1 day instead of 30 so Overpass is tried again.
- **Wikimedia allows 10 requests a minute** (all its sites together) unless the User-Agent has contact details, then 200. Found by a live run that stubs had hidden. So: at most 5 batched requests per new city, our own counter that stops at 9, and an admin setting *API contact URL*. If popularity or photos are missing, sights are shown anyway and completed 30 minutes later.
- The fallback uses Wikipedia search with `nearcoord:` sorted by incoming links, which returns the famous places first.
- Frankfurter **v1** has about 30 currencies, **v2** over 200 (and some crypto). We use v2 and keep only real currencies.
- Open-Meteo returns at most 16 days. Trips later than that are planned without weather.

## Failure handling (`cloud/lib/http.js`)
1. Timeout on every call (10 s default), one retry on network error, 429 or 5xx, honouring a short `Retry-After`.
2. Fresh cache → return it. Expired cache + API down → return the old copy with `stale: true` and its timestamp.
3. No cache + API down → error code `1001` with a readable message. The app shows it with a Retry button.
4. Each upstream call writes an `ApiLog` row for the admin API monitor.
5. The admin setting *Simulate API failure* makes a chosen API fail on purpose for the demo.
