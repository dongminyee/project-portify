'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { accountGeneration, subscribeToAccountChanges } from '../lib/session';

function SessionCache({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const account = useSyncExternalStore(subscribeToAccountChanges, accountGeneration, () => '');
  return <SessionCache key={account}>{children}</SessionCache>;
}
