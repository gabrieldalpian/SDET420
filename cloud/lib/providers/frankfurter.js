'use strict';
/** Frankfurter v2: reference exchange rates. https://frankfurter.dev */
const { fetchJson, cached } = require('../http');
const { invalid } = require('../errors');
const { todayIn } = require('../dates');

const BASE = 'https://api.frankfurter.dev/v2';

async function getCurrencies() {
  const result = await cached('frankfurter', 'fx:currencies:v2', 7 * 86400, async () => {
    const list = await fetchJson('frankfurter', `${BASE}/currencies`, { validate: (j) => { if (!Array.isArray(j) || !j.length) throw new Error('Empty currency list'); } });
    // Money only: no crypto, metals or fund units. Drop currencies that stopped being quoted.
    const recent = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
    return list.filter((c) => c.type === 'currency' && c.iso_numeric && c.end_date >= recent)
      .map((c) => ({ code: c.iso_code, name: c.name, symbol: c.symbol }));
  });
  return result;
}

/** 1 `from` = rate `to`, on a past day or today. { rate, date, fetchedAt, stale } */
async function getRate(from, to, day) {
  const today = todayIn('UTC');
  const past = day && day < today ? day : null;
  if (from === to) return { rate: 1, date: past || today, fetchedAt: new Date().toISOString(), stale: false };
  const result = await cached('frankfurter', `fx:${from}:${to}:${past || 'latest'}`, past ? 365 * 86400 : 6 * 3600, async () => {
    const rows = await fetchJson('frankfurter', `${BASE}/rates?base=${from}&quotes=${to}${past ? `&date=${past}` : ''}`, {
      emptyOn: [400, 404, 422],
    });
    const row = Array.isArray(rows) ? rows.find((r) => r.quote === to) : null;
    if (!row || !(row.rate > 0)) invalid(`No exchange rate from ${from} to ${to}${past ? ` on ${past}` : ''}.`);
    return { rate: row.rate, date: row.date };
  });
  return { ...result.data, fetchedAt: result.fetchedAt, stale: result.stale };
}
module.exports = { getCurrencies, getRate };
