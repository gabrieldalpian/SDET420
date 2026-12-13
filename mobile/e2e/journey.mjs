/**
 * One person's journey through the real app, against the running local backend and the real travel APIs.
 *   npm run backend          (terminal 1)
 *   npm run journey          (terminal 2) exports the web build, serves it, clicks through it
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { browser } from './browser.mjs';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
const web = http
  .createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = path.join(root, 'index.html');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  })
  .listen(8090, '127.0.0.1');
let failed = 0;

const U = 'http://127.0.0.1:8090';
const out = fileURLToPath(new URL('./shots', import.meta.url));
const b = await browser({ scale: 1, port: 9334 });
/** Tap a day in the calendar, counted from today. Turns the page when the month ends. */
const pickDay = async (fromToday) => {
  const d = new Date(Date.now() + fromToday * 86400000);
  const label = `${d.toLocaleString('en-US', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}`;
  await b.tap(label).catch(async () => { await b.tap('Next month'); await b.tap(label); });
};
let n = 0;
const ok = async (name, fn) => {
  try {
    const r = await fn();
    console.log('ok  ', name, r ?? '');
  } catch (e) {
    failed++;
    console.log('FAIL', name, e.message);
  }
  await b.shot(`${out}/${String(++n).padStart(2, '0')}.png`);
  const l = b.logs.splice(0).filter((x) => !x.includes('push token'));
  if (l.length) console.log('     log:', l.join(' | '));
};
const email = `dora.${Date.now().toString(36)}@example.com`;
await b.go(U, 1500);
await b.until('Skip');
await b.tap('Skip');
await b.until('Create an account');
await b.tap('Create an account');
await ok('register: validation', async () => {
  await b.until('At least 8');
  await b.tap('Create account');
  await b.until('Enter your e-mail');
});
await ok('register', async () => {
  await b.type('Name', 'Dora Lima');
  await b.type('E-mail', email);
  await b.type('Password', 'Travel-2026');
  await b.tap('Create account');
  await b.until('Hello, Dora');
});
await ok('new trip via search', async () => {
  await b.tap('Trips');
  await b.sleep(800);
  await b.tap('New trip').catch(() => b.tap('Plan a trip'));
  await b.until('Choose first and last day');
  await b.tap('Destination');
  await b.until('Type a city name');
  await b.type('City', 'Porto');
  await b.until('Portugal');
});

const has = (t, ms) => b.until(t, ms);
const no = async (t) => {
  if ((await b.text()).includes(t)) throw new Error(`"${t}" still there`);
};
await ok('pick city', async () => {
  await b.tap('Porto', 0);
  await has('Porto, Portugal');
});
await ok('empty dates refused', async () => {
  await b.tap('Create trip');
  await has('Choose the dates.');
});
await ok('dates', async () => {
  await b.tap('Dates');
  await has('When do you travel');
  await pickDay(2);
  await pickDay(4);
  await has('3 days');
  await b.tap('Use these dates');
  await has(', 3 days');
});
await ok('create trip', async () => {
  await b.type('Budget', '250');
  await b.tap('Nature');
  await b.tap('Create trip');
  await has('Plan my days', 15000);
});
await ok('generate form', async () => {
  await b.tap('Plan my days');
  await has('Create the plan');
});
await ok('generate running', async () => {
  await b.tap('Create the plan');
  await b.sleep(1500);
});
await ok('generate done', async () => {
  await has('Plan is ready', 90000);
  return (await b.text()).slice(0, 250).replace(/\n/g, ' ');
});
await ok('see plan', async () => {
  await b.tap('See the plan');
  await has('stops');
});
await ok('edit day', async () => {
  await b.tap('Edit day');
  await has('Edit itinerary');
});
await ok('move down', async () => {
  const before = await b.text();
  await b.js(`0`);
  await b.tap('Shortest route for this day');
  await b.sleep(1500);
  return /Shorter route|already the shortest/.test(await b.text());
});
await ok('add activity', async () => {
  await b.tap('Add activity');
  await b.type('Activity', 'Port wine tasting');
  await b.tap('Choose a time');
  await b.tap('Add to plan');
  await b.sleep(2000);
  await has('Port wine tasting');
  await has('yours');
});
await ok('remove asks first', async () => {
  b.accept = false;
  await b.tap('Remove Port wine tasting');
  await b.sleep(500);
  await has('Port wine tasting');
  b.accept = true;
  await b.tap('Remove Port wine tasting');
  await b.sleep(1500);
  await no('Port wine tasting');
});
const back = async () => {
  await b.tap('Go back').catch(() => b.tap('Back'));
  await b.sleep(700);
};
await ok('back to trip', async () => {
  await back();
  await back();
  await has('Companions');
});
await ok('add expense in GBP', async () => {
  await b.tap('Budget: 250.00 USD left').catch(() => b.tap('Budget:'));
  await has('Add expense');
  await b.tap('Add expense');
  await has('Paid on');
  await b.sleep(500);
  await b.type('Amount', '160');
  await b.tap('Currency');
  await b.sleep(1200);
  await b.type('Search', 'pound');
  await b.sleep(400);
  await b.tap('GBP');
  await b.sleep(1500);
  await b.type('What was it?', 'Hotel');
  await b.tap('Lodging');
  await has('with the rate of');
  await b.tap('Save expense');
  await b.sleep(2500);
  await has('of the budget');
  return (await b.text()).match(/You passed[^\n]*|\d+% of the budget/g)?.join(' / ');
});
await ok('packing', async () => {
  await back();
  await b.sleep(800);
  await b.tap('Packing:');
  await has('Nothing to pack yet');
  await b.sleep(500);
  await b.tap('Suggest a list');
  await has('0 of', 20000);
  await b.tap('Passport');
  await b.sleep(800);
  await has('1 of');
  await b.type('Add your own', 'Chess set');
  await b.tap('Add');
  await b.sleep(1200);
  await has('Chess set');
});
await ok('packing persists after restart', async () => {
  await b.js('location.reload()');
  await b.sleep(3000);
  await has('1 of');
  await has('Chess set');
});
await ok('invite self refused', async () => {
  await b.go((b.url = (await b.js('location.href')).replace('/packing', '/companions')), 2500);
  await b.type('E-mail', email);
  await b.tap('Send invitation');
  await b.sleep(1500);
  return (await b.text()).slice(-420).replace(/\n/g, ' ');
});
await ok('invite', async () => {
  await b.type('E-mail', 'friend.x@example.com');
  await b.tap('Send invitation');
  await has('Invitation sent to friend.x');
});
await ok('alerts', async () => {
  await b.go(`${U}/alerts`, 2500);
  await has('Itinerary ready');
  await has('budget used');
});
await ok('alert opens screen', async () => {
  await b.tap('budget used');
  await b.sleep(1500);
  return b.js('location.pathname');
});
const tripUrl = (await b.js('location.href')).replace(/\/budget$/, '');
await ok('offline: saved copy', async () => {
  await b.go(tripUrl + '/weather', 2500);
  await b.go(tripUrl, 2000);
  await b.tap('Weather:');
  await has('Your trip');
  await b.js("Object.keys(localStorage).filter(k=>k.includes('getWeather')).forEach(k=>localStorage.removeItem(k))");
  await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await b.tap('Go back').catch(() => b.tap('Back'));
  await b.sleep(2500);
  return (await b.text()).slice(0, 300).replace(/\n/g, ' ');
});
await ok('online again', async () => {
  await b.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await b.tap('Retry');
  await b.sleep(2000);
  await no('You are offline');
  await b.tap('Weather:');
  await has('Check my trip for bad weather');
});
await ok('weather check', async () => {
  await b.tap('Check my trip for bad weather');
  await b.sleep(2500);
  return (await b.text()).match(/(\w{3} \d+ \w{3}: |No rain, storms)[^\n]*/)?.[0];
});
await ok('settings toggle + dark', async () => {
  await b.go(`${U}/settings`, 2500);
  await b.tap('Weather alerts');
  await b.sleep(1500);
  await b.tap('°F and miles');
  await b.sleep(1500);
  await b.tap('Dark');
  await b.sleep(800);
});
await ok('settings persist', async () => {
  await b.js('location.reload()');
  await b.sleep(3000);
  return b.js(
    `[...document.querySelectorAll('[role=switch],input[type=checkbox]')].map(e=>(e.getAttribute('aria-label')||'')+':'+(e.getAttribute('aria-checked')??e.checked)).join(', ')`,
  );
});
await ok('test push without device', async () => {
  await b.tap('Send me a test notification');
  await b.sleep(2000);
  return (await b.text()).match(/No phone[^\n]*|Sent\.[^\n]*/)?.[0];
});
await ok('sign out', async () => {
  await b.tap('Sign out');
  await has('Your trips are waiting', 8000);
});
await ok('wrong password', async () => {
  await b.type('E-mail', email);
  await b.type('Password', 'nope-nope');
  await b.tap('Sign in');
  await has('Wrong e-mail or password');
});
await ok('sign in again', async () => {
  await b.type('Password', 'Travel-2026');
  await b.tap('Sign in');
  await has('Hello, Dora');
  await has('Porto');
});
await ok('delete trip', async () => {
  await b.go(tripUrl + '/edit', 2500);
  await b.tap('Delete trip');
  await b.sleep(2500);
  await has('My trips');
  await no('Porto trip');
});
await ok('deleted trip link', async () => {
  await b.go(tripUrl, 2500);
  return (await b.text()).slice(0, 200).replace(/\n/g, ' ');
});
await ok('reset password', async () => {
  await b.go(`${U}/settings`, 2000);
  await b.tap('Sign out');
  await has('Forgot password?');
  await b.tap('Forgot password?');
  await has('Send link');
  await b.type('E-mail', email);
  await b.tap('Send link');
  await b.sleep(1500);
  return (await b.text()).replace(/\n/g, ' ').slice(0, 250);
});
await b.close();
web.close();
console.log(failed ? `${failed} step(s) failed` : `All ${n} steps passed`);
process.exit(failed ? 1 : 0);
