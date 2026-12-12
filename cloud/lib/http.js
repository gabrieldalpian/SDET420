'use strict';
/**
 * The only way out to external APIs: timeout, retry, validation, logging, caching.
 * See docs/planning/3-api-inventory.md for the rules.
 */
const { MASTER, query, create } = require('./db');
const { getConfig } = require('./config');
const { UPSTREAM_UNAVAILABLE } = require('./errors');

const USER_AGENT = 'TripSmart/1.0 (student travel planner; non-commercial)';
const LABELS = {
  'open-meteo': 'The weather service', geocoding: 'City search', mediawiki: 'Wikipedia',
  frankfurter: 'The exchange rate service', nager: 'The holiday calendar', overpass: 'The places service',
  'expo-push': 'The push service',
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function upstreamError(api, reason) {
  const error = new Parse.Error(UPSTREAM_UNAVAILABLE, `${LABELS[api] || 'A travel service'} is not answering right now. Please try again in a moment.`);
  error.api = api;
  error.reason = reason;
  return error;
}

/** Logging must never break or slow down the request it describes. */
function logCall(entry) {
  create('ApiLog', entry).catch(() => {});
}

/**
 * Fetch JSON from an API.
 * validate(json) may throw to reject an answer that is HTTP 200 but useless.
 * emptyOn: statuses that mean "no data" and return null (Nager.Date uses 204 and 404).
 */
async function fetchJson(api, url, { method = 'GET', headers = {}, body, timeoutMs = 10000, retries = 1, validate, emptyOn = [] } = {}) {
  const config = await getConfig();
  const host = new URL(url).host;
  if (config.simulateFailures.includes(api)) {
    logCall({ api, host, ok: false, status: 0, durationMs: 0, error: 'Simulated failure (admin setting)' });
    throw upstreamError(api, 'simulated');
  }
  let reason = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    const started = Date.now();
    let status = 0;
    let retryAfter = 0;
    let retryable = true;
    try {
      const res = await fetch(url, {
        method, body, headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      status = res.status;
      if (emptyOn.includes(status)) {
        logCall({ api, host, ok: true, status, durationMs: Date.now() - started });
        return null;
      }
      const raw = await res.text();
      if (!res.ok) {
        retryable = status === 429 || status >= 500;
        retryAfter = Number(res.headers.get('retry-after')) || 0;
        throw new Error(`HTTP ${status}`);
      }
      let json;
      try { json = JSON.parse(raw); } catch (_) { throw new Error('Answer was not JSON'); }
      if (validate) validate(json);
      logCall({ api, host, ok: true, status, durationMs: Date.now() - started });
      return json;
    } catch (error) {
      reason = error.name === 'TimeoutError' ? `Timeout after ${timeoutMs} ms` : String(error.message || error).slice(0, 200);
      logCall({ api, host, ok: false, status, durationMs: Date.now() - started, error: reason });
      if (!retryable || attempt === retries || retryAfter > 3) break;
      await wait(retryAfter ? retryAfter * 1000 : 400 * (attempt + 1));
    }
  }
  throw upstreamError(api, reason);
}

const inFlight = new Map();

/**
 * Cache-aside with a stale fallback.
 * load() returns the data, or { data, ttl } to choose the lifetime per answer.
 * Returns { data, fetchedAt, stale }.
 */
async function cached(api, cacheKey, ttlSeconds, load) {
  const row = await query('APICache').equalTo('cacheKey', cacheKey).descending('fetchedAt').first(MASTER);
  if (row && row.get('expiresAt') > new Date()) {
    row.increment('hits');
    row.save(null, MASTER).catch(() => {});
    return { data: JSON.parse(row.get('payload')), fetchedAt: row.get('fetchedAt').toISOString(), stale: false };
  }
  if (!inFlight.has(cacheKey)) {
    inFlight.set(cacheKey, (async () => {
      const result = await load();
      const wrapped = result && result.__ttl;
      const data = wrapped ? result.data : result;
      const now = new Date();
      const attrs = {
        api, cacheKey, payload: JSON.stringify(data), fetchedAt: now,
        expiresAt: new Date(now.getTime() + (wrapped ? result.__ttl : ttlSeconds) * 1000),
      };
      if (row) await row.save(attrs, MASTER);
      else await create('APICache', { ...attrs, hits: 0 });
      return { data, fetchedAt: now.toISOString(), stale: false };
    })().finally(() => inFlight.delete(cacheKey)));
  }
  try {
    return await inFlight.get(cacheKey);
  } catch (error) {
    if (row) return { data: JSON.parse(row.get('payload')), fetchedAt: row.get('fetchedAt').toISOString(), stale: true };
    throw error;
  }
}
const withTtl = (data, seconds) => ({ data, __ttl: seconds });

/** Run async jobs a few at a time. */
async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (next < list.length) { const i = next++; out[i] = await fn(list[i], i); }
  }));
  return out;
}
module.exports = { fetchJson, cached, withTtl, mapLimit, upstreamError };
