/** Small Parse REST client. Uses the JavaScript key and the signed-in session, never the master key. */
import { useCallback, useEffect, useRef, useState } from 'react';

const env = import.meta.env;
const server = String(env.VITE_PARSE_SERVER_URL ?? '').replace(/\/$/, '');
export const isConfigured = !!(env.VITE_PARSE_APP_ID && env.VITE_PARSE_JS_KEY && server);
export const serverHost = (() => { try { return new URL(server).host; } catch { return ''; } })();

const KEY = 'tripsmart.admin.session';
let token = sessionStorage.getItem(KEY); // ends with the browser tab
let onSessionLost = () => {};
export const setSessionLostHandler = (fn: () => void) => { onSessionLost = fn; };
export const hasSession = () => !!token;

export class ApiError extends Error { constructor(message: string, readonly code: number) { super(message); } }

async function request(path: string, body: object): Promise<any> {
  let res: Response;
  try {
    res = await fetch(server + path, {
      method: 'POST', body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'X-Parse-Application-Id': env.VITE_PARSE_APP_ID, 'X-Parse-Javascript-Key': env.VITE_PARSE_JS_KEY, ...(token ? { 'X-Parse-Session-Token': token } : {}) },
    });
  } catch { throw new ApiError('The server cannot be reached. Check the connection and try again.', 100); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = json.code ?? res.status;
    if (code === 209) { forget(); onSessionLost(); throw new ApiError('Your session has ended. Sign in again.', code); }
    throw new ApiError(json.error || json.message || `The server answered with an error (${res.status}).`, code);
  }
  return json;
}
const forget = () => { token = null; sessionStorage.removeItem(KEY); };
export const run = async <T,>(name: string, params: object = {}): Promise<T> => (await request(`/functions/${name}`, params)).result;

export interface Me { id: string; email: string; name: string }
/** Signs in and lets the server decide whether this account is an administrator. */
export async function signIn(email: string, password: string): Promise<Me> {
  let json;
  try { json = await request('/login', { username: email.trim().toLowerCase(), password }); } catch (e) {
    throw (e as ApiError).code === 101 ? new ApiError('Wrong e-mail or password.', 101) : e;
  }
  token = json.sessionToken as string;
  try {
    const me = await run<Me>('adminMe');
    sessionStorage.setItem(KEY, token);
    return me;
  } catch (e) { await signOut(); throw e; }
}
export async function signOut() {
  if (token) await request('/logout', {}).catch(() => {});
  forget();
}

/** Load data for a page. Keeps the old rows on screen while a new page or filter loads. */
export function useData<T>(name: string, params: object = {}) {
  const key = JSON.stringify(params);
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await run<T>(name, JSON.parse(key));
      if (mine === turn.current) setState({ data, error: null, loading: false });
    } catch (e) {
      if (mine === turn.current) setState((s) => ({ data: s.data, error: (e as Error).message, loading: false }));
    }
  }, [name, key]);
  useEffect(() => { load(); return () => { turn.current++; }; }, [load]);
  return { ...state, reload: load };
}

export const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
