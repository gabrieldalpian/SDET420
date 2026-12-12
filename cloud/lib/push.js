'use strict';
/**
 * Notifications. notify() is the only way to create one:
 * claim dedupe key → save history → check opt-out → find devices → send → store tickets.
 */
const { MASTER, query, ref, userAcl, createUnique } = require('./db');
const { getConfig } = require('./config');
const { fetchJson } = require('./http');
const { DEFAULT_ALERTS } = require('./constants');

const EXPO = process.env.EXPO_PUSH_BASE || 'https://exp.host/--/api/v2/push';
const CHANNEL = 'trip-alerts';
const isExpoToken = (t) => typeof t === 'string' && /^Expo(nent)?PushToken\[[^\]]{4,100}\]$/.test(t);

function expoHeaders() {
  // Optional: set EXPO_ACCESS_TOKEN on the server when "enhanced push security" is on.
  const token = process.env.EXPO_ACCESS_TOKEN;
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

/** POST messages in batches of 100. One ticket per message, same order. Never throws. */
async function postToExpo(messages) {
  const tickets = [];
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    try {
      const res = await fetchJson('expo-push', `${EXPO}/send`, {
        // No automatic retry: a timeout may still have delivered, and a double alert is worse than a logged failure.
        method: 'POST', headers: expoHeaders(), body: JSON.stringify(batch), timeoutMs: 15000, retries: 0,
      });
      batch.forEach((_, j) => tickets.push((res.data || [])[j] || { status: 'error', message: 'No ticket returned' }));
    } catch (error) {
      batch.forEach(() => tickets.push({ status: 'error', message: error.reason || error.message }));
    }
  }
  return tickets;
}

async function turnOffToken(tokenId, reason) {
  await ref('DeviceToken', tokenId).save({ active: false, disabledReason: reason }, MASTER).catch(() => {});
}

async function wantsPush(userId, type) {
  const prefs = await query('UserPreferences').equalTo('user', ref('_User', userId)).first(MASTER);
  const alerts = { ...DEFAULT_ALERTS, ...((prefs && prefs.get('alerts')) || {}) };
  return alerts.push !== false && alerts[type] !== false;
}

/**
 * Send one notification to one person, once per dedupeKey.
 * route: app path opened on tap, e.g. /trip/abc/itinerary
 * Returns { created, status, id }. created=false means this alert went out before.
 */
async function notify({ userId, type, title, message, tripId, route, dedupeKey }) {
  const user = ref('_User', userId);
  const { row, created } = await createUnique('Notification', 'dedupeKey', dedupeKey, {
    recipient: user, type, title, message, route: route || '/alerts', pushStatus: 'sending', tickets: [],
    ...(tripId ? { trip: ref('Trip', tripId) } : {}),
  }, userAcl(userId));
  if (!created) return { created: false, status: 'duplicate', id: row.id };

  const finish = async (pushStatus, extra = {}) => {
    await row.save({ pushStatus, ...extra }, MASTER);
    return { created: true, status: pushStatus, id: row.id };
  };
  if (!(await getConfig()).pushEnabled) return finish('push_disabled');
  if (!(await wantsPush(userId, type))) return finish('opted_out');

  const devices = await query('DeviceToken').equalTo('user', user).equalTo('active', true).limit(20).find(MASTER);
  if (!devices.length) return finish('no_device');

  const unread = await query('Notification').equalTo('recipient', user).doesNotExist('readAt').count(MASTER);
  const answers = await postToExpo(devices.map((d) => ({
    to: d.get('expoToken'), title, body: message, sound: 'default', priority: 'high', channelId: CHANNEL, badge: unread,
    data: { route: route || '/alerts', type, notificationId: row.id, ...(tripId ? { tripId } : {}) },
  })));
  const tickets = answers.map((t, i) => ({
    id: t.id || '', tokenId: devices[i].id, status: t.status, error: t.status === 'ok' ? '' : (t.details && t.details.error) || t.message || 'Unknown error',
  }));
  await Promise.all(tickets.filter((t) => t.error === 'DeviceNotRegistered').map((t) => turnOffToken(t.tokenId, t.error)));
  const ok = tickets.some((t) => t.status === 'ok');
  return finish(ok ? 'sent' : 'failed', {
    tickets, sentAt: new Date(), pushError: ok ? '' : tickets[0].error,
  });
}

/**
 * Ask Expo what happened to sent notifications. Receipts are ready after about 15 minutes
 * and kept for 24 hours.
 */
async function checkReceipts({ minAgeMinutes = 15 } = {}) {
  const now = Date.now();
  const rows = await query('Notification').equalTo('pushStatus', 'sent')
    .lessThan('sentAt', new Date(now - minAgeMinutes * 60000))
    .ascending('sentAt').limit(1000).find(MASTER);
  const stats = { checked: 0, delivered: 0, failed: 0, waiting: 0 };
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    const ids = batch.flatMap((r) => r.get('tickets').map((t) => t.id)).filter(Boolean);
    let receipts = {};
    try {
      const res = await fetchJson('expo-push', `${EXPO}/getReceipts`, {
        method: 'POST', headers: expoHeaders(), body: JSON.stringify({ ids }), timeoutMs: 15000,
      });
      receipts = res.data || {};
    } catch (_) { stats.waiting += batch.length; continue; }
    for (const row of batch) {
      stats.checked++;
      const tickets = row.get('tickets').map((t) => {
        const r = receipts[t.id];
        if (!r) return t;
        return { ...t, receipt: r.status, error: r.status === 'ok' ? '' : (r.details && r.details.error) || r.message || 'Unknown error' };
      });
      await Promise.all(tickets.filter((t) => t.error === 'DeviceNotRegistered').map((t) => turnOffToken(t.tokenId, t.error)));
      const known = tickets.filter((t) => t.receipt);
      const expired = now - row.get('sentAt').getTime() > 24 * 3600000;
      if (!known.length && !expired) { stats.waiting++; continue; }
      const delivered = known.some((t) => t.receipt === 'ok');
      if (delivered) stats.delivered++;
      else stats.failed++;
      await row.save({
        tickets, receiptsCheckedAt: new Date(), pushStatus: delivered ? 'delivered' : 'failed',
        pushError: delivered ? '' : (known[0] && known[0].error) || 'No receipt from Expo after 24 hours',
      }, MASTER);
    }
  }
  return stats;
}

function notificationJson(n) {
  const trip = n.get('trip');
  return {
    id: n.id, type: n.get('type'), title: n.get('title'), message: n.get('message'), route: n.get('route') || '/alerts',
    tripId: trip ? trip.id : null, read: !!n.get('readAt'), pushStatus: n.get('pushStatus'), createdAt: n.createdAt.toISOString(),
  };
}
module.exports = { notify, checkReceipts, isExpoToken, notificationJson, CHANNEL };
