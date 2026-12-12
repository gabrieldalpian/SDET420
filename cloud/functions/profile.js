'use strict';
/** Account, preferences and devices. */
const { MASTER, query, userAcl, createUnique } = require('../lib/db');
const { requireUser, isAdmin } = require('../lib/auth');
const { DEFAULT_ALERTS, NOTIFICATION_TYPES } = require('../lib/constants');
const { invalid } = require('../lib/errors');
const { isExpoToken } = require('../lib/push');
const v = require('../lib/validate');

async function loadPreferences(user) {
  const { row } = await createUnique('UserPreferences', 'uniqueKey', user.id, {
    user, interests: [], homeCurrency: 'USD', alerts: DEFAULT_ALERTS, pace: 'balanced', units: 'metric',
  }, userAcl(user));
  return row;
}
const preferencesJson = (p) => ({
  interests: p.get('interests') || [], homeCurrency: p.get('homeCurrency') || 'USD',
  alerts: { ...DEFAULT_ALERTS, ...(p.get('alerts') || {}) }, pace: p.get('pace') || 'balanced', units: p.get('units') || 'metric',
});
const userJson = (u) => ({
  id: u.id, email: u.get('email') || u.get('username'), displayName: u.get('displayName') || '', homeCity: u.get('homeCity') || '',
  emailVerified: !!u.get('emailVerified'), createdAt: u.createdAt ? u.createdAt.toISOString() : null,
});

Parse.Cloud.define('getProfile', async (request) => {
  const user = requireUser(request);
  await user.fetch(MASTER);
  return { user: userJson(user), preferences: preferencesJson(await loadPreferences(user)), isAdmin: await isAdmin(user) };
});

Parse.Cloud.define('updateProfile', async (request) => {
  const user = requireUser(request);
  const { params } = request;
  const changes = {};
  if (params.displayName !== undefined) changes.displayName = v.text(params.displayName, 'Name', { max: 60 });
  if (params.homeCity !== undefined) changes.homeCity = v.text(params.homeCity, 'Home city', { max: 80, required: false });
  await user.save(changes, MASTER);
  return { user: userJson(user) };
});

Parse.Cloud.define('savePreferences', async (request) => {
  const user = requireUser(request);
  const { params } = request;
  const changes = {};
  if (params.interests !== undefined) changes.interests = v.interests(params.interests);
  if (params.homeCurrency !== undefined) changes.homeCurrency = v.currency(params.homeCurrency, 'home currency');
  if (params.pace !== undefined) changes.pace = v.pace(params.pace);
  if (params.units !== undefined) changes.units = v.oneOf(params.units, ['metric', 'imperial'], 'unit system');
  const row = await loadPreferences(user);
  if (params.alerts !== undefined) {
    const known = ['push', ...NOTIFICATION_TYPES];
    const entries = Object.entries(params.alerts || {});
    if (entries.some(([k, on]) => !known.includes(k) || typeof on !== 'boolean')) invalid('Unknown notification setting.');
    changes.alerts = { ...DEFAULT_ALERTS, ...(row.get('alerts') || {}), ...Object.fromEntries(entries) };
  }
  await row.save(changes, MASTER);
  return { preferences: preferencesJson(row) };
});

Parse.Cloud.define('registerDevice', async (request) => {
  const user = requireUser(request);
  const { expoToken, platform } = request.params;
  if (!isExpoToken(expoToken)) invalid('This is not an Expo push token.');
  v.oneOf(platform, ['ios', 'android'], 'platform');
  const attrs = { user, platform, active: true, disabledReason: '', lastSeenAt: new Date() };
  const { row, created } = await createUnique('DeviceToken', 'expoToken', expoToken, attrs);
  // The phone may have belonged to another account: the token follows the person signed in now.
  if (!created) await row.save(attrs, MASTER);
  return { registered: true };
});

Parse.Cloud.define('unregisterDevice', async (request) => {
  const user = requireUser(request);
  const row = await query('DeviceToken').equalTo('expoToken', String(request.params.expoToken)).equalTo('user', user).first(MASTER);
  if (row) await row.save({ active: false, disabledReason: 'signed_out' }, MASTER);
  return { registered: false };
});

module.exports = { loadPreferences, preferencesJson, userJson };
