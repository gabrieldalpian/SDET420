/** Admin screen 1. Login: the server checks the Admin role. */
import { useState, type FormEvent } from 'react';

import { isConfigured, signIn, type Me } from '../api';
import { Problem } from '../ui';

export function Login({ onDone }: { onDone: (me: Me) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(isConfigured ? null : 'No server keys. Copy admin/.env.example to admin/.env, fill it in and restart.');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { onDone(await signIn(email, password)); } catch (x) { setError((x as Error).message); setBusy(false); }
  };
  return (
    <div className="login">
      <form onSubmit={submit}>
        <div className="sign">TripSmart<small>Admin</small></div>
        <label>E-mail<input type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <Problem text={error} />
        <button className="btn primary" disabled={busy || !isConfigured}>{busy ? 'Checking' : 'Sign in'}</button>
        <p className="muted">Only accounts with the Admin role can enter.</p>
      </form>
    </div>
  );
}
