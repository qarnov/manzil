# Muazzin access setup

Manzil users can read masjid schedules without signing in. Only an approved Google account can edit the schedule for its assigned masjid.

## Android Google sign-in prerequisites

1. In Firebase Console, add an Android app with package name `com.qarnov.manzil`.
2. Enable Google as a sign-in provider under **Authentication → Sign-in method**.
3. Add the debug signing certificate SHA-1 for local testing and the **Play App Signing** certificate SHA-1 from Play Console for Play-distributed builds. Google sign-in from Play will fail if the Play signing fingerprint is missing.
4. Download the matching `google-services.json` and put it at `android/app/google-services.json`. That file is ignored by Git.
5. Build a new Android app bundle. The currently installed app does not contain this login flow.

## Approve a Muazzin

1. The Muazzin opens **More → Muazzin Mode** and signs in with Google.
2. If they are not approved yet, the screen shows their Firebase UID. Ask them to send that UID to the Manzil administrator.
3. In Firebase Console, open **Firestore → `muazzinAccess`** and create a document whose document ID is the exact UID.
4. Add these fields:

   ```text
   active: true                 (boolean)
   masjidId: al_munawwar_kallapu (string; use that person's assigned masjid ID)
   ```

   Current IDs are `al_munawwar_kallapu`, `jamia_masjid_bunder`, and `masjid_e_zeenath_ullal`.
5. The Muazzin signs out and back in, then the editor loads only their assigned masjid.

To revoke access, set `active` to `false` or remove that access document. A Google account by itself never grants edit access. Access records cannot be created or edited by app users.

## Firestore rules

`firestore.rules` allows public reads of schedule documents, but schedule writes require an active `/muazzinAccess/{uid}` record whose `masjidId` matches the document being changed. Updates are limited to prayer times, Jumu’ah, and the server timestamp. Each Muazzin can only read their own access record.

These rules are source code only. They have **not** been deployed to Firebase. Until the owner reviews and deploys them, the current Firestore rules remain in effect and the app cannot read or edit the cloud schedules.

Phone numbers and precise user locations are not needed for this approval flow and should not be added to the public `masjids` collection.

## Personal timing adjustments

Any user can tap the pencil beside a prayer on the Home screen to adjust that timing on their device. Personal overrides are saved locally per masjid and do not write to Firestore or change anyone else's schedule. A user can choose **Use masjid time** to discard an override and return to the latest published timing. If the user has not made a local override, Muazzin updates appear automatically.
