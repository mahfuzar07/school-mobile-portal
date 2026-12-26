const fs = require('node:fs');
const path = require('node:path');
const appJson = require('./app.json');

/**
 * Dynamic Expo config wrapper so FCM v1 (`google-services.json`) is wired
 * automatically whenever present locally or supplied via EAS file secret
 * `GOOGLE_SERVICES_JSON`.
 */
module.exports = () => {
  const base = appJson.expo;
  const localGoogleServices = path.resolve(__dirname, 'google-services.json');
  const envGoogleServices = process.env.GOOGLE_SERVICES_JSON;
  const googleServicesFile = envGoogleServices
    ? envGoogleServices
    : fs.existsSync(localGoogleServices)
      ? './google-services.json'
      : undefined;

  return {
    ...base,
    android: {
      ...base.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    extra: {
      ...base.extra,
      fcmConfigured: Boolean(googleServicesFile),
    },
  };
};
