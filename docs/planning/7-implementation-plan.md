# 7. Implementation plan

| Phase | Output | Done when |
|---|---|---|
| 1 Planning | This folder, wireframes, `CLAUDE.md` | Every screen and rule has a place |
| 2 Backend base | Schema, CLPs, auth helpers, HTTP layer, local Parse Server | Setup script runs twice without changes |
| 3 Travel APIs | 6 providers with cache and fallback | Live smoke test passes |
| 4 Business logic | Planner, budget, packing, invitations, notifications, jobs | Unit and integration tests pass |
| 5 Mobile foundation | Expo app, theme, session, data hook, tabs | Register, sign in, restart keeps the session |
| 6 Mobile screens | 30 screens | Each works against the local backend |
| 7 Push | Token registration, deep links | Notification opens its screen |
| 8 Admin | 8 screens | Non-admin is rejected by the server |
| 9 Verification | Acceptance run, screenshots, docs | `docs/TEST_RESULTS.md` filled with real output |
| 10 Deployment | Back4App, EAS build, demo video | Needs the student's accounts and phone |
