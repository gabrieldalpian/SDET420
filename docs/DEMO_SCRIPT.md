# Demo video, about 8 minutes

**Before recording**
- Back4App deployed, development build on the phone, phone mirrored or filmed.
- Two accounts: A (owner) on the phone, B in a browser (`npm run mobile`, then w).
- Account A has a trip that starts tomorrow. Admin panel open on the computer.
- Open the demo city once the day before, so photos are loaded.

| Time | Show | Say |
|---|---|---|
| 0:00 | Splash, onboarding, home | What TripSmart is. Expo app, Back4App backend, React admin |
| 0:30 | Register a new account, sign out, sign in | Parse authentication, session survives a restart |
| 1:00 | Explore, search "San Jose", filter Costa Rica, open it | Live city search, weather, Wikipedia, holidays. Point at "Updated ... ago" |
| 1:45 | Sights, filter Indoor, save a favorite | Ranked by my interests |
| 2:10 | Create a trip of 4 days, plan the days | Interests, pace, start time. Read the result: wet days got indoor stops |
| 3:00 | Edit the day: reorder, add a dinner, shortest route. Map | Own activities stay when planning again |
| 3:45 | Force-close the app, open it, same trip | Data is in Back4App |
| 4:00 | Expense in another currency until 80 % | Rate of that day, one warning, **real push arrives** |
| 4:45 | Packing list, tick two items | Made from forecast, length and interests |
| 5:05 | Invite B as viewer. B accepts in the browser and has no edit buttons | Rights are checked on the server, not only hidden |
| 5:40 | Lock the phone, start the reminder job. Tap the push | Opens the trip. Run it again: nothing is sent twice |
| 6:20 | Admin: try to sign in as B, rejected. Sign in as admin | Role check in Cloud Code |
| 6:40 | Dashboard, API monitoring, delivery status, broadcast confirmation | Logs, receipts, audit trail |
| 7:15 | Settings: simulate Open-Meteo failure. Open weather of a new city in the app | Clear error and *Try again*. Turn it off again |
| 7:40 | Back4App dashboard: classes, Cloud Functions, `JobRun`, schedules | Proof that the backend runs there |
| 8:00 | Repository: planning, tests, development log | How Claude Code was used, what you changed and learned |
