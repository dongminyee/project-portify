import { z } from 'zod';
import { read } from './response';

export class SessionExpired extends Error {}

const user = z.object({ id: z.string(), email: z.string(), createdAt: z.string() });
type User = z.infer<typeof user>;
const base = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1').replace(/\/$/, '');

function request(path: string, body?: object, method = body ? 'POST' : 'GET') {
  return fetch(base + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json', 'X-Portify-Client': 'web' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
}

function check(response: Response) {
  if (response.status === 429) throw new Error('Too many requests. Please try again in a minute.');
  if (!response.ok) throw new Error('Could not reach your account. Please try again.');
}

async function readUser(response: Response): Promise<User> {
  check(response);
  return read(z.object({ user }), await response.json(), 'account').user;
}

// Serialize cookie changes across same-origin tabs when the browser supports Web Locks.
async function withSessionLock<T>(action: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('portify-session', action) : action();
}

export function privateRequest(path: string, body?: object, method?: string): Promise<Response> {
  return withSessionLock(async () => {
    const response = await request(path, body, method);
    if (response.status !== 401) return response;
    const refresh = await request('/auth/refresh', {});
    if (refresh.status === 401) return refresh;
    check(refresh);
    return request(path, body, method);
  });
}

let pending: Promise<User | null> | undefined;
export function currentUser(): Promise<User | null> {
  pending ??= privateRequest('/users/me').then(response => {
    if (response.status === 401) return null;
    return readUser(response);
  }).finally(() => { pending = undefined; });
  return pending;
}

const accountChange = 'portify-account-change';
let localGeneration = '';

export function accountGeneration() {
  try { return localStorage.getItem(accountChange) ?? localGeneration; }
  catch { return localGeneration; }
}

export function subscribeToAccountChanges(listener: () => void) {
  const stored = (event: StorageEvent) => {
    if (event.key === accountChange) listener();
  };
  window.addEventListener(accountChange, listener);
  window.addEventListener('storage', stored);
  return () => {
    window.removeEventListener(accountChange, listener);
    window.removeEventListener('storage', stored);
  };
}

function announceAccountChange() {
  localGeneration = String(Date.now());
  try { localStorage.setItem(accountChange, localGeneration); }
  catch { /* Private browsing can disable storage. */ }
  window.dispatchEvent(new Event(accountChange));
}

export function signIn(email: string, password: string) {
  return withSessionLock(async () => {
    const response = await request('/auth/login', { email, password });
    if (response.status === 401) throw new Error('Email or password is incorrect.');
    await readUser(response);
    announceAccountChange();
  });
}

export function signOut() {
  return withSessionLock(async () => {
    const response = await request('/auth/logout', {});
    if (response.status !== 401) check(response);
    announceAccountChange();
  });
}

export async function register(email: string, password: string): Promise<User> {
  const response = await request('/auth/register', { email, password });
  if (response.status === 409) throw new Error('An account already exists for this email. Try signing in.');
  if (response.status === 400) throw new Error('Enter a valid email and a password of 12–128 characters.');
  return readUser(response);
}
