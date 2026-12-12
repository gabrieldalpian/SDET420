'use strict';
/** Nager.Date: public holidays. https://date.nager.at */
const { fetchJson, cached } = require('../http');

async function getHolidays(countryCode, start, end) {
  if (!/^[A-Z]{2}$/.test(countryCode || '')) return { days: [], supported: false };
  const years = [...new Set([start.slice(0, 4), end.slice(0, 4)])];
  const answers = await Promise.all(years.map((y) => cached('nager', `holidays:${countryCode}:${y}`, 30 * 86400, async () => {
    const list = await fetchJson('nager', `https://date.nager.at/api/v3/PublicHolidays/${y}/${countryCode}`, { emptyOn: [204, 404] });
    return list && list.map((h) => ({ date: h.date, name: h.name, localName: h.localName, national: h.global !== false }));
  })));
  const seen = new Set();
  return {
    supported: answers.every((a) => a.data !== null),
    days: answers.flatMap((a) => a.data || []).filter((h) => h.date >= start && h.date <= end && !seen.has(h.date + h.name) && seen.add(h.date + h.name)),
    fetchedAt: answers[0].fetchedAt, stale: answers.some((a) => a.stale),
  };
}
module.exports = { getHolidays };
