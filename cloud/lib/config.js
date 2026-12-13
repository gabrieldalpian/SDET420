'use strict';
/** Global settings, edited in the admin panel. Stored in AppConfig, read through a 30 s memory cache. */
const { MASTER, query, create } = require('./db');
const { API_NAMES } = require('./constants');
const { invalid } = require('./errors');

const FEATURED = [
  ['Lisbon', 'PT', 'food history photography'], ['Kyoto', 'JP', 'history architecture nature'],
  ['Paris', 'FR', 'art architecture food'], ['Rio de Janeiro', 'BR', 'beach nature nightlife'],
  ['Rome', 'IT', 'history architecture food'], ['New York', 'US', 'art shopping nightlife'],
  ['Barcelona', 'ES', 'architecture beach food'], ['Cape Town', 'ZA', 'nature beach photography'],
  ['Istanbul', 'TR', 'history food shopping'], ['Amsterdam', 'NL', 'art family nightlife'],
  ['Mexico City', 'MX', 'food art history'], ['Reykjavik', 'IS', 'nature photography'],
  ['Singapore', 'SG', 'family food shopping'], ['Vienna', 'AT', 'art architecture history'],
  ['Marrakesh', 'MA', 'shopping food architecture'], ['Sydney', 'AU', 'beach family nature'],
  ['Prague', 'CZ', 'architecture history nightlife'], ['Buenos Aires', 'AR', 'nightlife food art'],
].map(([name, countryCode, tags]) => ({ name, countryCode, tags: tags.split(' ') }));

/** key: [default, validator, label] */
const num = (min, max) => (v) => Number.isFinite(v) && v >= min && v <= max;
const bool = (v) => typeof v === 'boolean';
const SETTINGS = {
  dailyActivityLimit: [6, (v) => Number.isInteger(v) && num(1, 10)(v), 'Daily activity limit (1 to 10)'],
  budgetWarningPercent: [80, (v) => Number.isInteger(v) && num(1, 100)(v), 'Budget warning percent (1 to 100)'],
  reminderDays: [3, (v) => Number.isInteger(v) && num(1, 30)(v), 'Reminder days (1 to 30)'],
  rainChance: [60, num(10, 100), 'Rain chance (10 to 100)'],
  attractionRadiusKm: [7, num(1, 25), 'Attraction radius in km (1 to 25)'],
  weatherCacheMinutes: [60, num(5, 720), 'Weather cache in minutes (5 to 720)'],
  logRetentionDays: [14, num(1, 90), 'Log retention in days (1 to 90)'],
  pushEnabled: [true, bool, 'Push enabled'],
  requireVerifiedEmail: [false, bool, 'Require verified e-mail for invitations'],
  apiContact: ['', (v) => v === '' || (typeof v === 'string' && v.length <= 200 && /^https:\/\/[^\s()]+$/.test(v)), 'API contact URL (https)'],
  overpassUrl: ['', (v) => v === '' || (typeof v === 'string' && v.length <= 200 && /^https:\/\/[\w-]+(\.[\w-]+)+(:\d+)?\/[^\s]*$/.test(v)), 'Overpass server (https address)'],
  simulateFailures: [[], (v) => Array.isArray(v) && v.every((a) => API_NAMES.includes(a)), 'Simulated failures'],
  featured: [FEATURED, (v) => Array.isArray(v) && v.length > 0 && v.length <= 40 && v.every((f) => f
    && typeof f.name === 'string' && f.name.length <= 60 && /^[A-Z]{2}$/.test(f.countryCode) && Array.isArray(f.tags)), 'Featured cities'],
};
const DEFAULTS = Object.fromEntries(Object.entries(SETTINGS).map(([k, [d]]) => [k, d]));

const TTL = 30000;
let memory = null;

async function getConfig() {
  if (memory && memory.until > Date.now()) return memory.values;
  const row = await query('AppConfig').equalTo('key', 'main').first(MASTER);
  const values = { ...DEFAULTS, ...((row && row.get('values')) || {}) };
  memory = { values, until: Date.now() + TTL };
  return values;
}

async function saveConfig(changes) {
  for (const [key, value] of Object.entries(changes)) {
    const rule = SETTINGS[key];
    if (!rule) invalid(`Unknown setting: ${key}`);
    if (!rule[1](value)) invalid(`${rule[2]} has an invalid value.`);
  }
  const row = await query('AppConfig').equalTo('key', 'main').first(MASTER);
  const values = { ...((row && row.get('values')) || {}), ...changes };
  if (row) await row.save({ values }, MASTER);
  else await create('AppConfig', { key: 'main', values });
  memory = null;
  return getConfig();
}
const clearConfigCache = () => { memory = null; };

module.exports = { getConfig, saveConfig, clearConfigCache, DEFAULTS };
