'use client';

import { formatPortfolioNumber } from '../../../../lib/format-portfolio-number';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SessionExpired } from '../../../../lib/session';
import { TradeTable } from '../../../../components/trade-table';
import { TradeEntry } from '../../../../components/trade-entry';
import { deleteTrade, listTrades, refreshTradeQueries, type Trade } from '../../../../lib/transactions';

function History({ id }: { id: string }) {
  // query parameter
  const assetId = useSearchParams().get('assetId');

  const [editor, setEditor] = useState<Trade | 'new' | null>(null);
  const [notice, setNotice] = useState('');
  const path = '/portfolios/' + encodeURIComponent(id);

  const history = useInfiniteQuery({
    queryKey: ['transactions', id, assetId],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listTrades(id, assetId, pageParam),
    getNextPageParam: page => page.nextCursor,
  });
  const client = useQueryClient();
  const removal = useMutation({
    mutationFn: (trade: Trade) => deleteTrade(id, trade),
    onSuccess: () => setNotice('Trade deleted.'),
    onSettled: () => refreshTradeQueries(client, id),
  });
  function openEditor(selection: Trade | 'new') {
    removal.reset();
    setNotice('');
    setEditor(selection);
  }

  function closeEditor(saved: boolean) {
    if (saved) setNotice(editor === 'new' ? 'Trade recorded.' : 'Trade updated.');
    setEditor(null);
  }

  function confirmDeletion(trade: Trade) {
    const side = trade.side === 'BUY' ? 'purchase' : 'sale';
    const summary = formatPortfolioNumber(trade.quantity) + ' shares of ' + trade.asset.symbol + ' (' + trade.asset.exchangeMic + ') at USD ' + formatPortfolioNumber(trade.unitPrice);
    if (window.confirm('Permanently delete this ' + side + ' of ' + summary + ' on ' + trade.executedAt + ' (fee USD ' + formatPortfolioNumber(trade.fee) + ')?')) {
      setNotice('');
      removal.mutate(trade);
    }
  }
  const trades = history.data?.pages.flatMap(page => page.items);
  if (history.error instanceof SessionExpired) {
    return <section className="my-10">
      <Link className="back" href={path}>← Portfolio overview</Link>
      <h1>Trade history</h1>
      <Link className="back" href="/login">{history.error.message}</Link>
    </section>;
  }
  return <section className="my-10">
    <Link className="back" href={path}>← Portfolio overview</Link>
    <div className="titlebar"><h1>Trade history</h1>
      {history.data && !editor && !removal.isPending && <button className="primary" onClick={() => openEditor('new')}>Record trade</button>}
    </div>
    {editor && <TradeEntry id={id} trade={editor === 'new' ? undefined : editor} onClose={closeEditor} />}
    {removal.isError && <p role="alert">{removal.error.message}
      {removal.error instanceof SessionExpired && <> <Link className="back" href="/login">Sign in</Link></>}</p>}
    {removal.isPending && <p role="status">Deleting trade…</p>}
    {notice && <p role="status">{notice}</p>}
    {assetId !== null && <Link className="back my-4 inline-block" href={path + '/transactions'}>Show all assets</Link>}
    {history.isPending && <p role="status">Loading trades…</p>}
    {history.isError && <p role="alert">{history.error.message} <button className="back"
      onClick={() => void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())}>Retry</button></p>}
    {trades?.length === 0 && <p role="status">{assetId === null ? 'No trades recorded in this portfolio yet.' : 'No trades for this asset.'}</p>}
    {!!trades?.length && <TradeTable
      trades={trades}
      historyPath={path + '/transactions'}
      actionsDisabled={editor !== null || removal.isPending}
      onEdit={openEditor}
      onDelete={confirmDeletion}
    />}
    {history.hasNextPage && !history.isFetchNextPageError && <button className="primary" disabled={history.isFetching}
      onClick={() => void history.fetchNextPage()}>{history.isFetchingNextPage ? 'Loading…' : 'Load more'}</button>}
  </section>;
}

export default function TradeHistoryPage() {
  // path parameter
  const { id } = useParams<{ id: string }>();
  return <Suspense fallback={<p role="status">Loading trades…</p>}><History key={id} id={id} /></Suspense>;
}
