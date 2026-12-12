// npm start: local Parse Server on port 1337 with a database that survives restarts.
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { env } from './env.mjs';
import { startParse } from './parse.mjs';
import { rest } from './rest.mjs';
import { setupSchema } from './setup.mjs';

const local = { appId: 'tripsmart-local', jsKey: 'local-js-key', masterKey: 'local-master-key' };
const server = await startParse({ port: env.port, ...local, dataDir: fileURLToPath(new URL('./.data', import.meta.url)), quiet: false });
const api = rest({ serverURL: server.serverURL, ...local });
await setupSchema(api);
const lan = Object.values(networkInterfaces()).flat().find((n) => n.family === 'IPv4' && !n.internal);
console.log(`
TripSmart backend is running
  This computer   http://localhost:${env.port}/parse
  Phone (Wi-Fi)   http://${lan ? lan.address : '<your-ip>'}:${env.port}/parse
  App ID          ${local.appId}
  JS key          ${local.jsKey}
E-mails are written to server/.outbox. Stop with Ctrl+C.
`);
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.stop().finally(() => process.exit(0)));
