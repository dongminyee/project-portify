import { z } from 'zod';
import { read, pageOf, timestamp, version } from './response';
import type { QueryClient } from '@tanstack/react-query';
import { privateRequest, SessionExpired } from './session';

const trade = z.object({
  id: z.string(), version, assetId: z.string(), side: z.enum(['BUY', 'SELL']), executedAt: timestamp,
  quantity: z.string(), unitPrice: z.string(), fee: z.string(),
  asset: z.object({ symbol: z.string(), name: z.string(), exchangeMic: z.string() }),
});
export type Trade = z.infer<typeof trade>;

export async function listTrades(id: string, assetId: string | null, cursor: string | null): Promise<{ items: Trade[]; nextCursor: string | null }> {
  const params = new URLSearchParams();
  if (assetId !== null) params.set('assetId', assetId);
  if (cursor) params.set('cursor', cursor);
  const response = await privateRequest('/portfolios/' + encodeURIComponent(id) + '/transactions?' + params);
  if (response.status === 401) throw new SessionExpired('Sign in to view trade history.');
  if (response.status === 404 && !cursor) throw new Error('Portfolio unavailable.');
  if (response.status === 400) throw new Error('Invalid portfolio or asset filter.');
  if (!response.ok) throw new Error('Could not load trade history.');
  return read(pageOf(trade), await response.json(), 'trade history');
}

export type TradeFields = Pick<Trade, 'assetId' | 'side' | 'executedAt' | 'quantity' | 'unitPrice' | 'fee'>;
type NewTrade = TradeFields & {
  clientRequestId: string; expectedVersion: number;
};

export class StaleTradeVersion extends Error {}

export async function recordTrade(id: string, input: NewTrade): Promise<void> {
  const response = await privateRequest('/portfolios/' + encodeURIComponent(id) + '/transactions', input);
  if (response.status !== 201) await tradeError(response, false);
}

export async function editTrade(id: string, trade: Trade, fields: TradeFields): Promise<void> {
  const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) => trade[key as keyof TradeFields] !== value));
  if (!Object.keys(changes).length) throw new Error('Change at least one field before saving.');
  const path = '/portfolios/' + encodeURIComponent(id) + '/transactions/' + encodeURIComponent(trade.id);
  const response = await privateRequest(path, { ...changes, expectedVersion: trade.version }, 'PATCH');
  if (response.status !== 200) await tradeError(response, true);
}

async function tradeError(response: Response, editing: boolean): Promise<never> {
  if (response.status === 401) throw new SessionExpired('Sign in again to record a trade.');
  if (response.status === 404) throw new Error(editing ? 'Trade unavailable.' : 'Portfolio unavailable.');
  const data = await response.json().catch(() => null) as { error?: { code?: string; field?: string } } | null;
  switch (data?.error?.code) {
    case 'STALE_VERSION': throw new StaleTradeVersion(editing ? 'This trade changed. Cancel and reopen Edit to review the latest values.' : 'The portfolio changed. Review the updated history before saving again.');
    case 'OVERSELL': throw new Error(editing ? 'This correction would leave too few shares for a recorded sale.' : 'This sale would exceed the shares held at its execution time.');
    case 'IDEMPOTENCY_CONFLICT': throw new Error('A trade was already saved from this form. Check the history before starting another.');
    case 'INVALID_INPUT': throw new Error(data.error.field === 'assetId' ? 'Choose an active listing.' : 'Check the amounts and execution time.');
    default: throw new Error('Could not confirm the trade. Retry this form to check whether it was saved.');
  }
}

export async function refreshTradeQueries(client: QueryClient, id: string) {
  await Promise.all([
    client.invalidateQueries({ queryKey: ['transactions', id] }),
    client.invalidateQueries({ queryKey: ['holdings', id.toLowerCase()] }),
    client.invalidateQueries({ queryKey: ['valuation', id.toLowerCase()] }),
    client.invalidateQueries({ queryKey: ['targets', id.toLowerCase()] }),
    client.invalidateQueries({ queryKey: ['allocation', id.toLowerCase()] }),
    client.invalidateQueries({ queryKey: ['portfolio', id] }),
    client.invalidateQueries({ queryKey: ['portfolios'] }),
  ]);
}

export async function deleteTrade(id: string, trade: Trade): Promise<void> {
  const path = '/portfolios/' + encodeURIComponent(id) + '/transactions/' + encodeURIComponent(trade.id);
  const response = await privateRequest(path, { expectedVersion: trade.version }, 'DELETE');
  if (response.status === 204) return;
  if (response.status === 401) throw new SessionExpired('Sign in to manage trades.');
  if (response.status === 404) throw new Error('This trade is no longer available.');
  if (response.status === 409) {
    const data = await response.json() as { error?: { code?: string } };
    if (data.error?.code === 'STALE_VERSION') throw new Error('This trade changed. Review its latest details before confirming deletion again.');
    if (data.error?.code === 'OVERSELL') throw new Error('A later sale depends on these shares. The trade was kept.');
  }
  throw new Error('Could not confirm deletion. Check the trade history before trying again.');
}
