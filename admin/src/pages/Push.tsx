/** Admin screen 5. Push notifications: one person or everyone. */
import { mdiSend } from '@mdi/js';
import { useRef, useState, type FormEvent } from 'react';

import { run, useData } from '../api';
import { Confirm, Done, Icon, Page, Problem, Status, Tabs } from '../ui';

const SCREENS = [['/alerts', 'Alerts'], ['/home', 'Home'], ['/explore', 'Explore'], ['/trips', 'My trips'], ['/settings', 'Settings']];
interface Result { recipients: number; sent: number; statuses: Record<string, number> }
export function Push() {
  const [target, setTarget] = useState<'one' | 'all'>('one');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [route, setRoute] = useState('/alerts');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  // The same id is sent again when a request is repeated, so nobody gets the message twice.
  const requestId = useRef(crypto.randomUUID());
  const { data } = useData<{ users: { total: number; disabled: number } }>('adminDashboard');
  const people = data ? data.users.total - data.users.disabled : null;
  const edited = () => { setResult(null); setError(null); requestId.current = crypto.randomUUID(); };
  const send = async () => {
    setBusy(true); setError(null); setResult(null);
    try {
      setResult(await run<Result>('sendPushNotification', { target: target === 'all' ? 'all' : email.trim(), title, message, route, confirm: target === 'all', requestId: requestId.current }));
      setTitle(''); setMessage(''); requestId.current = crypto.randomUUID();
    } catch (e) { setError((e as Error).message); }
    setBusy(false); setAsking(false);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); if (target === 'all') setAsking(true); else send(); };
  return (
    <Page title="Push notifications">
      <div className="split">
        <form className="form" onSubmit={submit}>
          <div className="field"><span>Send to</span><Tabs<'one' | 'all'> label="Send to" options={[{ value: 'one', label: 'One person' }, { value: 'all', label: 'Everyone' }]} value={target} onChange={(v) => { setTarget(v); edited(); }} /></div>
          {target === 'one' ? <label>E-mail of the account<input type="email" required value={email} onChange={(e) => { setEmail(e.target.value); edited(); }} /></label> : null}
          <label>Title<input required maxLength={80} value={title} onChange={(e) => { setTitle(e.target.value); edited(); }} /></label>
          <label>Message<textarea required maxLength={240} rows={3} value={message} onChange={(e) => { setMessage(e.target.value); edited(); }} /><small className="muted">{message.length} of 240</small></label>
          <label>Opens the screen<select value={route} onChange={(e) => { setRoute(e.target.value); edited(); }}>{SCREENS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <Problem text={error} />
          {result ? <><Done>{`Saved for ${result.recipients} ${result.recipients === 1 ? 'person' : 'people'}, Expo accepted ${result.sent}. `}<a href="#/history">See delivery</a></Done><div className="chips">{Object.entries(result.statuses).map(([k, n]) => <span key={k}><Status value={k} /> {n}</span>)}</div></> : null}
          <button className="btn primary" disabled={busy}><Icon path={mdiSend} />{busy ? 'Sending' : target === 'all' ? 'Send to everyone' : 'Send'}</button>
        </form>
        <aside><h2>Preview</h2><div className="phone"><div className="bubble"><img src="./favicon.png" alt="" width="34" height="34" /><div><strong>{title || 'Title'}</strong><p>{message || 'Message'}</p></div></div></div><p className="muted">People who turned announcements off still find it under Alerts, without a push.</p></aside>
      </div>
      {asking ? <Confirm title="Send to everyone?" action="Send to everyone" busy={busy} onYes={send} onNo={() => setAsking(false)}><p>{people === null ? 'All active accounts' : `${people} active ${people === 1 ? 'account' : 'accounts'}`} will get this message. It cannot be taken back.</p><blockquote><strong>{title}</strong><br />{message}</blockquote></Confirm> : null}
    </Page>
  );
}
