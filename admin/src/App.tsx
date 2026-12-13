import { mdiAccountGroup, mdiBagSuitcase, mdiBellRing, mdiCog, mdiHistory, mdiLogout, mdiPulse, mdiViewDashboard } from '@mdi/js';
import { useEffect, useState, type ComponentType } from 'react';

import { hasSession, run, serverHost, setSessionLostHandler, signOut, type Me } from './api';
import { ApiMonitoring } from './pages/ApiMonitoring';
import { Dashboard } from './pages/Dashboard';
import { History } from './pages/History';
import { Login } from './pages/Login';
import { Push } from './pages/Push';
import { Settings } from './pages/Settings';
import { Trips } from './pages/Trips';
import { Users } from './pages/Users';
import { Icon, Problem } from './ui';

const PAGES: { path: string; label: string; icon: string; view: ComponentType }[] = [
  { path: 'dashboard', label: 'Dashboard', icon: mdiViewDashboard, view: Dashboard }, { path: 'users', label: 'Users', icon: mdiAccountGroup, view: Users },
  { path: 'trips', label: 'Trips', icon: mdiBagSuitcase, view: Trips }, { path: 'push', label: 'Push notifications', icon: mdiBellRing, view: Push },
  { path: 'history', label: 'Notification history', icon: mdiHistory, view: History }, { path: 'api', label: 'API monitoring', icon: mdiPulse, view: ApiMonitoring },
  { path: 'settings', label: 'Settings', icon: mdiCog, view: Settings },
];
const current = () => location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard';

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [checking, setChecking] = useState(hasSession());
  const [problem, setProblem] = useState<string | null>(null);
  const [path, setPath] = useState(current);
  useEffect(() => {
    const go = () => { setPath(current()); window.scrollTo(0, 0); };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);
  const check = () => {
    if (!hasSession()) return;
    setChecking(true); setProblem(null);
    run<Me>('adminMe').then(setMe).catch((e: Error) => setProblem(e.message)).finally(() => setChecking(false));
  };
  useEffect(() => { setSessionLostHandler(() => setMe(null)); check(); }, []);
  if (checking) return <div className="center">Checking your session</div>;
  if (!me) return problem ? <div className="center"><Problem text={problem} retry={check} /></div> : <Login onDone={setMe} />;
  const page = PAGES.find((p) => p.path === path) ?? PAGES[0];
  const View = page.view;
  return (
    <div className="shell">
      <nav>
        <div className="sign">TripSmart<small>Admin</small></div>
        {PAGES.map((p) => <a key={p.path} href={`#/${p.path}`} aria-current={p === page ? 'page' : undefined}><Icon path={p.icon} />{p.label}</a>)}
        <div className="nav-end"><span title={me.email}>{me.email}</span><small>{serverHost}</small><button onClick={() => signOut().finally(() => setMe(null))}><Icon path={mdiLogout} />Sign out</button></div>
      </nav>
      <View key={page.path} />
    </div>
  );
}
