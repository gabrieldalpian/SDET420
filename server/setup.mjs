// Creates or updates classes, permissions, indexes and the Admin role. Safe to run again.
import { createRequire } from 'node:module';
const { classes } = createRequire(import.meta.url)('../cloud/schema.js');
const M = { master: true };

const typeOf = (t) => (t[0] === '*' ? { type: 'Pointer', targetClass: t.slice(1) } : { type: t });

export async function setupSchema(api, log = () => {}) {
  const current = new Map((await api.call('GET', '/schemas', undefined, M)).results.map((c) => [c.className, c]));
  // Two passes: classes first, then fields, because pointers need their target class.
  for (const className of Object.keys(classes)) {
    if (!current.has(className)) {
      const made = await api.call('POST', `/schemas/${className}`, { className }, M);
      current.set(className, made);
      log(`created ${className}`);
    }
  }
  for (const [className, def] of Object.entries(classes)) {
    const have = current.get(className);
    const fields = Object.fromEntries(Object.entries(def.fields).filter(([f]) => !have.fields[f]).map(([f, [t]]) => [f, typeOf(t)]));
    const indexes = Object.fromEntries(Object.entries(def.indexes || {}).filter(([n]) => !(have.indexes || {})[n]));
    const added = Object.keys(fields).length;
    await api.call('PUT', `/schemas/${className}`, {
      className, classLevelPermissions: def.clp, ...(added ? { fields } : {}), ...(Object.keys(indexes).length ? { indexes } : {}),
    }, M);
    log(`${className}: ${added} new field(s), ${Object.keys(indexes).length} new index(es), permissions set`);
  }
  const [role] = await api.find('_Role', { name: 'Admin' });
  if (!role) {
    await api.call('POST', '/roles', { name: 'Admin', ACL: {} }, M);
    log('created role Admin');
  }
}

export async function makeAdmin(api, email) {
  const [user] = await api.find('_User', { username: email.toLowerCase() });
  if (!user) throw new Error(`No account uses ${email}. Register it in the app first.`);
  const [role] = await api.find('_Role', { name: 'Admin' });
  if (!role) throw new Error('Role Admin is missing. Run the setup first.');
  await api.call('PUT', `/roles/${role.objectId}`, {
    users: { __op: 'AddRelation', objects: [{ __type: 'Pointer', className: '_User', objectId: user.objectId }] },
  }, M);
}

/** Schedules on Back4App. Times are UTC. */
export const SCHEDULES = [
  { jobName: 'sendTripReminders', description: 'TripSmart: daily trip reminders', timeOfDay: '13:00:00.000Z', repeatMinutes: 1440 },
  { jobName: 'checkTripWeather', description: 'TripSmart: weather check', timeOfDay: '00:10:00.000Z', repeatMinutes: 180 },
  { jobName: 'checkPushReceipts', description: 'TripSmart: push receipts and clean-up', timeOfDay: '00:20:00.000Z', repeatMinutes: 60 },
];
export async function setupSchedules(api, log = () => {}) {
  const existing = await api.find('_JobSchedule');
  for (const s of SCHEDULES) {
    if (existing.some((e) => e.jobName === s.jobName)) { log(`schedule for ${s.jobName} exists`); continue; }
    await api.call('POST', '/cloud_code/jobs', { job_schedule: {
      jobName: s.jobName, description: s.description, params: '{}', startAfter: new Date().toISOString(),
      daysOfWeek: ['1', '1', '1', '1', '1', '1', '1'], timeOfDay: s.timeOfDay, repeatMinutes: s.repeatMinutes, lastRun: 0,
    } }, M);
    log(`scheduled ${s.jobName} every ${s.repeatMinutes} min`);
  }
}
