'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { currentUser, signOut } from '../lib/session';

import { CredentialsForm } from './credentials-form';

export function Account({ mode }: { mode: 'home' | 'login' | 'register' }) {
  const router = useRouter();
  const session = useQuery({ queryKey: ['current-user'], queryFn: currentUser });
  const logout = useMutation({ mutationFn: signOut });
  const redirect = Boolean(session.isSuccess && session.data && mode !== 'home');
  useEffect(() => {
    if (redirect) router.replace('/');
  }, [redirect, router]);

  if (session.isPending || redirect) {
    return <p role="status">Checking your session…</p>;
  }

  if (session.isError) {
    return <div>
      <p role="alert">{session.error.message}</p>
      <button className="entry-link" onClick={() => void session.refetch()}>Retry connection</button>
    </div>;
  }

  if (session.data) {
    return <section aria-label="Account">
      <p className="mb-4">Signed in as <strong>{session.data.email}</strong></p>
      <Link href="/portfolios" className="entry-button mr-5">My portfolios</Link>
      <button className="entry-link" disabled={logout.isPending} onClick={() => logout.mutate()}>
        {logout.isPending ? 'Signing out…' : 'Sign out'}
      </button>
      {logout.error && <p role="alert" className="mt-4 text-red-700">{logout.error.message}</p>}
    </section>;
  }

  if (mode !== 'home') return <CredentialsForm mode={mode} />;

  return <nav aria-label="Account options" className="entry-options">
    <Link className="entry-button" href="/login">Sign in to Portify</Link>
    <Link className="entry-link" href="/register">Create an account</Link>
  </nav>;
}
