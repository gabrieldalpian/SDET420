# Development log

Tool: Claude Code (Opus 5.5) in VS Code. Times are from the session and the git history (New York time).

| Date | Time | Phase | Prompt or task | Result | Problems and solutions | Commit |
|---|---|---|---|---|---|---|
| 2026-12-12 | 18:05 to 18:08 | 1 Planning | Pasted the full assignment: "build everything accordingly, nothing should stay out, end to end, follow instructions" | Screen map, wireframes, schema, API inventory, permissions, rules, plan, `CLAUDE.md` | APIs were tried before choosing. Overpass answered 502, so a fallback was planned | `6411001` |
| 2026-12-12 | 18:08 to 18:27 | 2 to 4 Backend | Claude worked through the plan | 18 classes, Cloud Functions, jobs, local Parse Server, 48 tests | Empty fields were reported as changed on sign-up: skipped. An ACL made from an id was ignored: built by hand. Wikipedia limit of 10 requests a minute, hidden by stubs, found by the live run: requests grouped and counted | `0e1c6d1` |
| 2026-12-12 | 18:27 to 19:05 | 5 to 7 App | Continue | 30 screens, offline copies, dark mode, tests, native check on iOS | Blank screen after registering, lost links, offline not recognised, demolished palace in a plan. See "Found by testing" in [TEST_RESULTS.md](TEST_RESULTS.md) | `e066720` |
| 2026-12-12 | 19:05 to 19:29 | 8 Admin | Continue | 8 screens, checked by clicking through | Overpass had refused this connection for good. Removed that operator, added a setting for an own server | `7bdb2de` |
| 2026-12-12 | 19:29 to 19:39 | 9 Verification | Continue | Journey test (35 steps), documents, evidence, fresh clone installed and tested | Dates in the journey test were fixed to December: now counted from today | `2f8f459` |
| 2026-12-18 | 12:36 to 12:44 | 10 Deployment | "why dont u do all this" (deploy to Back4App) | Classes, Cloud Code and 3 schedules on Back4App, live run 14 of 14, both clients switched over | The saved Back4App CLI login had expired: linked with the app's own keys instead | `a4f5f59` |
| 2026-12-18 | 12:47 to 14:20 | 10 Push on a phone | "send a notification" | Trip reminders sent from Back4App to an iPhone (Expo Go), second runs created no duplicates | Each trip date sends one reminder only: the trip date was changed to film it again. Back4App had not started a scheduled job by itself yet | `c09d6ea` |

## My work
The assignment asks for at least 10 documented hours. The rows above are machine time and do not reach that. Add a row for each session of your own, with real times: reading and changing code, deploying, testing on the phone, recording the video.

| Date | From | To | Hours | What I did | Prompt, if any | Problem and solution | Commit |
|---|---|---|---|---|---|---|---|
| | | | | | | | |
| | | | | | | | |
| | | | | | | | |

**Total:** ___ h

## What I learned
_Write two or three sentences yourself: which decision you changed, what surprised you, what you would do differently._
