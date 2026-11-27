'use client';

import Link from 'next/link';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { AssetQuote } from '../../components/asset-quote';
import { AssetPriceHistory } from '../../components/asset-price-history';
import { searchAssets } from '../../lib/assets';
import { SessionExpired } from '../../lib/portfolios';

function Catalog() {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const term = useSearchParams().get('query') ?? '';
  const results = useInfiniteQuery({
    queryKey: ['assets', term],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => searchAssets(term, pageParam),
    getNextPageParam: page => page.nextCursor,
  });
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('query') ?? '').trim();
    setSelected(null);
    router.push(query ? '/assets?' + new URLSearchParams({ query }) : '/assets');
  }
  function toggleQuote(assetId: string) {
    if (selected === assetId) {
      setSelected(null);
    } else {
      setSelected(assetId);
    }
  }

  if (results.error instanceof SessionExpired) return <Link className="back" href="/login">Sign in to search assets</Link>;
  const items = results.data?.pages.flatMap(page => page.items);
  return <>
    <form key={term} onSubmit={search} className="my-8 flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-auto">Ticker or name<input type="search" className="mt-2 block w-full rounded-md border border-stone-400 bg-white px-4 py-3"
        name="query" defaultValue={term} maxLength={100} /></label>
      <button className="primary">Search</button>
    </form>
    {results.isPending && <p role="status">Loading assets…</p>}
    {results.isError && <p role="alert">{results.error.message} <button className="back" onClick={() => void results.refetch()}>Retry</button></p>}
    {items?.length === 0 && <p role="status">{term ? 'No matching listings.' : 'The catalog is empty.'}</p>}
    {items && items.length > 0 && <ul className="divide-y divide-stone-300 rounded-lg border border-stone-300 bg-white">
      {items.map(asset => <li key={asset.id} className="px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0 break-words"><strong>{asset.symbol}</strong><p>{asset.name}</p></div>
        <span className="text-sm">{asset.exchangeMic} · {asset.type === 'STOCK' ? 'Stock' : 'ETF'} · {asset.currency}</span>
        <button className="back text-sm" aria-label={(selected === asset.id ? 'Hide' : 'View') + ' quote for ' + asset.symbol}
          aria-expanded={selected === asset.id} onClick={() => toggleQuote(asset.id)}>
          {selected === asset.id ? 'Hide quote' : 'View quote'}
        </button></div>
        {selected === asset.id && <section aria-label={asset.symbol + ' quote'} className="mt-4 border-t border-stone-200 pt-4">
          <AssetQuote assetId={asset.id} />
          <AssetPriceHistory assetId={asset.id} /></section>}
      </li>)}</ul>}
    {results.hasNextPage && <button className="back mt-4" disabled={results.isFetching} onClick={() => void results.fetchNextPage()}>Load more</button>}
  </>;
}

export default function AssetsPage() {
  return <><div className="titlebar"><h1>Asset catalog</h1></div>
    <Suspense fallback={<p role="status">Loading assets…</p>}><Catalog /></Suspense></>;
}
