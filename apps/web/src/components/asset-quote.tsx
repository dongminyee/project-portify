'use client';

import { QueryFeedback } from './query-feedback';
import { useQuery } from '@tanstack/react-query';
import { getAssetQuote } from '../lib/assets';

const utc = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' });

export function AssetQuote({ assetId }: { assetId: string }) {
  const result = useQuery({ queryKey: ['asset-quote', assetId], queryFn: () => getAssetQuote(assetId) });
  if (!result.isSuccess) return <QueryFeedback query={result} loading="Loading quote…" />;
  const quote = result.data;
  return <div className="space-y-2">
    <p className="text-sm">Source · {quote.source === 'twelvedata' ? 'Twelve Data · Daily close' : quote.source === 'mock' ? 'Mock data' : quote.source}</p>
    {quote.status === 'missing' ? <p>No price available for this listing.</p> : <>
      <p className="break-all text-2xl font-semibold tabular-nums">{quote.price} {quote.currency}</p>
      <p>{quote.status === 'stale' ? 'Stale quote · Last available price' : 'Fresh quote'}</p>
      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div><dt>{quote.source === 'twelvedata' ? 'Trading date' : 'Price as of (UTC)'}</dt><dd><time dateTime={quote.priceAsOf}>{quote.source === 'twelvedata' ? quote.priceAsOf.slice(0, 10) : utc.format(new Date(quote.priceAsOf))}</time></dd></div>
        <div><dt>Retrieved (UTC)</dt><dd><time dateTime={quote.fetchedAt}>{utc.format(new Date(quote.fetchedAt))}</time></dd></div>
      </dl>
    </>}
    <button className="back text-sm" disabled={result.isFetching} onClick={() => void result.refetch()}>
      {result.isFetching ? 'Refreshing…' : 'Refresh quote'}
    </button>
  </div>;
}
