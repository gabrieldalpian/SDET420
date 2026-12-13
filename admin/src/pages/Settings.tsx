/** Admin screen 8. Application settings. */
import { useState, type FormEvent } from 'react';

import { run, useData } from '../api';
import { Done, Page, Problem } from '../ui';
import { APIS } from './ApiMonitoring';

interface Config {
  dailyActivityLimit: number; budgetWarningPercent: number; reminderDays: number; rainChance: number; attractionRadiusKm: number; weatherCacheMinutes: number; logRetentionDays: number;
  pushEnabled: boolean; requireVerifiedEmail: boolean; apiContact: string; overpassUrl: string; simulateFailures: string[]; featured: { name: string; countryCode: string; tags: string[] }[];
}
type NumberKey = { [K in keyof Config]: Config[K] extends number ? K : never }[keyof Config];
const NUMBERS: { key: NumberKey; label: string; unit: string; min: number; max: number }[] = [
  { key: 'dailyActivityLimit', label: 'Most stops in one planned day', unit: 'stops', min: 1, max: 10 }, { key: 'reminderDays', label: 'Remind before a trip', unit: 'days', min: 1, max: 30 },
  { key: 'rainChance', label: 'Rain alert from a chance of', unit: '%', min: 10, max: 100 }, { key: 'budgetWarningPercent', label: 'Budget warning at', unit: '%', min: 1, max: 100 },
  { key: 'attractionRadiusKm', label: 'Look for sights within', unit: 'km', min: 1, max: 25 }, { key: 'weatherCacheMinutes', label: 'Keep a forecast for', unit: 'min', min: 5, max: 720 },
  { key: 'logRetentionDays', label: 'Keep API logs for', unit: 'days', min: 1, max: 90 },
];
const toText = (c: Config) => c.featured.map((f) => `${f.name}, ${f.countryCode}, ${f.tags.join(' ')}`).join('\n');

function Form({ initial, apis }: { initial: Config; apis: string[] }) {
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [numbers, setNumbers] = useState(() => Object.fromEntries(NUMBERS.map((n) => [n.key, String(initial[n.key])])) as Record<NumberKey, string>);
  const [cities, setCities] = useState(toText(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const set = <K extends keyof Config>(key: K, value: Config[K]) => { setForm((f) => ({ ...f, [key]: value })); setDone(null); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(null); setDone(null);
    const featured = cities.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [name = '', code = '', tags = ''] = l.split(',').map((x) => x.trim()); return { name, countryCode: code.toUpperCase(), tags: tags.split(/\s+/).filter(Boolean) }; });
    const bad = featured.find((f) => !f.name || !/^[A-Z]{2}$/.test(f.countryCode));
    if (bad) { setError(`Write each city as: name, two-letter country code, interests. Check "${bad.name || 'the empty line'}".`); return; }
    const next: Config = { ...form, apiContact: form.apiContact.trim(), overpassUrl: form.overpassUrl.trim(), featured, ...(Object.fromEntries(NUMBERS.map((n) => [n.key, Number(numbers[n.key])])) as Pick<Config, NumberKey>) };
    const changes = Object.fromEntries((Object.keys(next) as (keyof Config)[]).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(saved[k])).map((k) => [k, next[k]]));
    if (!Object.keys(changes).length) { setDone('Nothing to save: no setting was changed.'); return; }
    setBusy(true);
    try { const { settings } = await run<{ settings: Config }>('adminSaveSettings', { settings: changes }); setSaved(settings); setForm(settings); setCities(toText(settings)); setDone('Saved. The app uses the new values within 30 seconds.'); } catch (x) { setError((x as Error).message); }
    setBusy(false);
  };
  return (
    <form className="form settings" onSubmit={submit}>
      <fieldset><legend>Planning and alerts</legend>
        <div className="grid">{NUMBERS.map((n) => <label key={n.key}>{n.label}<span className="with-unit"><input type="number" required min={n.min} max={n.max} value={numbers[n.key]} onChange={(e) => { setNumbers({ ...numbers, [n.key]: e.target.value }); setDone(null); }} />{n.unit}</span></label>)}</div>
        <label className="check"><input type="checkbox" checked={form.pushEnabled} onChange={(e) => set('pushEnabled', e.target.checked)} /><span>Send push notifications<small className="muted">When off, alerts are still listed in the app.</small></span></label>
        <label className="check"><input type="checkbox" checked={form.requireVerifiedEmail} onChange={(e) => set('requireVerifiedEmail', e.target.checked)} /><span>Only verified e-mail addresses can accept invitations<small className="muted">Turn on e-mail verification in Back4App first.</small></span></label>
      </fieldset>
      <fieldset><legend>External services</legend>
        <label>API contact URL<input type="url" placeholder="https://github.com/your-name/tripsmart" value={form.apiContact} onChange={(e) => set('apiContact', e.target.value)} /><small className="muted">Public page about this project. It is sent to Wikipedia with each request and raises the limit from 10 to 200 requests a minute. Leave empty to send nothing.</small></label>
        <label>Overpass server<input type="url" placeholder="https://overpass.example.com/api/interpreter" value={form.overpassUrl} onChange={(e) => set('overpassUrl', e.target.value)} /><small className="muted">Your own or a commercial server for OpenStreetMap sights. It is asked first. Without it the app tries two public servers and then Wikipedia.</small></label>
        <div className="field"><span>Simulate a failure</span><small className="muted">For testing. The app acts as if these services were down.</small><div className="checks">{apis.map((a) => <label className="check" key={a}><input type="checkbox" checked={form.simulateFailures.includes(a)} onChange={(e) => set('simulateFailures', e.target.checked ? [...form.simulateFailures, a] : form.simulateFailures.filter((x) => x !== a))} /><span>{APIS[a]?.[0] ?? a}</span></label>)}</div></div>
      </fieldset>
      <fieldset><legend>Cities on the Explore screen</legend>
        <label>One per line: name, country code, interests<textarea rows={10} value={cities} onChange={(e) => { setCities(e.target.value); setDone(null); }} /></label>
      </fieldset>
      <div className="save"><Problem text={error} /><Done>{done}</Done><button className="btn primary" disabled={busy}>{busy ? 'Saving' : 'Save settings'}</button></div>
    </form>
  );
}
export function Settings() {
  const { data, error, reload } = useData<{ settings: Config; apis: string[] }>('adminGetSettings');
  return <Page title="Settings"><Problem text={error} retry={reload} />{data ? <>{data.settings.simulateFailures.length ? <Problem text={`Failure simulation is on for: ${data.settings.simulateFailures.map((a) => APIS[a]?.[0] ?? a).join(', ')}.`} /> : null}<Form initial={data.settings} apis={data.apis} /></> : null}</Page>;
}
