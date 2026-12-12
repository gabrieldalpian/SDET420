'use strict';
/** Notification centre and authorised dispatch. */
const { MASTER, query, findAll, create } = require('../lib/db');
const { requireUser, isAdmin, isId } = require('../lib/auth');
const { invalid, notFound, forbidden } = require('../lib/errors');
const { mapLimit } = require('../lib/http');
const { notify, notificationJson } = require('../lib/push');
const v = require('../lib/validate');

Parse.Cloud.define('listNotifications', async (request) => {
  const user = requireUser(request);
  const mine = () => query('Notification').equalTo('recipient', user);
  const [rows, unread] = await Promise.all([
    mine().descending('createdAt').limit(100).find(MASTER), mine().doesNotExist('readAt').count(MASTER),
  ]);
  return { notifications: rows.map(notificationJson), unread };
});

Parse.Cloud.define('markNotificationsRead', async (request) => {
  const user = requireUser(request);
  const { ids, all } = request.params;
  const q = query('Notification').equalTo('recipient', user).doesNotExist('readAt');
  if (!all) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(isId)) invalid('Choose notifications to mark as read.');
    q.containedIn('objectId', ids);
  }
  const rows = await findAll(q);
  rows.forEach((n) => n.set('readAt', new Date()));
  if (rows.length) await Parse.Object.saveAll(rows, MASTER);
  return { updated: rows.length, unread: await query('Notification').equalTo('recipient', user).doesNotExist('readAt').count(MASTER) };
});

/** Only app paths, so a push can never open an outside address. */
function safeRoute(route) {
  if (!route) return '/alerts';
  if (typeof route !== 'string' || !/^\/[A-Za-z0-9/_-]{0,120}$/.test(route) || route.startsWith('//')) invalid('The screen to open must be an app path such as /trips.');
  return route;
}

/**
 * target 'me': anyone may send a test push to their own devices.
 * target 'all' or an e-mail: administrators only. 'all' needs confirm=true. Every send is logged.
 * requestId makes a repeated click harmless.
 */
Parse.Cloud.define('sendPushNotification', async (request) => {
  const user = requireUser(request);
  const { target = 'me', confirm, requestId } = request.params;
  if (target === 'me') {
    const slot = Math.floor(Date.now() / 10000); // one test push per 10 seconds
    const result = await notify({
      userId: user.id, type: 'announcement', title: 'Test notification', message: 'Push works on this phone.',
      route: '/settings', dedupeKey: `test:${user.id}:${slot}`,
    });
    return { recipients: 1, sent: result.status === 'sent' ? 1 : 0, statuses: { [result.status]: 1 } };
  }

  if (!(await isAdmin(user))) forbidden('Only administrators can send notifications to other people.');
  const title = v.text(request.params.title, 'Title', { max: 80 });
  const message = v.text(request.params.message, 'Message', { max: 240 });
  const route = safeRoute(request.params.route);
  if (typeof requestId !== 'string' || !/^[\w-]{8,64}$/.test(requestId)) invalid('Missing request id.');
  let recipients;
  if (target === 'all') {
    if (confirm !== true) invalid('Confirm the broadcast before sending it.');
    recipients = await findAll(query(Parse.User).notEqualTo('disabled', true));
  } else {
    const person = await query(Parse.User).equalTo('username', v.email(target)).first(MASTER);
    if (!person) notFound('No account uses this e-mail.');
    recipients = [person];
  }
  await create('AdminLog', { admin: user, action: target === 'all' ? 'broadcast' : 'push_to_user', target: target === 'all' ? 'everyone' : target, details: { title, message, route, recipients: recipients.length } });
  const results = await mapLimit(recipients, 5, (r) => notify({ userId: r.id, type: 'announcement', title, message, route, dedupeKey: `admin:${requestId}:${r.id}` }));
  const statuses = {};
  results.forEach((r) => { statuses[r.status] = (statuses[r.status] || 0) + 1; });
  return { recipients: recipients.length, sent: statuses.sent || 0, statuses };
});
