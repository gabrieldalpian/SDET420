/** Calls to Cloud Functions, with readable errors and a saved copy for offline use. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import Parse, { isConfigured } from './parse';

export class AppError extends Error {
  constructor(message: string, readonly code: number) { super(message); }
  /** No connection to our server, as opposed to a mistake or a failed travel API. */
  get offline() { return this.code === Parse.Error.CONNECTION_FAILED; }
}
export const CONFIRM_NEEDED = 1002;
const TIMEOUT_MS = 70000;

let onSessionLost: () => void = () => {};
export const setSessionLostHandler = (fn: () => void) => { onSessionLost = fn; };

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const { code: given, message = '' } = (error ?? {}) as { code?: number; message?: string };
  // Answers from Parse always have a code. Without a network, fetch throws a bare TypeError
  // ("Network request failed" on phones, "Failed to fetch" or "Load failed" in browsers).
  const unreachable = typeof given !== 'number' && (error instanceof TypeError || /network|fetch|load failed|timed out|abort/i.test(message));
  const code = unreachable ? Parse.Error.CONNECTION_FAILED : given ?? -1;
  switch (code) {
    case Parse.Error.CONNECTION_FAILED:
      return new AppError('No connection. Check your internet and try again.', code);
    case Parse.Error.INVALID_SESSION_TOKEN:
      return new AppError('Your session has ended. Please sign in again.', code);
    case Parse.Error.INTERNAL_SERVER_ERROR:
      return new AppError('Our server had a problem. Please try again.', code);
    default:
      return new AppError(message || 'Something went wrong. Please try again.', code);
  }
}

export async function callCloud<T>(name: string, params: object = {}): Promise<T> {
  if (!isConfigured) throw new AppError('The app has no server keys yet. Fill in mobile/.env and restart Expo.', -2);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return (await Promise.race([
      Parse.Cloud.run(name, params as Record<string, unknown>),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new AppError('This is taking too long. Please try again.', Parse.Error.CONNECTION_FAILED)), TIMEOUT_MS);
      }),
    ])) as T;
  } catch (error) {
    const appError = toAppError(error);
    if (appError.code === Parse.Error.INVALID_SESSION_TOKEN) onSessionLost();
    throw appError;
  } finally {
    clearTimeout(timer);
  }
}

// ---- Saved answers -------------------------------------------------------------------------

const PREFIX = 'tripsmart.saved.';
interface Saved { data: unknown; at: number }
const memory = new Map<string, Saved>();

export async function clearSavedData() {
  memory.clear();
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  if (keys.length) await AsyncStorage.multiRemove(keys);
}
function save(key: string, data: unknown) {
  const entry = { data, at: Date.now() };
  memory.set(key, entry);
  AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry)).catch(() => {});
}
async function readSaved(key: string): Promise<Saved | null> {
  if (memory.has(key)) return memory.get(key)!;
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch { return null; }
}

export interface CloudState<T> {
  data: T | null;
  error: AppError | null;
  /** First load, nothing to show yet. */
  loading: boolean;
  refreshing: boolean;
  /** Set when `data` is a saved copy because the server could not be reached. */
  savedAt: number | null;
  refresh: () => Promise<void>;
  setData: (data: T) => void;
}

interface LoadState<T> { key: string | null; data: T | null; error: AppError | null; busy: boolean; pulled: boolean; savedAt: number | null }
function fresh<T>(key: string | null): LoadState<T> {
  return { key, data: (key && (memory.get(key)?.data as T)) || null, error: null, busy: !!key, pulled: false, savedAt: null };
}

/**
 * Load data for a screen. Shows the saved copy at once, refreshes whenever the screen gets focus,
 * and keeps the saved copy on screen when the phone is offline. Pass null to wait.
 */
export function useCloud<T>(name: string, params: object | null = {}): CloudState<T> {
  const key = params ? `${name}:${JSON.stringify(params)}` : null;
  const [state, setState] = useState<LoadState<T>>(() => fresh(key));
  const current = useRef(key);
  const run = useRef(0);

  const load = useCallback(async (pulled: boolean) => {
    if (!key) return;
    current.current = key;
    const id = ++run.current;
    const mine = () => current.current === key && run.current === id;
    setState((s) => (s.key === key ? { ...s, busy: true, pulled } : fresh(key)));
    const saved = await readSaved(key);
    if (saved && mine()) setState((s) => (s.key === key && s.data === null ? { ...s, data: saved.data as T } : s));
    try {
      const data = await callCloud<T>(name, JSON.parse(key.slice(name.length + 1)));
      save(key, data);
      if (mine()) setState({ key, data, error: null, busy: false, pulled: false, savedAt: null });
    } catch (e) {
      const error = toAppError(e);
      // Offline: keep showing the copy. Any other error (trip removed, access lost) must not be hidden by it.
      if (!error.offline) { memory.delete(key); AsyncStorage.removeItem(PREFIX + key).catch(() => {}); }
      const copy = error.offline ? saved : null;
      if (mine()) setState({ key, data: (copy?.data as T) ?? null, error: copy ? null : error, busy: false, pulled: false, savedAt: copy?.at ?? null });
    }
  }, [key, name]);

  useFocusEffect(useCallback(() => { load(false); }, [load]));
  useEffect(() => () => { run.current++; }, []);

  const shown = state.key === key ? state : fresh<T>(key);
  return {
    data: shown.data, error: shown.error, loading: shown.busy && shown.data === null, refreshing: shown.busy && shown.pulled,
    savedAt: shown.savedAt, refresh: useCallback(() => load(true), [load]),
    setData: useCallback((data: T) => {
      if (!key) return;
      run.current++;
      save(key, data);
      setState({ key, data, error: null, busy: false, pulled: false, savedAt: null });
    }, [key]),
  };
}

/** Runs one action at a time and keeps its error for the screen. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const lock = useRef(false);
  const run = useCallback(async <R,>(label: string, fn: () => Promise<R>): Promise<R | undefined> => {
    if (lock.current) return undefined;
    lock.current = true;
    setBusy(label);
    setError(null);
    try { return await fn(); } catch (e) { setError(toAppError(e)); return undefined; } finally { lock.current = false; setBusy(null); }
  }, []);
  return { busy, error, run, setError };
}
