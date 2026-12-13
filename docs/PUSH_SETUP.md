# Remote push on a real phone

Push goes phone → Expo token → `registerDevice` → Cloud Code → Expo Push API → Google or Apple → phone. It works with the local backend too, because only the server talks to Expo.

Android is the simpler path: Firebase is free. iOS needs a paid Apple Developer account.

## Once
All commands in `mobile/`.

```bash
npx eas-cli login
npx eas-cli init
```
`init` creates the Expo project and writes its id for the app. `app.config.js` is a dynamic config, so if EAS prints a block to copy, put `extra.eas.projectId` (and `owner`) into `app.json`.

### Android: Firebase key
1. console.firebase.google.com: create a project, add an Android app with the package **com.dalpian.tripsmart**, download `google-services.json` into `mobile/`. Git ignores it, so give it to the build server:
   ```bash
   npx eas-cli env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment development --visibility secret
   ```
2. Firebase > Project settings > Service accounts > *Generate new private key*. Upload that second file:
   ```bash
   npx eas-cli credentials
   ```
   Android > development > Google Service Account > *Push Notifications (FCM V1)* > upload. Then delete the file from your computer or keep it outside the project.

### iOS: Apple key
```bash
npx eas-cli device:create      # registers your iPhone
```
EAS offers to create the push key during the build. Accept it.

## Build and install
```bash
npx eas-cli build --profile development --platform android     # or ios
```
Open the link on the phone and install. Then:
```bash
npm run dev-client
```

## Test, and collect the evidence
1. Sign in on the phone. **Settings > Turn on**, allow notifications. It must say "This phone receives trip alerts".
2. **Send me a test notification**, then lock the phone. Screenshot.
3. Create a trip that starts tomorrow and run `npm --prefix server run job -- sendTripReminders`. Tap the message: the trip must open. Record this.
4. Run the same command again: it says "already sent", and no second message arrives.
5. Admin > Notification history > **Check delivery now**: the status changes from Sent to Delivered. Screenshot.

Save the pictures in `docs/evidence/` and fill in the open rows of `docs/TEST_RESULTS.md`.

## Problems
| Message | Meaning |
|---|---|
| `InvalidCredentials` | The FCM V1 key is missing in EAS, or belongs to another Firebase project |
| `Default FirebaseApp is not initialized` | The build did not contain `google-services.json`. Add the variable, build again |
| `DeviceNotRegistered` | App was removed or the token is old. The server turns the token off; open the app again |
| `MismatchSenderId` | `google-services.json` and the key are from different projects |
| Sent, never delivered | Phone is in a battery saving or focus mode, or notifications are blocked for the app |
