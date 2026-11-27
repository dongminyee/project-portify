'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { currentUser } from '../lib/session';
import { Wordmark } from './wordmark';
import './workspace.css';

function Header() {
  const path = usePathname();
  const user = useQuery({ queryKey: ['current-user'], queryFn: currentUser });
  return <header><nav className="frame bar" aria-label="Main navigation">
    <Wordmark />
    <Link className="tab" aria-current={path.startsWith('/portfolios') ? 'location' : undefined} href="/portfolios">Portfolios</Link>
    <Link className="tab" aria-current={path.startsWith('/assets') ? 'location' : undefined} href="/assets">Assets</Link>
    <Link className="account" href="/" title={user.data?.email}>{user.data?.email ?? 'Account'}</Link>
  </nav></header>;
}

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="portfolio-workspace"><Header /><main className="frame">{children}</main></div>;
}
