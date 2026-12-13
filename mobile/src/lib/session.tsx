/** Who is signed in, their preferences, and the sign-in actions. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { AppError, callCloud, clearSavedData, setSessionLostHandler, toAppError } from './cloud';
import Parse, { isConfigured } from './parse';
import { registerForPush, unregisterPush } from './push';
import type { Preferences, Profile, User } from './types';

type Status = 'loading' | 'signedOut' | 'signedIn' | 'error';
interface Session {
  status: Status;
  profile: Profile | null;
  onboarded: boolean;
  finishOnboarding: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { name: string; email: string; password: string; homeCurrency: string }) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => void;
  savePreferences: (changes: Partial<Preferences>) => Promise<void>;
  saveProfile: (changes: Partial<Pick<User, 'displayName' | 'homeCity'>>) => Promise<void>;
}
const SessionContext = createContext<Session | null>(null);
const PROFILE_KEY = 'tripsmart.profile';
const ONBOARDED_KEY = 'tripsmart.onboarded';

function signInError(error: unknown): AppError {
  const code = (error as { code?: number })?.code;
  if (code === Parse.Error.OBJECT_NOT_FOUND) return new AppError('Wrong e-mail or password.', code);
  if (code === Parse.Error.USERNAME_TAKEN || code === Parse.Error.EMAIL_TAKEN) return new AppError('An account with this e-mail already exists.', code);
  return toAppError(error);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  const signingOut = useRef(false);

  const setProfile = useCallback((p: Profile | null) => {
    setProfileState(p);
    if (p) AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p)).catch(() => {});
    else AsyncStorage.removeItem(PROFILE_KEY).catch(() => {});
  }, []);

  const clear = useCallback(async () => {
    await Parse.User.logOut().catch(() => {});
    await clearSavedData().catch(() => {});
    setProfile(null);
    setStatus('signedOut');
  }, [setProfile]);

  const enter = useCallback(async () => {
    const p = await callCloud<Profile>('getProfile');
    setProfile(p);
    setStatus('signedIn');
    registerForPush(false).catch(() => {});
  }, [setProfile]);

  const start = useCallback(async () => {
    setStatus('loading');
    setOnboarded((await AsyncStorage.getItem(ONBOARDED_KEY).catch(() => null)) === 'yes');
    const user = isConfigured ? await Parse.User.currentAsync().catch(() => null) : null;
    if (!user) { setStatus('signedOut'); return; }
    try {
      await enter();
    } catch (e) {
      if ((e as AppError).code === Parse.Error.INVALID_SESSION_TOKEN) return; // handled by onSessionLost
      const saved = await AsyncStorage.getItem(PROFILE_KEY).catch(() => null);
      if (saved) { setProfileState(JSON.parse(saved)); setStatus('signedIn'); } else setStatus('error');
    }
  }, [enter]);

  useEffect(() => {
    setSessionLostHandler(() => { if (!signingOut.current) clear(); });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the stored session once at start
    start();
  }, [start, clear]);

  const value = useMemo<Session>(() => ({
    status, profile, onboarded, retry: start,
    finishOnboarding: () => { setOnboarded(true); AsyncStorage.setItem(ONBOARDED_KEY, 'yes').catch(() => {}); },
    async signIn(email, password) {
      if (!isConfigured) throw new AppError('The app has no server keys yet. Fill in mobile/.env and restart Expo.', -2);
      try { await Parse.User.logIn(email.trim().toLowerCase(), password); } catch (e) { throw signInError(e); }
      await enter();
    },
    async signUp({ name, email, password, homeCurrency }) {
      if (!isConfigured) throw new AppError('The app has no server keys yet. Fill in mobile/.env and restart Expo.', -2);
      const address = email.trim().toLowerCase();
      const user = new Parse.User();
      user.set('username', address);
      user.set('email', address);
      user.set('password', password);
      user.set('displayName', name.trim());
      try { await user.signUp(); } catch (e) { throw signInError(e); }
      await callCloud('savePreferences', { homeCurrency }).catch(() => {}); // can be changed in Settings
      await enter();
    },
    async signOut() {
      signingOut.current = true;
      await unregisterPush().catch(() => {});
      await clear();
      signingOut.current = false;
    },
    async savePreferences(changes) {
      const { preferences } = await callCloud<{ preferences: Preferences }>('savePreferences', changes);
      if (profile) setProfile({ ...profile, preferences });
    },
    async saveProfile(changes) {
      const { user } = await callCloud<{ user: User }>('updateProfile', changes);
      if (profile) setProfile({ ...profile, user });
    },
  }), [status, profile, onboarded, start, enter, clear, setProfile]);

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession needs SessionProvider');
  return session;
}
/** Preferences with safe defaults while loading. */
export function usePrefs(): Preferences {
  return useSession().profile?.preferences ?? {
    interests: [], homeCurrency: 'USD', pace: 'balanced', units: 'metric',
    alerts: { push: true, trip_reminder: true, weather_alert: true, budget_warning: true, trip_invitation: true, itinerary_ready: true, announcement: true },
  };
}
