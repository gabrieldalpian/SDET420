/** Admin screen 3. User management. */
import { useEffect, useState } from 'react';

import { run, useData, when } from '../api';
import { Confirm, Done, Page, Pager, Problem, Reload, Status, Table, Tabs } from '../ui';

interface User { id: string; email: string; name: string; disabled: boolean; admin: boolean; trips: number; createdAt: string }
type Filter = 'all' | 'active' | 'disabled';
export function Users() {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [text]);
  const { data, error, loading, reload } = useData<{ users: User[]; total: number; pages: number }>('adminListUsers', { page, ...(search ? { search } : {}), ...(status === 'all' ? {} : { status }) });
  const [asking, setAsking] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const change = async (u: User, disabled: boolean) => {
    setBusy(true); setProblem(null); setMessage(null);
    try { await run('adminSetUserStatus', { userId: u.id, disabled, confirm: true }); setMessage(`${u.email} is ${disabled ? 'disabled and signed out everywhere' : 'enabled again'}.`); reload(); } catch (e) { setProblem((e as Error).message); }
    setBusy(false); setAsking(null);
  };
  return (
    <Page title="Users" actions={<Reload onClick={reload} loading={loading} />}>
      <div className="filters">
        <label className="search">Search by e-mail<input type="search" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <Tabs<Filter> label="Status" options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'disabled', label: 'Disabled' }]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      </div>
      <Problem text={error} retry={reload} /><Problem text={problem} /><Done>{message}</Done>
      <Table head={['E-mail', 'Name', 'Status', { label: 'Trips', right: true }, 'Registered', '']} empty="No users match." loading={loading}>
        {(data?.users ?? []).map((u) => (
          <tr key={u.id}>
            <td className="wide">{u.email}{u.admin ? <span className="tag">Admin</span> : null}</td><td>{u.name}</td><td><Status value={u.disabled ? 'disabled' : 'active'} /></td><td className="num">{u.trips}</td><td className="nowrap">{when(u.createdAt)}</td>
            <td className="end">{u.admin ? null : u.disabled ? <button className="btn small" disabled={busy} onClick={() => change(u, false)}>Enable</button> : <button className="btn small danger-text" onClick={() => setAsking(u)}>Disable</button>}</td>
          </tr>
        ))}
      </Table>
      <Pager data={data} page={page} onPage={setPage} />
      {asking ? <Confirm title="Disable this account?" action="Disable account" busy={busy} onYes={() => change(asking, true)} onNo={() => setAsking(null)}><p><strong>{asking.email}</strong> is signed out on every phone and cannot sign in. Their trips stay. You can enable the account again.</p></Confirm> : null}
    </Page>
  );
}
