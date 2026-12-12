'use strict';
/** Web administration panel. Every function checks the Admin role on the server. */
const { MASTER, query, create, findAll, iso } = require('../lib/db');
const { requireUser, requireAdmin, isAdmin, requireId } = require('../lib/auth');
const { getConfig, saveConfig } = require('../lib/config');
const { invalid, notFound, forbidden } = require('../lib/errors');
const { API_NAMES } = require('../lib/constants');
const { todayIn } = require('../lib/dates');
const { checkReceipts } = require('../lib/push');
const { runJob, JOB_NAMES } = require('../jobs');
const v = require('../lib/validate');

const PAGE = 25;
const log = (admin, action, target, details = {}) => create('AdminLog', { admin, action, target, details });
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pageOf = (p) => (Number.isInteger(p) && p > 0 && p < 10000 ? p : 1);
async function paged(q, page) {
  const n = pageOf(page);
  q.limit(PAGE).skip((n - 1) * PAGE).withCount();
  const { results, count } = await q.find(MASTER);
  return { rows: results, total: count, page: n, pages: Math.max(1, Math.ceil(count / PAGE)) };
}
const since = (hours) => new Date(Date.now() - hours * 3600000);

Parse.Cloud.define('adminMe', async (request) => {
  const user = requireUser(request);
  if (!(await isAdmin(user))) forbidden('This account is not an administrator.');
  return { id: user.id, email: user.get('username'), name: user.get('displayName') || '' };
});

Parse.Cloud.define('adminDashboard', async (request) => {
  await requireAdmin(request);
  const today = todayIn('UTC');
  const c = (name, build) => { const q = query(name); if (build) build(q); return q.count(MASTER); };
  const [users, newUsers, disabled, trips, upcoming, activeTrips, notifications, sent, failed, devices, calls, errors, runs, audit] = await Promise.all([
    c(Parse.User), c(Parse.User, (q) => q.greaterThan('createdAt', since(168))), c(Parse.User, (q) => q.equalTo('disabled', true)),
    c('Trip'), c('Trip', (q) => q.greaterThan('startDate', today)), c('Trip', (q) => q.lessThanOrEqualTo('startDate', today).greaterThanOrEqualTo('endDate', today)),
    c('Notification'), c('Notification', (q) => q.containedIn('pushStatus', ['sent', 'delivered'])), c('Notification', (q) => q.equalTo('pushStatus', 'failed')),
    c('DeviceToken', (q) => q.equalTo('active', true)),
    c('ApiLog', (q) => q.greaterThan('createdAt', since(24))), c('ApiLog', (q) => q.greaterThan('createdAt', since(24)).equalTo('ok', false)),
    query('JobRun').descending('createdAt').limit(8).find(MASTER),
    query('AdminLog').descending('createdAt').include('admin').limit(8).find(MASTER),
  ]);
  return {
    users: { total: users, new7d: newUsers, disabled }, trips: { total: trips, upcoming, active: activeTrips },
    notifications: { total: notifications, sent, failed, devices }, api: { calls24h: calls, errors24h: errors }, jobs: JOB_NAMES,
    runs: runs.map((r) => ({ id: r.id, job: r.get('job'), trigger: r.get('trigger'), status: r.get('status'), summary: r.get('summary') || '', at: iso(r.createdAt) })),
    audit: audit.map((a) => ({ id: a.id, action: a.get('action'), target: a.get('target'), admin: (a.get('admin') && a.get('admin').get('username')) || '', at: iso(a.createdAt) })),
  };
});

Parse.Cloud.define('adminListUsers', async (request) => {
  await requireAdmin(request);
  const { search, status, page } = request.params;
  const q = query(Parse.User).descending('createdAt');
  if (search) q.matches('username', escapeRe(v.text(search, 'Search', { max: 100 }).toLowerCase()));
  if (status === 'disabled') q.equalTo('disabled', true);
  if (status === 'active') q.notEqualTo('disabled', true);
  const { rows, ...rest } = await paged(q, page);
  const role = await query(Parse.Role).equalTo('name', 'Admin').first(MASTER);
  const admins = new Set(role ? (await role.getUsers().query().limit(1000).find(MASTER)).map((u) => u.id) : []);
  const counts = await Promise.all(rows.map((u) => query('Trip').equalTo('owner', u).count(MASTER)));
  return { ...rest, users: rows.map((u, i) => ({ id: u.id, email: u.get('username'), name: u.get('displayName') || '', disabled: !!u.get('disabled'), admin: admins.has(u.id), trips: counts[i], createdAt: iso(u.createdAt) })) };
});

Parse.Cloud.define('adminSetUserStatus', async (request) => {
  const admin = await requireAdmin(request);
  const { userId, disabled, confirm } = request.params;
  if (typeof disabled !== 'boolean') invalid('Choose enable or disable.');
  if (disabled && confirm !== true) invalid('Confirm that you want to disable this account.');
  if (requireId(userId, 'user') === admin.id) forbidden('You cannot disable your own account.');
  const user = await query(Parse.User).equalTo('objectId', userId).first(MASTER);
  if (!user) notFound('User not found.');
  if (disabled && (await isAdmin(user))) forbidden('Remove the Admin role before disabling this account.');
  await user.save({ disabled }, MASTER);
  if (disabled) {
    // Sign the person out everywhere and stop pushes to their devices.
    const sessions = await findAll(query(Parse.Session).equalTo('user', user));
    if (sessions.length) await Parse.Object.destroyAll(sessions, MASTER);
    const devices = await findAll(query('DeviceToken').equalTo('user', user));
    devices.forEach((d) => d.set({ active: false, disabledReason: 'account_disabled' }));
    if (devices.length) await Parse.Object.saveAll(devices, MASTER);
  }
  await log(admin, disabled ? 'disable_user' : 'enable_user', user.get('username'));
  return { id: user.id, disabled };
});

/** Metadata only. No budget, expenses, notes or itinerary: those are private to the travellers. */
Parse.Cloud.define('adminListTrips', async (request) => {
  await requireAdmin(request);
  const { status, page } = request.params;
  const today = todayIn('UTC');
  const q = query('Trip').include(['destination', 'owner']).descending('startDate');
  if (status === 'upcoming') q.greaterThan('startDate', today);
  if (status === 'past') q.lessThan('endDate', today);
  if (status === 'active') q.lessThanOrEqualTo('startDate', today).greaterThanOrEqualTo('endDate', today);
  const { rows, ...rest } = await paged(q, page);
  const counts = await Promise.all(rows.map((t) => Promise.all([
    query('TripMember').equalTo('trip', t).equalTo('status', 'accepted').count(MASTER), query('Activity').equalTo('trip', t).count(MASTER),
  ])));
  return {
    ...rest,
    trips: rows.map((t, i) => ({
      id: t.id, city: t.get('destination').get('name'), country: t.get('destination').get('country'), startDate: t.get('startDate'), endDate: t.get('endDate'),
      owner: t.get('owner') ? t.get('owner').get('username') : '(deleted)', members: counts[i][0], activities: counts[i][1], createdAt: iso(t.createdAt),
      status: today < t.get('startDate') ? 'upcoming' : today > t.get('endDate') ? 'past' : 'active',
    })),
  };
});

Parse.Cloud.define('adminApiUsage', async (request) => {
  await requireAdmin(request);
  const hours = v.oneOf(request.params.hours || 24, [1, 24, 168], 'period');
  const rows = await findAll(query('ApiLog').greaterThan('createdAt', since(hours)).select(['api', 'ok', 'durationMs']));
  const cache = await findAll(query('APICache').select(['api', 'hits']));
  const apis = API_NAMES.map((api) => {
    const mine = rows.filter((r) => r.get('api') === api);
    const good = mine.filter((r) => r.get('ok'));
    return {
      api, calls: mine.length, failures: mine.length - good.length,
      avgMs: good.length ? Math.round(good.reduce((s, r) => s + r.get('durationMs'), 0) / good.length) : null,
      cacheHits: cache.filter((c) => c.get('api') === api).reduce((s, c) => s + (c.get('hits') || 0), 0),
    };
  });
  const recent = async (ok) => (await query('ApiLog').equalTo('ok', ok).descending('createdAt').limit(30).find(MASTER)).map((r) => ({
    id: r.id, api: r.get('api'), host: r.get('host'), status: r.get('status'), durationMs: r.get('durationMs'), error: r.get('error') || '', at: iso(r.createdAt),
  }));
  return { hours, apis, failures: await recent(false), calls: await recent(true) };
});

Parse.Cloud.define('adminListNotifications', async (request) => {
  await requireAdmin(request);
  const { status, type, page } = request.params;
  const q = query('Notification').include('recipient').descending('createdAt');
  if (status) q.equalTo('pushStatus', v.text(status, 'Status', { max: 30 }));
  if (type) q.equalTo('type', v.text(type, 'Type', { max: 30 }));
  const { rows, ...rest } = await paged(q, page);
  return {
    ...rest,
    notifications: rows.map((n) => ({
      id: n.id, type: n.get('type'),
      // Trip alerts can hold private amounts and names. Admins see the text of their own announcements only.
      title: n.get('type') === 'announcement' ? n.get('title') : '', recipient: n.get('recipient') ? n.get('recipient').get('username') || '(deleted)' : '(deleted)',
      status: n.get('pushStatus'), error: n.get('pushError') || '', devices: (n.get('tickets') || []).length, read: !!n.get('readAt'), at: iso(n.createdAt), checkedAt: iso(n.get('receiptsCheckedAt')),
    })),
  };
});

Parse.Cloud.define('adminCheckReceipts', async (request) => {
  await requireAdmin(request);
  return checkReceipts({ minAgeMinutes: 0 });
});

Parse.Cloud.define('adminGetSettings', async (request) => {
  await requireAdmin(request);
  return { settings: await getConfig(), apis: API_NAMES };
});

Parse.Cloud.define('adminSaveSettings', async (request) => {
  const admin = await requireAdmin(request);
  const { settings } = request.params;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) invalid('No settings to save.');
  const saved = await saveConfig(settings);
  await log(admin, 'save_settings', Object.keys(settings).join(', '), { settings });
  return { settings: saved };
});

Parse.Cloud.define('adminRunJob', async (request) => {
  const admin = await requireAdmin(request);
  const job = v.oneOf(request.params.job, JOB_NAMES, 'job');
  await log(admin, 'run_job', job);
  return runJob(job, 'admin');
});
