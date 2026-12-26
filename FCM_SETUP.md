# Firebase Cloud Messaging (FCM v1) Setup for Android Push

Killed-app / background Android push notifications via Expo Push require Firebase Cloud Messaging (FCM v1) credentials matching Android package name `com.educore.mobile`.

## Steps

1. Open [Firebase Console](https://console.firebase.google.com/) and create/select a project for Projuktik School.
2. Add an Android app with package name **`com.educore.mobile`**.
3. Download **`google-services.json`** and place it in `EDU-MOBILE-APP/google-services.json` (do **not** commit private keys to public repos), **or** upload it as an EAS Secret / File environment variable named **`GOOGLE_SERVICES_JSON`**.
   - `app.config.js` automatically detects `./google-services.json` or `GOOGLE_SERVICES_JSON` and enables `android.googleServicesFile` + `extra.fcmConfigured = true`.
4. In Firebase Console → **Project Settings → Service accounts**, click **Generate new private key** to download the FCM v1 Service Account JSON.
5. In `EDU-MOBILE-APP/`, run:
   ```bash
   npx eas credentials -p android
   ```
   Choose **production → Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1)** and upload the downloaded JSON file.
6. Build a fresh native APK (`v1.1.0`):
   ```bash
   ./deploy.sh build
   ```
   This rebuild also includes Android 13+ `POST_NOTIFICATIONS`, Biometric App Lock (`expo-local-authentication`), Live Bus GPS (`expo-location`), and WebView OpenStreetMap (`react-native-webview`).
