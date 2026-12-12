'use strict';
/** Account triggers. Other classes cannot be written by clients, so they need none. */
const { MASTER, selfAcl } = require('./lib/db');
const { forbidden, invalid } = require('./lib/errors');
const { loadPreferences } = require('./functions/profile');
const { linkPendingInvites } = require('./functions/members');

const CLIENT_FIELDS = ['username', 'email', 'password', 'displayName', 'homeCity', 'authData', 'ACL'];

Parse.Cloud.beforeSave(Parse.User, async (request) => {
  const user = request.object;
  if (!request.master) {
    const extra = user.dirtyKeys().filter((k) => !CLIENT_FIELDS.includes(k));
    if (extra.length) forbidden(`You cannot change: ${extra.join(', ')}.`);
  }
  if (user.dirty('username') || user.dirty('email')) {
    const email = String(user.get('email') || user.get('username') || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) invalid('Enter a valid e-mail address.');
    if (user.get('username') !== email) user.set('username', email);
    if (user.get('email') !== email) user.set('email', email);
  }
  for (const [field, max] of [['displayName', 60], ['homeCity', 80]]) {
    const value = user.get(field);
    // On a new account Parse reports unset fields as dirty too.
    if (!user.dirty(field) || value === undefined || value === null) continue;
    if (typeof value !== 'string' || value.length > max) invalid(`${field === 'displayName' ? 'Name' : 'Home city'} is too long.`);
  }
  // Nobody but the user can read the account row. A new user has no id yet: afterSave does it.
  if (user.id) user.setACL(selfAcl(user.id));
});

Parse.Cloud.afterSave(Parse.User, async (request) => {
  const user = request.object;
  if (request.original) return;
  user.setACL(selfAcl(user.id));
  await user.save(null, MASTER);
  await loadPreferences(user);
  await linkPendingInvites(user).catch((e) => console.error('linkPendingInvites', e.message));
});

Parse.Cloud.beforeLogin(async (request) => {
  if (request.object.get('disabled')) forbidden('This account has been disabled. Contact support.');
});
