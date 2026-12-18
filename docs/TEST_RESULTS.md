# Test results

Run on 2026-12-12 on macOS, Node 22, against the local Parse Server 7.5. Full output: [evidence/test-output.txt](evidence/test-output.txt), [evidence/ui-journey.txt](evidence/ui-journey.txt). The live run was repeated on 2026-12-18 on Back4App: [evidence/live-run.md](evidence/live-run.md).

| Suite | Command | Result |
|---|---|---|
| Cloud Code, pure rules | `npm test` | 22 of 22 passed |
| Cloud Code on a real Parse Server, outside APIs replaced by stubs | `npm test` | 26 of 26 passed |
| App: money, dates, push links, offline detection, same lists as the server | `npm test` | 17 of 17 passed |
| One person's journey through the app in a browser, real APIs | `npm run journey` | 35 of 35 steps passed |
| Whole flow against the real APIs on an empty database | `npm run smoke` | 14 of 14 steps passed |
| TypeScript and lint | `npm run check` | no errors |
| `npx expo-doctor` | | 20 of 20 checks passed |

## Acceptance criteria
| Criterion | Result | Proof |
|---|---|---|
| Register, sign in, reset password, sign out | Passed | Journey; `account: register, sign in, reset password, sign out` |
| Search a real destination with live results | Passed | Journey, live run |
| Create a trip, generate several days, edit, still there after restart | Passed | Journey; `itinerary: generate, persist, edit...` |
| Expenses in several currencies, right totals, threshold alert | Passed | Journey (GBP in a USD trip); `budget: currencies, totals after add/edit/delete, one warning at 80 %` |
| Packing list with saved ticks | Passed | Journey: page reloaded, ticks and own item still there |
| Invite a second user, strangers blocked | Passed | `companions: strangers see nothing, invite, roles, removal` |
| Both scheduled jobs, no duplicates | Passed locally | `jobs: reminders and weather alerts go out once`. On Back4App: reminder job started by hand, [no duplicate](evidence/push-run.md). Automatic runs: **open** |
| API failure gives a usable error | Passed | [Picture](screenshots/mobile/failure-weather-service-down.png); 5 failure tests |
| Admin can enter, others are rejected | Passed | [Picture](screenshots/admin/1-login-rejected.png); `admin: the server rejects everyone else` |
| Real remote push opens the right screen | Passed on an iPhone in Expo Go | [evidence/push-run.md](evidence/push-run.md). A development build, as the assignment describes, has not been tested |

## Still to be done on real infrastructure
Fill this in after deploying. Do not tick a row without a picture or recording.

| Check | Date | Result | Evidence |
|---|---|---|---|
| `npm run smoke` against Back4App | 2026-12-18 | 14 of 14 steps passed, Parse Server 8.6.117 | [evidence/live-run.md](evidence/live-run.md) |
| Schedules visible in Back4App, first automatic run in `JobRun` | | | |
| Push on a locked phone | 2026-12-18 | Arrived on an iPhone in Expo Go | [evidence/push-run.md](evidence/push-run.md), recording to be added |
| Tapping the push opens the trip | 2026-12-18 | The Barcelona trip opened | [evidence/push-run.md](evidence/push-run.md), recording to be added |
| Second run of the reminder job sends nothing | 2026-12-18 | 0 created, 1 already sent | [evidence/push-run.md](evidence/push-run.md) |
| Status *Delivered* in the admin history | | | |
| App restarted on the phone, trip still there | | | |

## Found by testing and fixed
| Problem | How it was found | Fix |
|---|---|---|
| Blank screen after registering | Journey | The redirect waited for a focus event that never comes when signing in swaps the screens. Now a plain effect |
| Links opened during start went to Home | Screens opened by address | Screens mount only after the session is known |
| Offline showed an error instead of the saved copy | Journey with the network off | Missing network is now recognised in every wording, with a test |
| Plan contained Ribeira Palace, destroyed in 1755 | Looking at a real plan | Classifier rejects places that no longer exist, and sights that left the source are hidden |
| Sights without photos, HTTP 429 | Live run | Requests are grouped, the app counts them and stops before the limit |
| Cultural centre listed as a church | Live run | Only the first words of a description decide the category |
| Overpass refused our connection for good | Looking into 20 failures out of 20 | That operator is no longer contacted. Two independent servers, then Wikipedia |

## Known limits
- **OpenStreetMap sights have not been seen live.** The two remaining public Overpass servers were down during all tests, so every plan so far uses sights from Wikipedia. Parsing is covered by a unit test. An own server can be set in the admin settings.
- Opening hours are only known for OpenStreetMap sights, so the app asks people to check them.
- Travel times are estimates from the distance, not a route planner.
- The browser version cannot load a screen offline that was not opened before. The phone app contains all screens.
