/** Admin screen 6. API monitoring. */
import { useState } from 'react';

import { useData, when } from '../api';
import { Page, Problem, Reload, Status, Table, Tabs } from '../ui';

interface Call { id: string; api: string; host: string; status: number | null; durationMs: number; error: string; at: string }
interface Data { apis: { api: string; calls: number; failures: number; avgMs: number | null; cacheHits: number }[]; failures: Call[]; calls: Call[] }
export const APIS: Record<string, [string, string]> = {
  'open-meteo': ['Open-Meteo', 'Forecast'], geocoding: ['Open-Meteo Geocoding', 'City search'], mediawiki: ['Wikipedia and Wikidata', 'Texts, photos, popularity'], frankfurter: ['Frankfurter', 'Exchange rates'],
  nager: ['Nager.Date', 'Public holidays'], overpass: ['Overpass', 'OpenStreetMap sights'], 'expo-push': ['Expo Push', 'Notifications'],
};
export function ApiMonitoring() {
  const [hours, setHours] = useState(24);
  const [list, setList] = useState<'failures' | 'calls'>('failures');
  const { data, error, loading, reload } = useData<Data>('adminApiUsage', { hours });
  const most = Math.max(1, ...(data?.apis ?? []).map((a) => a.calls));
  return (
    <Page title="API monitoring" actions={<Reload onClick={reload} loading={loading} />}>
      <div className="filters"><Tabs label="Period" options={[{ value: 1, label: 'Last hour' }, { value: 24, label: '24 hours' }, { value: 168, label: '7 days' }]} value={hours} onChange={setHours} /></div>
      <Problem text={error} retry={reload} />
      <Table head={['Service', 'Calls', { label: 'Failed', right: true }, { label: 'Average time', right: true }, { label: 'Answers from cache', right: true }]} empty="No data." loading={loading}>
        {(data?.apis ?? []).map((a) => (
          <tr key={a.api}>
            <td><strong>{APIS[a.api]?.[0] ?? a.api}</strong><div className="muted">{APIS[a.api]?.[1]}</div></td>
            <td className="bar-cell"><div className="bar" title={`${a.calls} calls, ${a.failures} failed`}><i style={{ width: `${(a.calls / most) * 100}%` }} /></div><span>{a.calls}</span></td>
            <td className="num">{a.failures ? <span className="status bad">{a.failures}</span> : 0}</td><td className="num">{a.avgMs === null ? (a.calls ? 'None worked' : 'No calls') : `${a.avgMs} ms`}</td><td className="num">{a.cacheHits}</td>
          </tr>
        ))}
      </Table>
      <div className="filters"><Tabs<'failures' | 'calls'> label="List" options={[{ value: 'failures', label: 'Last failures' }, { value: 'calls', label: 'Last successful calls' }]} value={list} onChange={setList} /></div>
      <Table head={['Service', 'Result', { label: 'HTTP', right: true }, { label: 'Time', right: true }, 'Detail', 'When']} empty={list === 'failures' ? 'No failures logged.' : 'No calls logged.'} loading={loading}>
        {(data?.[list] ?? []).map((c) => <tr key={c.id}><td>{APIS[c.api]?.[0] ?? c.api}</td><td><Status value={list === 'failures' ? 'failed' : 'ok'} /></td><td className="num">{c.status || ''}</td><td className="num nowrap">{c.durationMs} ms</td><td className="wide">{c.error || c.host}</td><td className="nowrap">{when(c.at)}</td></tr>)}
      </Table>
    </Page>
  );
}
