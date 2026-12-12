'use strict';
/** Small helpers over Parse. Everything here runs with the master key after access was checked. */
const MASTER = { useMasterKey: true };

const query = (className) => new Parse.Query(className);
const ref = (className, id) => Parse.Object.extend(className).createWithoutData(id);

/** Read ACL only: clients never write rows, Cloud Functions do. */
function userAcl(user) {
  const acl = new Parse.ACL();
  acl.setReadAccess(user.id || user, true);
  return acl;
}
/** ACL of an account row: only that person, read and write. */
function selfAcl(userId) {
  const acl = new Parse.ACL();
  acl.setReadAccess(userId, true);
  acl.setWriteAccess(userId, true);
  return acl;
}
const tripRoleName = (tripId) => `trip_${tripId}`;
function tripAcl(tripId, alsoUserId) {
  const acl = new Parse.ACL();
  acl.setRoleReadAccess(tripRoleName(tripId), true);
  if (alsoUserId) acl.setReadAccess(alsoUserId, true);
  return acl;
}
function publicAcl() {
  const acl = new Parse.ACL();
  acl.setPublicReadAccess(true);
  return acl;
}
function lockedAcl() {
  return new Parse.ACL();
}

async function create(className, attrs, acl) {
  const row = new Parse.Object(className);
  row.setACL(acl || lockedAcl());
  return row.save(attrs, MASTER);
}

/**
 * Insert a row that must be unique on `field`. Parse has no unique index for custom classes, so:
 * look first, insert, then look again. If two requests raced, both keep the same winner
 * (oldest row, then lowest id) and the loser deletes its own copy.
 * Returns { row, created }.
 */
async function createUnique(className, field, value, attrs, acl) {
  const find = () => query(className).equalTo(field, value).ascending('createdAt').addAscending('objectId').limit(5).find(MASTER);
  const [existing] = await find();
  if (existing) return { row: existing, created: false };
  const mine = await create(className, { ...attrs, [field]: value }, acl);
  const all = await find();
  const winner = all[0] || mine;
  if (winner.id === mine.id) return { row: mine, created: true };
  await mine.destroy(MASTER).catch(() => {});
  return { row: winner, created: false };
}

/** Every row of a query, past the 100/1000 limits. */
async function findAll(q) {
  const out = [];
  q.limit(1000).ascending('objectId');
  for (;;) {
    const page = await q.find(MASTER);
    out.push(...page);
    if (page.length < 1000) return out;
    q.greaterThan('objectId', page[page.length - 1].id);
  }
}
const iso = (date) => (date ? date.toISOString() : null);

module.exports = { MASTER, query, ref, userAcl, selfAcl, tripAcl, publicAcl, lockedAcl, tripRoleName, create, createUnique, findAll, iso };
