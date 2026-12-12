'use strict';
/** Access checks. Every Cloud Function starts with one of these. */
const { MASTER, query } = require('./db');
const { fail, invalid, notFound, forbidden } = require('./errors');

const LEVELS = { viewer: 1, editor: 2, owner: 3 };

function requireUser(request) {
  if (!request.user) fail(Parse.Error.INVALID_SESSION_TOKEN, 'Please sign in first.');
  return request.user;
}

async function isAdmin(user) {
  const role = await query(Parse.Role).equalTo('name', 'Admin').equalTo('users', user).first(MASTER);
  return !!role;
}
async function requireAdmin(request) {
  const user = requireUser(request);
  if (!(await isAdmin(user))) forbidden('This account is not an administrator.');
  return user;
}

const isId = (v) => typeof v === 'string' && /^[A-Za-z0-9]{8,32}$/.test(v);
function requireId(value, what = 'id') {
  if (!isId(value)) invalid(`Missing or invalid ${what}.`);
  return value;
}

/**
 * Load a trip the caller may use at `level` (viewer, editor, owner).
 * People outside the trip get "not found", so trip ids cannot be probed.
 */
async function requireTrip(request, tripId, level = 'viewer') {
  const user = requireUser(request);
  requireId(tripId, 'trip');
  const trip = await query('Trip').include('destination').include('owner').equalTo('objectId', tripId).first(MASTER);
  if (!trip) notFound('Trip not found.');
  let role = null;
  if (trip.get('owner').id === user.id) role = 'owner';
  else {
    const member = await query('TripMember').equalTo('trip', trip).equalTo('user', user)
      .equalTo('status', 'accepted').first(MASTER);
    role = member ? member.get('role') : null;
  }
  if (!role) notFound('Trip not found.');
  if (LEVELS[role] < LEVELS[level]) {
    forbidden(level === 'owner' ? 'Only the trip owner can do that.' : 'You can view this trip but not change it.');
  }
  return { user, trip, role };
}

module.exports = { requireUser, requireAdmin, isAdmin, requireTrip, requireId, isId };
