import { mdiAlert, mdiAlertCircle, mdiCheckCircle, mdiChevronLeft, mdiChevronRight, mdiClockOutline, mdiMinusCircle, mdiRefresh } from '@mdi/js';
import { useEffect, useRef, type ReactNode } from 'react';

export const Icon = ({ path, size = 20 }: { path: string; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path fill="currentColor" d={path} /></svg>;

export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title}, TripSmart admin`; }, [title]);
  return <main><header className="page-head"><h1>{title}</h1><div className="actions">{actions}</div></header>{children}</main>;
}
export const Reload = ({ onClick, loading }: { onClick: () => void; loading: boolean }) => <button className="btn" onClick={onClick} disabled={loading}><Icon path={mdiRefresh} />{loading ? 'Loading' : 'Refresh'}</button>;
export const Problem = ({ text, retry }: { text: string | null; retry?: () => void }) => (text ? <div className="note red" role="alert"><Icon path={mdiAlertCircle} /><span>{text}</span>{retry ? <button className="link" onClick={retry}>Try again</button> : null}</div> : null);
export const Done = ({ children }: { children: ReactNode }) => (children ? <div className="note green" role="status"><Icon path={mdiCheckCircle} /><span>{children}</span></div> : null);

const TONES: Record<string, [string, string, string]> = {
  ok: ['good', mdiCheckCircle, 'OK'], succeeded: ['good', mdiCheckCircle, 'Finished'], sent: ['good', mdiCheckCircle, 'Sent'], delivered: ['good', mdiCheckCircle, 'Delivered'], active: ['good', mdiCheckCircle, 'Active'],
  failed: ['bad', mdiAlertCircle, 'Failed'], disabled: ['bad', mdiMinusCircle, 'Disabled'],
  sending: ['idle', mdiClockOutline, 'Sending'], running: ['idle', mdiClockOutline, 'Running'], no_device: ['idle', mdiMinusCircle, 'No phone registered'],
  opted_out: ['idle', mdiMinusCircle, 'Turned off by user'], push_disabled: ['warn', mdiAlert, 'Push switched off'], upcoming: ['idle', mdiClockOutline, 'Upcoming'], past: ['idle', mdiCheckCircle, 'Past'],
};
export function Status({ value }: { value: string }) {
  const [tone, icon, label] = TONES[value] ?? ['idle', mdiMinusCircle, value.replace(/_/g, ' ')];
  return <span className={`status ${tone}`}><Icon path={icon} size={16} />{label}</span>;
}

export function Table({ head, children, empty, loading }: { head: (string | { label: string; right: true })[]; children: ReactNode[]; empty: string; loading?: boolean }) {
  return (
    <div className="table-wrap" aria-busy={loading}>
      <table>
        <thead><tr>{head.map((h, i) => (typeof h === 'string' ? <th key={i}>{h}</th> : <th key={i} className="num">{h.label}</th>))}</tr></thead>
        <tbody>{children.length ? children : <tr><td colSpan={head.length} className="empty">{loading ? 'Loading' : empty}</td></tr>}</tbody>
      </table>
    </div>
  );
}
export function Pager({ data, page, onPage }: { data: { total: number; pages: number } | null; page: number; onPage: (n: number) => void }) {
  if (!data) return null;
  return (
    <div className="pager">
      <span>{data.total} in total</span>
      {data.pages > 1 ? <><button className="btn small" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon path={mdiChevronLeft} /></button><span>Page {page} of {data.pages}</span><button className="btn small" aria-label="Next page" disabled={page >= data.pages} onClick={() => onPage(page + 1)}><Icon path={mdiChevronRight} /></button></> : null}
    </div>
  );
}
export function Tabs<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div className="tabs" role="group" aria-label={label}>{options.map((o) => <button key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}</div>;
}

/** Asks before anything that cannot be undone or that reaches many people. */
export function Confirm({ title, children, action, busy, onYes, onNo }: { title: string; children: ReactNode; action: string; busy?: boolean; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); if (!busy) onNo(); }}>
      <h2>{title}</h2><div className="dialog-body">{children}</div>
      <div className="actions"><button className="btn" onClick={onNo} disabled={busy} autoFocus>Cancel</button><button className="btn danger" onClick={onYes} disabled={busy}>{busy ? 'Working' : action}</button></div>
    </dialog>
  );
}
