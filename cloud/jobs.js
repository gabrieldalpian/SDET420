'use strict';
/** Scheduled jobs. Schedules are created by server/scripts/setup-backend.mjs (see docs/CLOUD_CODE.md). */
const { MASTER, query, create, findAll } = require('./lib/db');
const { getConfig } = require('./lib/config');
const { addDays, diffDays, todayIn, shortDay } = require('./lib/dates');
const { checkReceipts } = require('./lib/push');
const trips = require('./lib/trips');
const { checkTripWeather } = require('./functions/weather');

/** Daily. One reminder per person per trip, when the trip starts within N days (3 by default). */
async function sendTripReminders() {
  const { reminderDays } = await getConfig();
  const today = todayIn('UTC');
  const rows = await findAll(query('Trip').greaterThan('startDate', today)
    .lessThanOrEqualTo('startDate', addDays(today, reminderDays)).include('destination'));
  const stats = { trips: rows.length, sent: 0, duplicates: 0 };
  for (const trip of rows) {
    const left = diffDays(today, trip.get('startDate'));
    const when = left === 1 ? 'tomorrow' : `in ${left} days`;
    const results = await trips.notifyMembers(trip, (userId) => ({
      type: 'trip_reminder', title: `${trip.get('destination').get('name')} ${when}`,
      message: `${trip.get('title')} starts on ${shortDay(trip.get('startDate'))}. Check your packing list.`,
      route: `/trip/${trip.id}`, dedupeKey: `reminder:${trip.id}:${trip.get('startDate')}:${userId}`,
    }));
    const created = results.filter((r) => r.created).length;
    stats.sent += created;
    stats.duplicates += results.length - created;
  }
  return { stats, summary: `Trips starting within ${reminderDays} days: ${stats.trips}. Reminders created: ${stats.sent}, already sent: ${stats.duplicates}.` };
}

/** Every 3 hours. Trips that are under way tomorrow get one alert per person per day. */
async function checkWeatherForTrips() {
  const today = todayIn('UTC');
  // One day of slack on both sides covers every time zone. checkTripWeather uses the local date.
  const rows = await findAll(query('Trip').lessThanOrEqualTo('startDate', addDays(today, 2))
    .greaterThanOrEqualTo('endDate', today).include('destination'));
  const stats = { trips: rows.length, adverse: 0, sent: 0, duplicates: 0, failed: 0 };
  for (const trip of rows) {
    try {
      const r = await checkTripWeather(trip, { send: true });
      if (r.adverse.length) stats.adverse++;
      stats.sent += r.sent;
      stats.duplicates += r.duplicates;
    } catch (_) { stats.failed++; } // one city without weather must not stop the others
  }
  return { stats, summary: `Trips checked: ${stats.trips}, with adverse weather tomorrow: ${stats.adverse}. Alerts created: ${stats.sent}, already sent: ${stats.duplicates}, failed: ${stats.failed}.` };
}

/** Every 30 minutes. Delivery receipts, then housekeeping of logs and expired cache. */
async function checkPushReceipts() {
  const receipts = await checkReceipts();
  const { logRetentionDays } = await getConfig();
  const before = new Date(Date.now() - logRetentionDays * 86400000);
  let cleaned = 0;
  for (const [className, field] of [['ApiLog', 'createdAt'], ['JobRun', 'createdAt'], ['APICache', 'expiresAt']]) {
    const old = await query(className).lessThan(field, before).limit(500).find(MASTER);
    for (let i = 0; i < old.length; i += 50) await Parse.Object.destroyAll(old.slice(i, i + 50), MASTER);
    cleaned += old.length;
  }
  const stats = { ...receipts, cleaned };
  return { stats, summary: `Receipts checked: ${stats.checked}, delivered: ${stats.delivered}, failed: ${stats.failed}, waiting: ${stats.waiting}. Old rows removed: ${cleaned}.` };
}

const JOBS = { sendTripReminders, checkTripWeather: checkWeatherForTrips, checkPushReceipts };

/** Run a job and keep a JobRun row as evidence. */
async function runJob(name, trigger) {
  const run = await create('JobRun', { job: name, trigger, status: 'running' });
  try {
    const { stats, summary } = await JOBS[name]();
    await run.save({ status: 'succeeded', stats, summary, finishedAt: new Date() }, MASTER);
    return { job: name, stats, summary };
  } catch (error) {
    await run.save({ status: 'failed', summary: String(error.message || error).slice(0, 300), finishedAt: new Date() }, MASTER);
    throw error;
  }
}
for (const name of Object.keys(JOBS)) {
  Parse.Cloud.job(name, async (request) => {
    const { summary } = await runJob(name, 'schedule');
    if (request.message) request.message(summary);
    return summary;
  });
}
module.exports = { runJob, JOB_NAMES: Object.keys(JOBS) };
