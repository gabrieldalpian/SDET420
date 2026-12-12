// Reads server/.env when present. Local defaults work without any setup.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const file = fileURLToPath(new URL('./.env', import.meta.url));
if (existsSync(file)) process.loadEnvFile(file);
const e = process.env;
export const env = {
  appId: e.PARSE_APP_ID || 'tripsmart-local',
  jsKey: e.PARSE_JS_KEY || 'local-js-key',
  masterKey: e.PARSE_MASTER_KEY || 'local-master-key',
  serverURL: (e.PARSE_SERVER_URL || 'http://localhost:1337/parse').replace(/\/$/, ''),
  port: Number(e.PORT) || 1337,
};
export const isLocal = /\/\/(localhost|127\.0\.0\.1)/.test(env.serverURL);
