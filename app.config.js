const fs = require('node:fs');
const path = require('node:path');
const appJson = require('./app.json');

/**
 * Dynamic Expo config wrapper so:
 * 1. FCM v1 (`google-services.json`) is wired automatically whenever present
 *    locally or supplied via EAS file secret `GOOGLE_SERVICES_JSON`.
 * 2. Play Store builds (`APP_DISTRIBUTION=play-store`) strip
 *    `REQUEST_INSTALL_PACKAGES` (used only by direct-download APK updates).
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

  const isPlayStoreBuild = process.env.APP_DISTRIBUTION === 'play-store';
  const basePermissions = Array.isArray(base.android?.permissions)
    ? base.android.permissions
    : [];
  const androidPermissions = isPlayStoreBuild
    ? basePermissions.filter((perm) => perm !== 'REQUEST_INSTALL_PACKAGES')
    : basePermissions;

  return {
    ...base,
    android: {
      ...base.android,
      permissions: androidPermissions,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    extra: {
      ...base.extra,
      fcmConfigured: Boolean(googleServicesFile),
      distributionChannel: isPlayStoreBuild ? 'play-store' : 'direct-apk',
    },
  };
};
