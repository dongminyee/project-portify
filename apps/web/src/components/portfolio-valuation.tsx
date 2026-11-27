'use client';

import { QueryFeedback } from './query-feedback';

import { formatPortfolioNumber } from '../lib/format-portfolio-number';
import { useQuery } from '@tanstack/react-query';
import { getValuation } from '../lib/valuation';

const utc = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

function QuoteTime({ stamp, source }: { stamp: string; source: string }) {
  return <time dateTime={stamp}>{source === 'twelvedata' ? stamp.slice(0, 10) : utc.format(new Date(stamp)) + ' UTC'}</time>;
}

export function PortfolioValuation({ portfolioId }: { portfolioId: string }) {
  const query = useQuery({
    queryKey: ['valuation', portfolioId],
    queryFn: () => getValuation(portfolioId),
  });

  return <section aria-labelledby="valuation-title" className="mt-9 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="valuation-title" className="text-2xl font-semibold">Valuation</h2>
      {query.isSuccess && query.data.items.length > 0 &&
        <button className="back text-sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {query.isFetching ? 'Refreshing…' : 'Refresh prices'}
        </button>}
    </div>
    <QueryFeedback query={query} loading="Loading valuation…" />
    {query.isSuccess && <ValuationSummary value={query.data} />}
  </section>;
}

function ValuationSummary({ value }: { value: Awaited<ReturnType<typeof getValuation>> }) {
  const issues = value.items.filter(item => item.status !== 'fresh');
  return <>
    <dl className="grid gap-3 sm:grid-cols-2">
      <div className="min-w-0 rounded-lg border border-stone-300 bg-white px-4 py-3">
        <dt className="text-sm">Securities value</dt>
        <dd className="break-all text-xl font-semibold tabular-nums">
          {value.securitiesValue === null ? 'Unavailable' : formatPortfolioNumber(value.securitiesValue) + ' ' + value.currency}
        </dd>
        {!value.complete && value.items.some(item => item.status !== 'missing') &&
          <dd className="break-words text-sm">Priced holdings subtotal {formatPortfolioNumber(value.pricedSubtotal)} {value.currency}</dd>}
      </div>
      <div className="min-w-0 rounded-lg border border-stone-300 bg-white px-4 py-3">
        <dt className="text-sm">Unrealized gain/loss</dt>
        <dd className="break-all text-xl font-semibold tabular-nums">
          {value.unrealizedGain === null ? 'Unavailable' : formatPortfolioNumber(value.unrealizedGain) + ' ' + value.currency}
        </dd>
        {value.unrealizedGainPercent !== null && <dd className="break-all text-sm tabular-nums">{formatPortfolioNumber(value.unrealizedGainPercent)}%</dd>}
      </div>
    </dl>
    {value.items.length > 0 && <p className="text-sm">
      {value.source === 'mock' ? 'Mock prices' : value.source === 'twelvedata' ? 'Twelve Data · Daily close' : 'Quote source · ' + value.source}
      {value.oldestPriceAsOf && value.newestPriceAsOf && <> · Price as of <QuoteTime source={value.source} stamp={value.oldestPriceAsOf} />
        {value.newestPriceAsOf !== value.oldestPriceAsOf && <> – <QuoteTime source={value.source} stamp={value.newestPriceAsOf} /></>}</>}
    </p>}
    {value.providerUnavailable && <p role="status">The quote provider is unavailable. Valuation uses cached prices where available.</p>}
    {issues.length > 0 && <ul aria-label="Quote availability" className="space-y-1 text-sm">
      {issues.map(item => <li key={item.asset.id}>
        <strong>{item.asset.symbol}</strong> · {item.asset.exchangeMic} · {item.status === 'missing' ? 'Price unavailable' : 'Stale price'}
        {item.status === 'stale' && item.priceAsOf && <> · <QuoteTime source={value.source} stamp={item.priceAsOf} /></>}
      </li>)}
    </ul>}
  </>;
}
