'use strict';
/** Travel companions: invite, answer, change role, remove. */
const { MASTER, query, createUnique, tripAcl } = require('../lib/db');
const { requireUser, requireTrip, requireId } = require('../lib/auth');
const { getConfig } = require('../lib/config');
const { invalid, notFound, forbidden } = require('../lib/errors');
const { shortDay } = require('../lib/dates');
const { notify } = require('../lib/push');
const trips = require('../lib/trips');
const v = require('../lib/validate');

const MAX_MEMBERS = 20;
const ROLES = ['viewer', 'editor'];

function memberJson(m, viewerId) {
  const user = m.get('user');
  return {
    id: m.id, name: (user && user.get('displayName')) || '', email: m.get('invitedEmail'), role: m.get('role'),
    status: m.get('status'), isMe: !!user && user.id === viewerId,
  };
}
async function readMembers(trip, role, viewerId) {
  const rows = await query('TripMember').equalTo('trip', trip).containedIn('status', ['accepted', 'pending', 'declined'])
    .include('user').ascending('createdAt').limit(100).find(MASTER);
  // Only the owner sees who declined or has not answered, and the e-mail addresses of others.
  const members = rows.map((m) => memberJson(m, viewerId)).filter((m) => role === 'owner' || m.status === 'accepted')
    .map((m) => (role === 'owner' || m.isMe ? m : { ...m, email: '' }));
  return { trip: trips.tripJson(trip, role), members };
}

/** Tell the invited person, if they have an account. */
async function announceInvite(member, trip, inviterName) {
  const user = member.get('user');
  if (!user) return null;
  return notify({
    userId: user.id, type: 'trip_invitation', title: 'Trip invitation', tripId: trip.id, route: '/trips',
    message: `${inviterName} invited you to ${trip.get('title')}, ${shortDay(trip.get('startDate'))} to ${shortDay(trip.get('endDate'))}.`,
    dedupeKey: `invite:${member.id}:${member.get('inviteCount')}`,
  });
}

Parse.Cloud.define('listTripMembers', async (request) => {
  const { trip, role, user } = await requireTrip(request, request.params.tripId);
  return readMembers(trip, role, user.id);
});

Parse.Cloud.define('inviteTripMember', async (request) => {
  const { trip, user, role } = await requireTrip(request, request.params.tripId, 'owner');
  const email = v.email(request.params.email);
  const memberRole = v.oneOf(request.params.role || 'editor', ROLES, 'role');
  const myEmail = (user.get('email') || user.get('username') || '').toLowerCase();
  if (email === myEmail) invalid('You are already in this trip.');
  const active = await query('TripMember').equalTo('trip', trip).containedIn('status', ['accepted', 'pending']).count(MASTER);
  if (active >= MAX_MEMBERS) invalid(`A trip can have ${MAX_MEMBERS} people at most.`);

  const account = await query(Parse.User).equalTo('username', email).first(MASTER);
  const verifiedOnly = (await getConfig()).requireVerifiedEmail;
  const linked = account && (!verifiedOnly || account.get('emailVerified')) ? account : null;
  const acl = tripAcl(trip.id, linked ? linked.id : undefined);
  const fresh = { trip, invitedEmail: email, role: memberRole, status: 'pending', invitedBy: user, inviteCount: 1, ...(linked ? { user: linked } : {}) };
  const { row, created } = await createUnique('TripMember', 'uniqueKey', `${trip.id}:${email}`, fresh, acl);
  if (!created) {
    if (row.get('status') === 'accepted') invalid('This person is already in the trip.');
    if (row.get('status') === 'pending') invalid('This person already has an open invitation.');
    row.setACL(acl);
    await row.save({ ...fresh, inviteCount: (row.get('inviteCount') || 0) + 1 }, MASTER);
  }
  await announceInvite(row, trip, user.get('displayName') || 'A traveller');
  // The answer is the same whether or not the address has an account.
  return { invited: email, ...(await readMembers(trip, role, user.id)) };
});

Parse.Cloud.define('respondToInvite', async (request) => {
  const user = requireUser(request);
  const { memberId, accept } = request.params;
  if (typeof accept !== 'boolean') invalid('Accept or decline the invitation.');
  const row = await query('TripMember').include('trip').equalTo('objectId', requireId(memberId, 'invitation')).equalTo('user', user).first(MASTER);
  if (!row || row.get('status') !== 'pending') notFound('This invitation is no longer open.');
  if (accept) await trips.setRoleMember(row.get('trip').id, user, true);
  await row.save({ status: accept ? 'accepted' : 'declined' }, MASTER);
  return { accepted: accept, tripId: accept ? row.get('trip').id : null };
});

Parse.Cloud.define('updateTripMember', async (request) => {
  const { trip, role, user } = await requireTrip(request, request.params.tripId, 'owner');
  const row = await query('TripMember').equalTo('objectId', requireId(request.params.memberId, 'member')).equalTo('trip', trip).first(MASTER);
  if (!row) notFound('Member not found.');
  if (row.get('role') === 'owner') forbidden('The owner role cannot be changed.');
  await row.save({ role: v.oneOf(request.params.role, ROLES, 'role') }, MASTER);
  return readMembers(trip, role, user.id);
});

/** Owner removes someone, or a member leaves. */
Parse.Cloud.define('removeTripMember', async (request) => {
  const { trip, role, user } = await requireTrip(request, request.params.tripId);
  const row = await query('TripMember').equalTo('objectId', requireId(request.params.memberId, 'member')).equalTo('trip', trip).first(MASTER);
  if (!row) notFound('Member not found.');
  const person = row.get('user');
  const leaving = !!person && person.id === user.id;
  if (row.get('role') === 'owner') forbidden('The owner cannot leave. Delete the trip instead.');
  if (role !== 'owner' && !leaving) forbidden('Only the trip owner can do that.');
  if (person) await trips.setRoleMember(trip.id, person, false);
  row.setACL(tripAcl(trip.id));
  await row.save({ status: 'removed' }, MASTER);
  return leaving ? { left: true } : readMembers(trip, role, user.id);
});

/** After sign-up: connect invitations that were sent to this e-mail earlier. */
async function linkPendingInvites(user) {
  const email = (user.get('email') || user.get('username') || '').toLowerCase();
  if (!email) return 0;
  if ((await getConfig()).requireVerifiedEmail && !user.get('emailVerified')) return 0;
  const rows = await query('TripMember').equalTo('invitedEmail', email).equalTo('status', 'pending').doesNotExist('user')
    .include(['trip', 'invitedBy']).limit(50).find(MASTER);
  for (const row of rows) {
    row.setACL(tripAcl(row.get('trip').id, user.id));
    await row.save({ user }, MASTER);
    const inviter = row.get('invitedBy');
    await announceInvite(row, row.get('trip'), (inviter && inviter.get('displayName')) || 'A traveller');
  }
  return rows.length;
}
module.exports = { linkPendingInvites };
