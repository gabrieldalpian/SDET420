/** Admin screen 2. Dashboard: counts, jobs and the latest admin actions. */
import { mdiPlay } from '@mdi/js';
import { useState } from 'react';

import { run, useData, when } from '../api';
import { Done, Icon, Page, Problem, Reload, Status, Table } from '../ui';

interface Data {
  users: { total: number; new7d: number; disabled: number }; trips: { total: number; upcoming: number; active: number };
  notifications: { total: number; sent: number; failed: number; devices: number }; api: { calls24h: number; errors24h: number }; jobs: string[];
  runs: { id: string; job: string; trigger: string; status: string; summary: string; at: string }[]; audit: { id: string; action: string; target: string; admin: string; at: string }[];
}
export const JOBS: Record<string, { label: string; text: string }> = {
  sendTripReminders: { label: 'Trip reminders', text: 'Daily. Trips that start in a few days.' },
  checkTripWeather: { label: 'Weather checks', text: 'Every 3 hours. Bad weather tomorrow.' },
  checkPushReceipts: { label: 'Push receipts', text: 'Hourly. Asks Expo what was delivered, cleans old logs.' },
};
export const ACTIONS: Record<string, string> = { disable_user: 'Disabled user', enable_user: 'Enabled user', save_settings: 'Changed settings', run_job: 'Started job', broadcast: 'Sent a message to', push_to_user: 'Sent a message to' };

const Stat = ({ label, value, detail, href }: { label: string; value: number; detail: string; href: string }) => <a className="stat" href={href}><span>{label}</span><strong>{value.toLocaleString('en-US')}</strong><small>{detail}</small></a>;

export function Dashboard() {
  const { data: d, error, loading, reload } = useData<Data>('adminDashboard');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const start = async (job: string) => {
    setBusy(job); setMessage(null); setProblem(null);
    try { const r = await run<{ summary?: string }>('adminRunJob', { job }); setMessage(`${JOBS[job]?.label ?? job}: ${r?.summary ?? 'done'}`); } catch (e) { setProblem((e as Error).message); }
    setBusy(null); reload();
  };
  return (
    <Page title="Dashboard" actions={<Reload onClick={reload} loading={loading} />}>
      <Problem text={error} retry={reload} />
      {d ? (
        <>
          <section className="stats">
            <Stat label="Users" value={d.users.total} detail={`${d.users.new7d} new this week, ${d.users.disabled} disabled`} href="#/users" />
            <Stat label="Trips" value={d.trips.total} detail={`${d.trips.upcoming} upcoming, ${d.trips.active} running now`} href="#/trips" />
            <Stat label="Notifications" value={d.notifications.total} detail={`${d.notifications.sent} accepted by Expo, ${d.notifications.failed} failed, ${d.notifications.devices} phones`} href="#/history" />
            <Stat label="API calls, 24 h" value={d.api.calls24h} detail={`${d.api.errors24h} failed`} href="#/api" />
          </section>
          <h2>Scheduled jobs</h2>
          <Done>{message}</Done><Problem text={problem} />
          <div className="cards">{d.jobs.map((j) => <div className="card" key={j}><div><strong>{JOBS[j]?.label ?? j}</strong><p className="muted">{JOBS[j]?.text}</p></div><button className="btn" disabled={!!busy} onClick={() => start(j)}><Icon path={mdiPlay} />{busy === j ? 'Running' : 'Run now'}</button></div>)}</div>
          <Table head={['Last runs', 'Started by', 'Result', 'Summary', 'When']} empty="No job has run yet.">
            {d.runs.map((r) => <tr key={r.id}><td>{JOBS[r.job]?.label ?? r.job}</td><td>{r.trigger === 'admin' ? 'Admin' : 'Schedule'}</td><td><Status value={r.status} /></td><td className="wide">{r.summary}</td><td className="nowrap">{when(r.at)}</td></tr>)}
          </Table>
          <h2>Admin activity</h2>
          <Table head={['Action', 'Target', 'By', 'When']} empty="Nothing yet.">
            {d.audit.map((a) => <tr key={a.id}><td>{ACTIONS[a.action] ?? a.action}</td><td className="wide">{a.action === 'run_job' ? JOBS[a.target]?.label ?? a.target : a.target}</td><td>{a.admin}</td><td className="nowrap">{when(a.at)}</td></tr>)}
          </Table>
        </>
      ) : null}
    </Page>
  );
}
