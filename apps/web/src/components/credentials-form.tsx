'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { register, signIn } from '../lib/session';

export function CredentialsForm({ mode }: { mode: 'login' | 'register' }) {
  const registering = mode === 'register';
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [createdEmail, setCreatedEmail] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const form = new FormData(event.currentTarget);
    const email = String(form.get('email'));
    const password = String(form.get('password'));

    setSaving(true);
    setError('');
    try {
      if (registering) {
        const user = await register(email, password);
        setCreatedEmail(user.email);
      } else {
        await signIn(email, password);
        router.replace('/');
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not complete your request.');
    } finally {
      setSaving(false);
    }
  }

  if (createdEmail) return <>
    <p role="status" className="mb-4 break-words">Account created for <strong>{createdEmail}</strong>.</p>
    <Link href="/login" className="entry-link">Continue to sign in</Link>
  </>;

  return <>
    <form onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <label className="block">Email<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
      <label className="block">Password<input name="password" type="password"
        autoComplete={registering ? 'new-password' : 'current-password'} required
        minLength={registering ? 12 : 1} maxLength={128} aria-describedby={registering ? 'password-help' : undefined} /></label>
      {registering && <p id="password-help" className="text-sm text-slate-600">Use 12–128 characters.</p>}
      <button className="entry-button" disabled={saving}>
        {registering ? 'Create account' : 'Sign in'}
      </button>
      {saving && <p role="status">{registering ? 'Creating account…' : 'Signing in…'}</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>
    <p className="mt-4"><Link href={registering ? '/login' : '/register'} className="entry-link">
      {registering ? 'Already have an account? Sign in' : 'Create an account'}
    </Link></p>
  </>;
}
