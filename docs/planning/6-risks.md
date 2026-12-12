# 6. Risks checked early
| Risk | Finding | Plan |
|---|---|---|
| Overpass capacity | 502 on most tries | Mirrors, validation, Wikipedia fallback, 30-day cache |
| Cloud Function time limit (about 60 s) | First load of a new city needs ~10 API calls | Time budget of 25 s for Overpass, parallel Wikidata calls, results stored in `Attraction` |
| Remote push needs a real device build | Expo Go on Android has no remote push | EAS development build, guide in `docs/PUSH_SETUP.md` |
| Back4App quotas (free plan) | Monthly request and storage limits | One function per screen, caching on both sides, log clean-up job |
| Job scheduling on the plan | Background Jobs scheduling worked on the free plan in an earlier project | Setup script creates the schedules; fallback is an external cron calling `/jobs/*` |
