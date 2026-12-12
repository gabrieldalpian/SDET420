'use strict';
const { invalid } = require('./errors');
const { isDay, isTime, diffDays } = require('./dates');
const { isCurrency, isMinor } = require('./money');
const { INTERESTS, PACES } = require('./constants');

const MAX_TRIP_DAYS = 30;

function text(value, label, { max = 120, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) invalid(`${label} is required.`);
    return '';
  }
  if (typeof value !== 'string') invalid(`${label} must be text.`);
  const clean = value.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  if (required && !clean) invalid(`${label} is required.`);
  if (clean.length > max) invalid(`${label} is too long (${max} characters at most).`);
  return clean;
}
function oneOf(value, list, label) {
  if (!list.includes(value)) invalid(`Choose a valid ${label}.`);
  return value;
}
function interests(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((i) => !INTERESTS.includes(i))) invalid('Choose interests from the list.');
  return [...new Set(value)];
}
const pace = (value) => oneOf(value || 'balanced', Object.keys(PACES), 'pace');
function currency(value, label = 'currency') {
  if (!isCurrency(value)) invalid(`Choose a valid ${label}.`);
  return value;
}
function amount(value, label, { allowZero = false } = {}) {
  if (!isMinor(value) || (!allowZero && value === 0)) invalid(`${label} must be more than zero.`);
  return value;
}
function day(value, label) {
  if (!isDay(value)) invalid(`${label} must be a valid date.`);
  return value;
}
function tripDates(start, end) {
  day(start, 'Start date');
  day(end, 'End date');
  if (end < start) invalid('The trip ends before it starts.');
  if (diffDays(start, end) + 1 > MAX_TRIP_DAYS) invalid(`Trips can be ${MAX_TRIP_DAYS} days at most.`);
  if (start < '2000-01-01' || end > '2100-01-01') invalid('Choose dates in this century.');
}
function time(value, label = 'Start time') {
  if (!isTime(value)) invalid(`${label} must look like 09:30.`);
  return value;
}
function email(value) {
  const clean = text(value, 'E-mail', { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) invalid('Enter a valid e-mail address.');
  return clean;
}
module.exports = { text, oneOf, interests, pace, currency, amount, day, tripDates, time, email, MAX_TRIP_DAYS };
