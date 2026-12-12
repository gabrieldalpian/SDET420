// npm run setup [-- --schedules]   Prepares the database named in server/.env (or the local server).
import { env, isLocal } from '../env.mjs';
import { rest } from '../rest.mjs';
import { setupSchema, setupSchedules } from '../setup.mjs';
const api = rest(env);
console.log(`Setting up ${env.serverURL}`);
await setupSchema(api, (m) => console.log(' ', m));
if (process.argv.includes('--schedules')) {
  if (isLocal) console.log('Schedules only exist on Back4App. Locally use: npm run job -- sendTripReminders');
  else await setupSchedules(api, (m) => console.log(' ', m));
}
console.log('Done.');
