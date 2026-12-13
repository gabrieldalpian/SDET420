/** Admin screen 7. Notification history with delivery status. */
import { mdiTrayArrowDown } from '@mdi/js';
import { useState } from 'react';

import { run, useData, when } from '../api';
import { Done, Icon, Page, Pager, Problem, Reload, Status, Table } from '../ui';

interface Row { id: string; type: string; title: string; recipient: string; status: string; error: string; devices: number; read: boolean; at: string; checkedAt: string | null }
const TYPES: Record<string, string> = { trip_reminder: 'Trip reminder', weather_alert: 'Weather alert', budget_warning: 'Budget warning', trip_invitation: 'Invitation', itinerary_ready: 'Itinerary ready', announcement: 'Announcement' };
const STATUS: Record<string, string> = { sent: 'Sent', delivered: 'Delivered', failed: 'Failed', no_device: 'No phone registered', opted_out: 'Turned off by user', push_disabled: 'Push switched off' };
export function History() {
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useData<{ notifications: Row[]; total: number; pages: number }>('adminListNotifications', { page, ...(type ? { type } : {}), ...(status ? { status } : {}) });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const check = async () => {
    setBusy(true); setMessage(null); setProblem(null);
    try { const r = await run<{ checked: number; delivered: number; failed: number; waiting: number }>('adminCheckReceipts'); setMessage(r.checked ? `${r.checked} checked: ${r.delivered} delivered, ${r.failed} failed, ${r.waiting} still waiting.` : 'No message is waiting for a receipt.'); reload(); } catch (e) { setProblem((e as Error).message); }
    setBusy(false);
  };
  return (
    <Page title="Notification history" actions={<><button className="btn" disabled={busy} onClick={check}><Icon path={mdiTrayArrowDown} />{busy ? 'Asking Expo' : 'Check delivery now'}</button><Reload onClick={reload} loading={loading} /></>}>
      <div className="filters">
        <label>Type<select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">All types</option>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Status<select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All</option>{Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <Problem text={error} retry={reload} /><Problem text={problem} /><Done>{message}</Done>
      <Table head={['Type', 'Recipient', 'Status', { label: 'Phones', right: true }, 'Opened', 'Created', 'Receipt']} empty="No notifications match." loading={loading}>
        {(data?.notifications ?? []).map((n) => <tr key={n.id}><td>{TYPES[n.type] ?? n.type}{n.title ? <div className="muted">{n.title}</div> : null}</td><td className="wide">{n.recipient}</td><td><Status value={n.status} />{n.error ? <div className="muted error-text">{n.error}</div> : null}</td><td className="num">{n.devices}</td><td>{n.read ? 'Yes' : 'No'}</td><td className="nowrap">{when(n.at)}</td><td className="nowrap">{when(n.checkedAt)}</td></tr>)}
      </Table>
      <Pager data={data} page={page} onPage={setPage} />
      <p className="muted">Sent means Expo accepted it. Delivered means Apple or Google confirmed it. Texts of personal alerts are not shown.</p>
    </Page>
  );
}
