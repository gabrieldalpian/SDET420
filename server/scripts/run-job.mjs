// npm run job -- sendTripReminders | checkTripWeather | checkPushReceipts
import { env } from '../env.mjs';
import { rest } from '../rest.mjs';
const job = process.argv[2];
if (!job) { console.error('Usage: npm run job -- <job name>'); process.exit(1); }
const api = rest(env);
const started = new Date(Date.now() - 1000).toISOString();
await api.call('POST', `/jobs/${job}`, {}, { master: true });
for (let i = 0; i < 60; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const runs = await api.find('JobRun', { job, createdAt: { $gte: { __type: 'Date', iso: started } } });
  const done = runs.find((r) => r.status !== 'running');
  if (done) { console.log(`${done.status}: ${done.summary}`); process.exit(done.status === 'succeeded' ? 0 : 1); }
}
console.error('The job is still running. Check JobRun in the dashboard.');
process.exit(1);
