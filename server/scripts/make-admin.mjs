// npm run make-admin -- someone@example.com
import { env } from '../env.mjs';
import { rest } from '../rest.mjs';
import { makeAdmin } from '../setup.mjs';
const email = process.argv[2];
if (!email) { console.error('Usage: npm run make-admin -- <email>'); process.exit(1); }
try { await makeAdmin(rest(env), email); console.log(`${email} is now an administrator on ${env.serverURL}`); } catch (e) { console.error(e.message); process.exit(1); }
