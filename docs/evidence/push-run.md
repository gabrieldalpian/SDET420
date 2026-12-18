# Remote push on a real iPhone

2026-12-18, backend on Back4App (Parse Server 8.6.117), app in Expo Go on an iPhone. Times are UTC. The job was started by hand with `npm --prefix server run job -- sendTripReminders`.

| Time | Step | Result |
|---|---|---|
| 17:51:35 | Reminder job, first run | `Trips starting within 3 days: 1. Reminders created: 1, already sent: 0.` |
| 17:51:35 | Push "Barcelona in 2 days" handed to Expo | Ticket `01a28a47-de80-7337-9cae-78c437fdfe05`, status `ok` |
| after sending | Expo receipt for that ticket | `{"status":"ok"}`: Apple accepted the push |
| 17:51:42 | Reminder job, second run | `Trips starting within 3 days: 1. Reminders created: 0, already sent: 1.` No duplicate |
| after sending | Notification tapped on the phone | The Barcelona trip opened (route `/trip/0Kwf45E2Gt`), reported by the tester |

## Second trip, same day
| Time | Step | Result |
|---|---|---|
| 19:04:28 | Reminder job | `Reminders created: 3, already sent: 0.` "Monaco in 2 days" accepted by Apple. The other two people had no phone connected |
| 19:04:53 | Reminder job again | `Reminders created: 0, already sent: 3.` No duplicate |
| 19:06:50 | Trip moved to 21 December, reminder job | `Reminders created: 2, already sent: 1.` "Monaco in 3 days" accepted by Apple |

An Expo receipt proves that Apple accepted the message. The phone side is shown by the recording.

**Build:** this run used Expo Go, not a development build.
