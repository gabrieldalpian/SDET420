'use strict';
/** Turns a daily forecast into plain words and alerts. Pure module. Metric units in, always. */
const STORM = [95, 96, 99];
const SNOW = [71, 73, 75, 77, 85, 86];
const LABELS = [
  [[0], 'Clear', 'sun'], [[1, 2], 'Partly cloudy', 'partly'], [[3], 'Cloudy', 'cloud'],
  [[45, 48], 'Fog', 'fog'], [[51, 53, 55, 56, 57], 'Drizzle', 'drizzle'],
  [[61, 80], 'Light rain', 'rain'], [[63, 81], 'Rain', 'rain'], [[65, 66, 67, 82], 'Heavy rain', 'rain'],
  [SNOW, 'Snow', 'snow'], [STORM, 'Thunderstorm', 'storm'],
];
const DEFAULTS = { rainChance: 60 };

function describe(code) {
  const hit = LABELS.find(([codes]) => codes.includes(code));
  return hit ? { label: hit[1], icon: hit[2] } : { label: 'Cloudy', icon: 'cloud' };
}

/** Rain, storm or snow strong enough to prefer indoor plans. */
function isWet(day, { rainChance } = DEFAULTS) {
  if (STORM.includes(day.code) || SNOW.includes(day.code)) return true;
  const mm = day.rainMm || 0;
  return mm >= 5 || (mm >= 1 && (day.rainChance || 0) >= rainChance);
}

/** Adverse conditions, worst first: [{ kind, text }] */
function findAdverse(day, opts = DEFAULTS) {
  const out = [];
  if (STORM.includes(day.code)) out.push({ kind: 'storm', text: 'Thunderstorms expected' });
  if (SNOW.includes(day.code)) out.push({ kind: 'snow', text: 'Snow expected' });
  if (!out.length && isWet(day, opts)) {
    out.push({ kind: 'rain', text: `Rain expected${day.rainChance ? ` (${Math.round(day.rainChance)}% chance)` : ''}` });
  }
  if (day.maxC >= 35) out.push({ kind: 'heat', text: `Very hot, up to ${Math.round(day.maxC)}°C` });
  if (day.minC <= -5) out.push({ kind: 'cold', text: `Very cold, down to ${Math.round(day.minC)}°C` });
  if (day.windKmh >= 50) out.push({ kind: 'wind', text: `Strong wind, up to ${Math.round(day.windKmh)} km/h` });
  return out;
}

const ADVICE = {
  storm: 'Plan to be indoors.', snow: 'Allow extra travel time.', rain: 'Pack an umbrella and check your indoor options.',
  heat: 'Carry water and rest at midday.', cold: 'Dress in layers.', wind: 'Viewpoints may close.',
};
module.exports = { describe, isWet, findAdverse, ADVICE };
