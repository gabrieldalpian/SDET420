/** Display helpers. Pure functions, tested in __tests__/format.test.ts */
const ZERO = ['BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'];
const THREE = ['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND'];

/** Same table as cloud/lib/money.js */
export const decimals = (currency: string) => (ZERO.includes(currency) ? 0 : THREE.includes(currency) ? 3 : 2);

/** 123450, 'EUR' → '1,234.50 EUR' */
export function money(minor: number, currency: string, { short = false } = {}): string {
  const d = decimals(currency);
  const value = Math.abs(minor) / 10 ** d;
  const [whole, cents] = value.toFixed(short && value >= 1000 ? 0 : d).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${minor < 0 ? '−' : ''}${grouped}${cents ? `.${cents}` : ''} ${currency}`;
}

/** What a person typed → minor units, or null. Accepts '12', '12.5', '12,50' and '1,234.50'. */
export function parseMoney(text: string, currency: string): number | null {
  let t = text.trim().replace(/\s/g, '');
  if (!t) return null;
  const lastComma = t.lastIndexOf(',');
  const lastDot = t.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    t = lastComma > lastDot ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  } else if (lastComma > -1) {
    const groups = /^\d{1,3}(,\d{3})+$/.test(t);
    t = groups ? t.replace(/,/g, '') : t.replace(',', '.');
  }
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return null;
  const d = decimals(currency);
  const [, fraction = ''] = t.split('.');
  if (fraction.replace(/0+$/, '').length > d) return null;
  const minor = Math.round(Number(t) * 10 ** d);
  return minor <= 1e12 ? minor : null;
}
/** 1250, 'EUR' → '12.50' for an input field */
export const moneyInput = (minor: number, currency: string) => (minor / 10 ** decimals(currency)).toFixed(decimals(currency));

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const utc = (day: string) => new Date(`${day}T00:00:00Z`);

export const addDays = (day: string, n: number) => new Date(utc(day).getTime() + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 86400000);
export const weekday = (day: string) => DAYS[utc(day).getUTCDay()];
/** '2027-01-12' → '12 Jan' */
export const shortDay = (day: string) => `${+day.slice(8)} ${MONTHS[+day.slice(5, 7) - 1]}`;
export const longDay = (day: string) => `${weekday(day)} ${shortDay(day)}`;
export function dayRange(a: string, b: string): string {
  if (a === b) return shortDay(a);
  const year = a.slice(0, 4) !== b.slice(0, 4);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${+a.slice(8)}–${shortDay(b)}`;
  return `${shortDay(a)}${year ? ` ${a.slice(0, 4)}` : ''} – ${shortDay(b)}${year ? ` ${b.slice(0, 4)}` : ''}`;
}
/** Today on this phone, as a calendar day. */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ') || '0 min';
}
export function endTime(start: string, minutes: number): string {
  const total = +start.slice(0, 2) * 60 + +start.slice(3, 5) + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
export function temp(celsius: number, units: 'metric' | 'imperial'): string {
  return `${Math.round(units === 'imperial' ? celsius * 1.8 + 32 : celsius)}°`;
}
export const wind = (kmh: number, units: 'metric' | 'imperial') => (units === 'imperial' ? `${Math.round(kmh / 1.609)} mph` : `${Math.round(kmh)} km/h`);
export const distance = (km: number, units: 'metric' | 'imperial') =>
  (units === 'imperial' ? `${(km / 1.609).toFixed(1)} mi` : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);

/** Data timestamps: 'just now', '12 min ago', '3:40 PM', '9 Dec' */
export function ago(when: string | number, now = Date.now()): string {
  const date = new Date(when);
  const minutes = Math.round((now - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (today(date) === today(new Date(now))) return clock(date);
  if (minutes < 60 * 24 * 2 && today(new Date(now - 86400000)) === today(date)) return `yesterday, ${clock(date)}`;
  return shortDay(today(date));
}
const clock = (d: Date) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
export const people = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function countdown(trip: { status: string; daysUntil: number; today: string; endDate: string }): { value: string; unit: string } {
  if (trip.status === 'active') return { value: 'Now', unit: plural(daysBetween(trip.today, trip.endDate) + 1, 'day') + ' left' };
  if (trip.status === 'past') return { value: 'Done', unit: '' };
  return { value: String(trip.daysUntil), unit: trip.daysUntil === 1 ? 'day' : 'days' };
}
