# Live run

2026-12-12T23:26:49.478Z on local Parse Server, real external APIs, no stubs.

| Step | Result | Time | Detail |
|---|---|---|---|
| City search (Open-Meteo Geocoding) | OK | 0.0 s | 20 places, first: Lisbon, Portugal. Data from 2026-12-12T23:22:25.514Z |
| Destination (MediaWiki, Open-Meteo, Nager.Date) | OK | 0.1 s | "Lisbon is the capital and most populous city of Portugal, with an estimated population of ..." Now 7.2°C, Clear. Holidays: 2026-12-25 Christmas Day, 2026-12-26 St. Stephen's Day, 2027-01-01 New Year's Day |
| Attractions (Overpass, Wikidata, Wikipedia) | OK | 18.0 s | 19 sights from wikipedia. Top: Calouste Gulbenkian Museum (museum), National Museum of Ancient Art (museum), São Jorge Castle (historic), Lisbon Cathedral (religious), Berardo Collection Museum (museum) |
| Attraction details (MediaWiki) | OK | 0.1 s | Calouste Gulbenkian Museum: "Lisbon's Calouste Gulbenkian Museum houses one of the world's most important private art c..." |
| Create trip | OK | 0.1 s | Lisbon trip, 2026-12-13 to 2026-12-16, 900.00 EUR |
| Generate itinerary | OK | 0.2 s | 16 stops, wet days: 2026-12-16 |
| Convert currency (Frankfurter) | OK | 0.0 s | 100.00 USD = 92.40 EUR, rate 0.92404 of 2026-12-12 |
| Expense in yen, historical rate | OK | 0.1 s | 5,000 JPY = 28.60 EUR, rate of 2026-12-02 |
| Budget warning at 80 % | OK | 0.1 s | 87% used, warning created: true |
| Packing list | OK | 0.1 s | 18 items, forecast used: true. Weather items: Compact umbrella, Light jacket or sweater, Rain jacket |
| Weather check | OK | 0.0 s | 4 trip days checked, adverse: 2026-12-16 Rain expected (70% chance) |
| Expo Push API: unknown device is rejected and switched off | OK | 0.2 s | real call to exp.host, status: {"failed":1} |
| Notification history | OK | 0.0 s | Test notification [failed], 87% of budget used [no_device], Itinerary ready [no_device] |
| Delete trip | OK | 0.1 s | trip and its data removed |

## Generated itinerary

**2026-12-13** Fog, 6 to 14°C, rain 0%, 5.3 km between stops
- 09:30 25 de Abril Bridge (landmark, 45 min)
- 10:35 Necessidades Palace (historic, 75 min)
- 13:15 Ribeira Palace (historic, 75 min)
- 14:40 Lisbon Cathedral (religious, 45 min, indoor)

**2026-12-14** Clear, 7 to 14°C, rain 0%, 1.1 km between stops
- 09:30 Igreja de São Roque (religious, 45 min, indoor)
- 10:25 Santa Justa Lift (landmark, 45 min)
- 11:15 Rossio (landmark, 45 min)
- 13:10 São Jorge Castle (historic, 75 min)

**2026-12-15** Partly cloudy, 7 to 14°C, rain 0%, 1.5 km between stops
- 09:30 Belém Tower (landmark, 45 min)
- 10:30 Belém Cultural Center (religious, 45 min, indoor)
- 11:15 Berardo Collection Museum (museum, 120 min, indoor)
- 14:30 Belém Palace (historic, 75 min)

**2026-12-16** Rain, 9 to 16°C, rain 70%, 9.7 km between stops
- 09:30 Museu Benfica (museum, 120 min, indoor)
- 12:55 Calouste Gulbenkian Museum (museum, 120 min, indoor)
- 15:20 Monastery of São Vicente de Fora (religious, 45 min, indoor)
- 16:30 National Museum of Ancient Art (museum, 120 min, indoor)

All steps passed.
