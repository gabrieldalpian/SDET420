# 4. Permissions matrix

## Who can do what (enforced in Cloud Functions)
| Action | Visitor | Signed-in stranger | Invited (pending) | Viewer | Editor | Owner | Admin |
|---|---|---|---|---|---|---|---|
| Browse destinations and attractions | no | yes | yes | yes | yes | yes | yes |
| See trip, itinerary, map, packing | no | no | preview only¹ | yes | yes | yes | metadata only² |
| See expenses and budget | no | no | no | yes | yes | yes | **no** |
| Edit itinerary, packing | no | no | no | no | yes | yes | no |
| Add expense | no | no | no | no | yes | yes | no |
| Edit/delete expense | no | no | no | no | own only | all | no |
| Edit trip dates, budget, currency | no | no | no | no | no | yes | no |
| Delete trip | no | no | no | no | no | yes | no |
| Invite, change role, remove member | no | no | no | no | no | yes | no |
| Leave trip | no | no | decline | yes | yes | no | no |
| Push to everyone, disable accounts, settings, logs | no | no | no | no | no | no | yes |

¹ Trip name, city, dates and who invited them. ² City, dates, owner e-mail, member count.

## Class-level permissions + ACL
Clients have **no** create/update/delete/addField on any class except their own `_User` row. Cloud Functions use the master key after checking the caller.

| Class | Client find/get | Row ACL (read) |
|---|---|---|
| `_User` | get only (no find) | the user |
| `UserPreferences`, `Favorite`, `Notification` | signed in | the owner of the row |
| `Destination`, `Attraction` | signed in | public data |
| `Trip`, `TripMember`, `ItineraryDay`, `Activity`, `Expense`, `PackingItem` | signed in | role `trip_<id>` |
| `DeviceToken`, `APICache`, `ApiLog`, `AppConfig`, `AdminLog`, `JobRun` | closed | none (master key) |

Two independent layers: even if someone calls the REST API directly with a valid session, the ACL returns zero rows for trips they are not in.

## Roles
- `Admin`: created by the setup script. Members are added with `npm run make-admin -- <email>` using the master key.
- `trip_<id>`: created with the trip. Holds the owner and accepted members. The role itself is readable only with the master key.
