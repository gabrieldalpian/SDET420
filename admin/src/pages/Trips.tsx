/** Admin screen 4. Trip management: metadata only. */
import { useState } from 'react';

import { useData, when } from '../api';
import { Page, Pager, Problem, Reload, Status, Table, Tabs } from '../ui';

interface Trip { id: string; city: string; country: string; startDate: string; endDate: string; owner: string; members: number; activities: number; createdAt: string; status: string }
type Filter = 'all' | 'upcoming' | 'active' | 'past';
export function Trips() {
  const [status, setStatus] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useData<{ trips: Trip[]; total: number; pages: number }>('adminListTrips', { page, ...(status === 'all' ? {} : { status }) });
  return (
    <Page title="Trips" actions={<Reload onClick={reload} loading={loading} />}>
      <div className="filters"><Tabs<Filter> label="Status" options={[{ value: 'all', label: 'All' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'active', label: 'Running' }, { value: 'past', label: 'Past' }]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} /></div>
      <Problem text={error} retry={reload} />
      <Table head={['City', 'Dates', 'Status', 'Owner', { label: 'People', right: true }, { label: 'Stops', right: true }, 'Created']} empty="No trips here." loading={loading}>
        {(data?.trips ?? []).map((t) => <tr key={t.id}><td>{t.city}, {t.country}</td><td className="nowrap">{t.startDate} to {t.endDate}</td><td><Status value={t.status} /></td><td className="wide">{t.owner}</td><td className="num">{t.members}</td><td className="num">{t.activities}</td><td className="nowrap">{when(t.createdAt)}</td></tr>)}
      </Table>
      <Pager data={data} page={page} onPage={setPage} />
      <p className="muted">Budgets, expenses, notes and plans are private to the travellers, so the server does not send them here.</p>
    </Page>
  );
}
