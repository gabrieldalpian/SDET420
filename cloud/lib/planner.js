'use strict';
/**
 * Itinerary planner. Pure module: plain data in, plain data out.
 * Steps: score → pick → group by distance → match groups to weather → order → schedule.
 */
const { km, hasPoint, centroid, pathKm, travelMinutes } = require('./geo');
const { toMinutes, toTime } = require('./dates');
const { CATEGORIES } = require('./constants');

const LUNCH = { from: 12 * 60, latest: 14 * 60, minutes: 60 };
const MAX_SWAP_KM = 8;
const normal = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
const roundUp5 = (m) => Math.ceil(m / 5) * 5;
const minutesFor = (a) => a.duration || (CATEGORIES[a.category] || CATEGORIES.other).minutes;

function scoreAttraction(a, interests, center) {
  const matches = (a.interests || []).filter((i) => interests.includes(i)).length;
  const interest = matches ? 10 + Math.min(matches - 1, 1) * 4 : 0;
  const fame = 6 * Math.log10(1 + (a.popularity || 0));
  const distance = center && hasPoint(a) ? 0.4 * km(center, a) : 0;
  return interest + fame - distance;
}

/** Same sight listed twice (same id, Wikidata item, or name) counts once. Keeps the first. */
function dedupe(list) {
  const seen = new Set();
  return list.filter((a) => {
    const keys = [a.id && `i:${a.id}`, a.wikidataId && `w:${a.wikidataId}`, normal(a.name) && `n:${normal(a.name)}`].filter(Boolean);
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
}

/** Best sights, with a growing penalty for repeating a category and enough indoor ones for wet days. */
function pick(scored, count, indoorNeeded) {
  const chosen = [];
  const used = {};
  const pool = scored.slice();
  const takeBest = (filter) => {
    let best = -1;
    let bestValue = -Infinity;
    pool.forEach((a, i) => {
      if (!filter(a)) return;
      const value = a.score - 2.5 * (used[a.category] || 0);
      if (value > bestValue) { best = i; bestValue = value; }
    });
    if (best < 0) return false;
    const [a] = pool.splice(best, 1);
    used[a.category] = (used[a.category] || 0) + 1;
    chosen.push(a);
    return true;
  };
  for (let i = 0; i < Math.min(indoorNeeded, count); i++) if (!takeBest((a) => a.indoor)) break;
  while (chosen.length < count && takeBest(() => true));
  return chosen;
}

/** k groups with a size cap, seeded far apart, then refined like k-means. */
function cluster(points, k, cap) {
  if (!points.length) return Array.from({ length: k }, () => []);
  const seeds = [points[0]];
  while (seeds.length < Math.min(k, points.length)) {
    seeds.push(points.reduce((best, p) => {
      const d = Math.min(...seeds.map((s) => km(s, p)));
      return d > best.d ? { p, d } : best;
    }, { p: points[0], d: -1 }).p);
  }
  let centers = seeds.map((s) => ({ latitude: s.latitude, longitude: s.longitude }));
  let best = null;
  for (let round = 0; round < 6; round++) {
    const groups = Array.from({ length: k }, () => []);
    const pairs = [];
    points.forEach((p, i) => centers.forEach((c, g) => pairs.push([km(p, c), i, g])));
    pairs.sort((a, b) => a[0] - b[0]);
    const placed = new Set();
    let cost = 0;
    for (const [d, i, g] of pairs) {
      if (placed.has(i) || groups[g].length >= cap) continue;
      groups[g].push(points[i]);
      placed.add(i);
      cost += d;
    }
    if (!best || cost < best.cost - 1e-6) best = { groups, cost };
    else break;
    centers = groups.slice(0, centers.length).map((g, i) => (g.length ? centroid(g) : centers[i]));
  }
  return best.groups;
}

/** Nearest neighbour from the westernmost stop, then 2-opt. Evening venues go last. */
function orderStops(stops) {
  const evening = stops.filter((s) => s.category === 'theatre');
  const rest = stops.filter((s) => s.category !== 'theatre' && hasPoint(s));
  const noPoint = stops.filter((s) => s.category !== 'theatre' && !hasPoint(s));
  if (rest.length > 1) {
    let route = [rest.reduce((w, s) => (s.longitude < w.longitude ? s : w))];
    const left = rest.filter((s) => s !== route[0]);
    while (left.length) {
      const last = route[route.length - 1];
      left.sort((a, b) => km(last, a) - km(last, b));
      route.push(left.shift());
    }
    for (let improved = true; improved;) {
      improved = false;
      for (let i = 0; i < route.length - 1; i++) {
        for (let j = i + 1; j < route.length; j++) {
          const next = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)];
          if (pathKm(next) < pathKm(route) - 1e-6) { route = next; improved = true; }
        }
      }
    }
    return [...route, ...noPoint, ...evening];
  }
  return [...rest, ...noPoint, ...evening];
}

/**
 * Give each stop a start time, in order, around fixed blocks and lunch.
 * Stops that would end after dayEnd are returned in `dropped` (or kept when keepAll).
 */
function schedule(stops, { dayStart = '09:30', dayEnd = '19:00', fixed = [], keepAll = false } = {}) {
  const blocks = fixed.map((f) => ({ from: toMinutes(f.startTime), to: toMinutes(f.startTime) + f.duration, point: f }))
    .sort((a, b) => a.from - b.from);
  const end = keepAll ? 24 * 60 - 5 : toMinutes(dayEnd);
  let clock = toMinutes(dayStart);
  let previous = null;
  let lunchTaken = false;
  const placed = [];
  const dropped = [];
  for (const stop of stops) {
    const length = minutesFor(stop);
    const from = previous;
    const travel = from && hasPoint(from) && hasPoint(stop) ? travelMinutes(km(from, stop)) : 0;
    let start = roundUp5(clock + travel);
    let lunchNow = lunchTaken;
    // Eat before a stop that would start after 12:00, unless the stop is itself a meal.
    if (!lunchNow && start >= LUNCH.from - 5 && start <= LUNCH.latest) {
      if (stop.category === 'food' || stop.category === 'market') lunchNow = true;
      else if (placed.length) { start += LUNCH.minutes; lunchNow = true; }
    } else if (!lunchNow && start < LUNCH.from && start + length > LUNCH.latest) {
      lunchNow = true; // a long visit covers lunch on site
    }
    for (const b of blocks) {
      const gap = hasPoint(b.point) && hasPoint(stop) ? travelMinutes(km(b.point, stop)) : 0;
      if (start < b.to + gap && start + length + gap > b.from) start = roundUp5(b.to + gap);
    }
    if (start + length > end) { dropped.push(stop); continue; }
    placed.push({ ...stop, startTime: toTime(start), duration: length, travelMinutes: travel });
    clock = start + length;
    lunchTaken = lunchNow;
    previous = stop;
  }
  return { placed, dropped };
}

/**
 * @param dates          ['2027-01-12', ...]
 * @param attractions    [{ id, name, category, interests, indoor, popularity, latitude, longitude, wikidataId }]
 * @param forecast       { [date]: { wet } }, missing date = unknown, no assumption made
 * @param fixed          { [date]: [{ startTime, duration, latitude, longitude, attractionId, title }] } kept activities
 */
function planTrip({ dates, attractions, interests = [], dailyLimit = 4, forecast = {}, fixed = {}, center = null, dayStart, dayEnd }) {
  const kept = Object.values(fixed).flat();
  const keptIds = new Set(kept.map((f) => f.attractionId).filter(Boolean));
  const keptNames = new Set(kept.map((f) => normal(f.title)));
  const room = Object.fromEntries(dates.map((d) => [d, Math.max(0, dailyLimit - (fixed[d] || []).length)]));
  const openDates = dates.filter((d) => room[d] > 0);

  const scored = dedupe(attractions.filter((a) => hasPoint(a) && !keptIds.has(a.id) && !keptNames.has(normal(a.name))))
    .map((a) => ({ ...a, score: scoreAttraction(a, interests, center) }))
    .sort((a, b) => b.score - a.score);

  const wetDates = openDates.filter((d) => forecast[d] && forecast[d].wet);
  const need = openDates.reduce((s, d) => s + room[d], 0);
  const indoorNeeded = wetDates.reduce((s, d) => s + room[d], 0);
  const chosen = pick(scored, need, indoorNeeded);

  // Even groups: with fewer sights than slots, spread them instead of leaving empty days.
  const cap = openDates.length ? Math.min(dailyLimit, Math.ceil(chosen.length / openDates.length)) : 0;
  const groups = cluster(chosen, openDates.length, cap);

  // Wet days take the most indoor groups. Other days take the best groups first.
  const share = (g) => (g.length ? g.filter((a) => a.indoor).length / g.length : 0);
  const value = (g) => g.reduce((s, a) => s + a.score, 0);
  const byDate = {};
  const rest = groups.slice();
  for (const d of wetDates) {
    rest.sort((a, b) => share(b) - share(a) || value(b) - value(a));
    byDate[d] = rest.shift() || [];
  }
  rest.sort((a, b) => value(b) - value(a));
  for (const d of openDates) if (!byDate[d]) byDate[d] = rest.shift() || [];

  // Swap leftover outdoor stops on wet days with indoor stops from days not known to be wet.
  for (const wet of wetDates) {
    byDate[wet].forEach((out, i) => {
      if (out.indoor) return;
      const wetCenter = centroid(byDate[wet]);
      let best = null;
      for (const dry of openDates.filter((d) => !wetDates.includes(d))) {
        byDate[dry].forEach((inn, j) => {
          if (!inn.indoor) return;
          const extra = km(inn, wetCenter) + km(out, centroid(byDate[dry]));
          if (extra <= MAX_SWAP_KM * 2 && (!best || extra < best.extra)) best = { dry, j, extra };
        });
      }
      if (best) [byDate[wet][i], byDate[best.dry][best.j]] = [byDate[best.dry][best.j], out];
    });
  }

  const days = dates.map((date) => {
    const stops = (byDate[date] || []).slice().sort((a, b) => b.score - a.score).slice(0, room[date]);
    const { placed } = schedule(orderStops(stops), { dayStart, dayEnd, fixed: fixed[date] || [] });
    return { date, wet: forecast[date] ? !!forecast[date].wet : null, activities: placed };
  });
  return { days, planned: days.reduce((s, d) => s + d.activities.length, 0) };
}

/** First pair of activities that overlap, or null. */
function findOverlap(activities) {
  const sorted = activities.slice().sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
  for (let i = 1; i < sorted.length; i++) {
    if (toMinutes(sorted[i - 1].startTime) + sorted[i - 1].duration > toMinutes(sorted[i].startTime)) {
      return [sorted[i - 1], sorted[i]];
    }
  }
  return null;
}

module.exports = { planTrip, scoreAttraction, dedupe, cluster, orderStops, schedule, findOverlap, minutesFor };
