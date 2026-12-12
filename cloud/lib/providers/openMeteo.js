'use strict';
/** Open-Meteo: forecast and city search. https://open-meteo.com/en/docs */
const { fetchJson, cached } = require('../http');
const { getConfig } = require('../config');
const { describe, isWet, findAdverse } = require('../weatherRules');

const HORIZON_DAYS = 16;
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,sunrise,sunset';

/** 16-day forecast: { timezone, current, days: [{ date, code, label, icon, minC, maxC, ... }] } */
async function getForecast({ latitude, longitude }) {
  const config = await getConfig();
  const lat = latitude.toFixed(2);
  const lon = longitude.toFixed(2);
  const result = await cached('open-meteo', `forecast:${lat},${lon}`, config.weatherCacheMinutes * 60, () =>
    fetchJson('open-meteo', `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
      + `&daily=${DAILY}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m`
      + `&timezone=auto&forecast_days=${HORIZON_DAYS}`, {
      validate: (j) => { if (!j.daily || !Array.isArray(j.daily.time) || !j.daily.time.length) throw new Error('No forecast in answer'); },
    }));
  const d = result.data.daily;
  const rules = { rainChance: config.rainChance };
  const days = d.time.map((date, i) => {
    const day = {
      date, code: d.weather_code[i], maxC: d.temperature_2m_max[i], minC: d.temperature_2m_min[i],
      rainMm: d.precipitation_sum[i] || 0, rainChance: d.precipitation_probability_max[i] || 0,
      windKmh: d.wind_speed_10m_max[i] || 0, uv: d.uv_index_max ? d.uv_index_max[i] : null,
      sunrise: d.sunrise[i].slice(11), sunset: d.sunset[i].slice(11),
    };
    return { ...day, ...describe(day.code), wet: isWet(day, rules), adverse: findAdverse(day, rules) };
  }).filter((day) => day.maxC !== null && day.code !== null);
  const c = result.data.current;
  return {
    timezone: result.data.timezone, days,
    current: c ? { tempC: c.temperature_2m, feelsC: c.apparent_temperature, windKmh: c.wind_speed_10m, humidity: c.relative_humidity_2m, ...describe(c.weather_code) } : null,
    fetchedAt: result.fetchedAt, stale: result.stale, source: 'Open-Meteo.com',
  };
}

const toCity = (r) => ({
  sourceId: String(r.id), name: r.name, country: r.country || '', countryCode: r.country_code || '',
  region: r.admin1 || '', latitude: r.latitude, longitude: r.longitude, timezone: r.timezone || 'UTC',
  population: r.population || 0, featureCode: r.feature_code || '',
});

async function searchCities(name, countryCode) {
  const term = name.trim().toLowerCase();
  const result = await cached('geocoding', `geo:${countryCode || ''}:${term}`, 30 * 86400, () =>
    fetchJson('geocoding', `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=20&language=en&format=json`
      + (countryCode ? `&countryCode=${countryCode}` : ''), { timeoutMs: 8000 }));
  // Keep places people visit: towns, islands, regions. Drop airports, schools, streams.
  const keep = /^(PPL|ISL|ADM[12]|RGN|PRK)/;
  return { ...result, data: ((result.data && result.data.results) || []).filter((r) => keep.test(r.feature_code || '')).map(toCity) };
}
async function getCityById(sourceId) {
  const result = await cached('geocoding', `geo-id:${sourceId}`, 30 * 86400, () =>
    fetchJson('geocoding', `https://geocoding-api.open-meteo.com/v1/get?id=${encodeURIComponent(sourceId)}&language=en&format=json`, {
      timeoutMs: 8000, validate: (j) => { if (!j || !j.id) throw new Error('City not found'); },
    }));
  return toCity(result.data);
}
module.exports = { getForecast, searchCities, getCityById, HORIZON_DAYS };
