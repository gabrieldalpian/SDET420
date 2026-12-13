/**
 * app.json holds the settings. This file only adds the Firebase file that Android needs for remote push,
 * from an EAS file variable on the build server or from this folder. It is never committed.
 */
const { existsSync } = require('node:fs');
const path = require('node:path');

module.exports = ({ config }) => {
  const local = path.join(__dirname, 'google-services.json');
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? (existsSync(local) ? './google-services.json' : undefined);
  return googleServicesFile ? { ...config, android: { ...config.android, googleServicesFile } } : config;
};
