'use strict';
/** Money as integers in minor units (cents, yen). Pure module. */
const ZERO_DECIMALS = ['BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'];
const THREE_DECIMALS = ['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND'];
const MAX_MINOR = 1e12;

function decimals(currency) {
  if (ZERO_DECIMALS.includes(currency)) return 0;
  if (THREE_DECIMALS.includes(currency)) return 3;
  return 2;
}
const isCurrency = (v) => typeof v === 'string' && /^[A-Z]{3}$/.test(v);
const isMinor = (v) => Number.isInteger(v) && v >= 0 && v <= MAX_MINOR;

/** 'rate' is how many units of `to` one unit of `from` buys. */
function convertMinor(amount, from, to, rate) {
  if (from === to) return amount;
  return Math.round(amount * rate * 10 ** (decimals(to) - decimals(from)));
}
function format(amount, currency) {
  const d = decimals(currency);
  const [whole, cents] = (Math.abs(amount) / 10 ** d).toFixed(d).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${amount < 0 ? '-' : ''}${grouped}${cents ? `.${cents}` : ''} ${currency}`;
}
/** Has spending reached this share of the budget? Integer maths, no rounding surprises. */
function reached(spent, budget, percent) {
  return budget > 0 && spent * 100 >= budget * percent;
}
module.exports = { decimals, isCurrency, isMinor, convertMinor, format, reached };
