'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPortfolio, deletePortfolio, editPortfolio, listPortfolios, PortfolioConflict, SessionExpired, type Portfolio } from '../../lib/portfolios';

const field = 'mt-1 block w-full rounded-md border border-slate-400 px-3 py-2';

export default function PortfolioManager() {
  const client = useQueryClient();
  const list = useInfiniteQuery({
    queryKey: ['portfolios'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listPortfolios(pageParam),
    getNextPageParam: page => page.nextCursor,
  });
  // null closes the form. "new" opens an empty form.
  const [editor, setEditor] = useState<Portfolio | 'new' | null>(null);
  const editing = editor === 'new' ? null : editor;
  const save = useMutation({
    mutationFn: (input: { name: string; description: string }) => {
      if (editing) {
        return editPortfolio(editing.id, { ...input, expectedVersion: editing.version });
      }
      return createPortfolio(input);
    },
    onSuccess: updated => {
      void client.invalidateQueries({ queryKey: ['portfolio', updated.id] });
      return client.invalidateQueries({ queryKey: ['portfolios'] });
    },
    onError: error => {
      if (error instanceof PortfolioConflict) void client.invalidateQueries({ queryKey: ['portfolios'] });
    },
  });

  const removal = useMutation({
    mutationFn: deletePortfolio,
    onSettled: (_data, _error, item) => {
      for (const resource of ['portfolio', 'transactions', 'holdings', 'valuation', 'targets', 'allocation']) {
        client.removeQueries({ queryKey: [resource, item.id] });
      }
      return client.invalidateQueries({ queryKey: ['portfolios'] });
    },
  });

  function confirmDeletion(item: Portfolio) {
    if (window.confirm('Permanently delete “' + item.name + '”? This cannot be undone.')) {
      removal.mutate(item);
    }
  }

  function openForm(portfolio: Portfolio | 'new') {
    save.reset();
    setEditor(portfolio);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    const description = String(data.get('description')).trim();
    save.mutate({ name, description }, {
      onSuccess: () => setEditor(null),
    });
  }

  if (list.error instanceof SessionExpired || save.error instanceof SessionExpired || removal.error instanceof SessionExpired) {
    return <Link href="/login" className="text-teal-700 underline">Sign in to view your portfolios</Link>;
  }
  if (list.isPending) return <p role="status">Loading portfolios…</p>;
  if (list.isError) return <div role="alert">{list.error.message} <button className="underline" onClick={() => void list.refetch()}>Retry</button></div>;
  const portfolios = list.data.pages.flatMap(page => page.items);

  const busy = save.isPending || removal.isPending;
  const conflict = save.error instanceof PortfolioConflict ? save.error : null;

  return <section>
    <div className="titlebar">
      <h1>My portfolios</h1>
      <button className="primary" disabled={busy || editor !== null} onClick={() => openForm('new')}>New portfolio</button>
    </div>
    {removal.isError && <p role="alert">{removal.error.message}</p>}
    {removal.isSuccess && <p role="status">Portfolio deleted.</p>}
    {save.isSuccess && <p role="status">Portfolio saved.</p>}
    {editor !== null && (
      <form key={editing ? editing.id + '-' + editing.version : 'create'} onSubmit={submit} className="my-6 max-w-xl space-y-4 rounded-lg border border-stone-300 bg-white p-5" aria-labelledby="portfolio-form-title">
        <h2 id="portfolio-form-title" className="text-xl font-semibold">{editing ? 'Edit portfolio' : 'Create a portfolio'}</h2>
        <label className="block">Name<input className={field} name="name" defaultValue={editing?.name} required pattern={'.*\\S.*'} maxLength={100} /></label>
        <label className="block">Description (optional)<textarea className={field} name="description" defaultValue={editing?.description ?? ''} maxLength={1000} /></label>
        <button className="primary" disabled={save.isPending || conflict !== null}>
          {save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create portfolio'}
        </button>
        <button type="button" disabled={save.isPending} className="ml-4 back" onClick={() => setEditor(null)}>Cancel</button>
        {save.isError && <p role="alert">{save.error.message}</p>}
        {conflict && <div className="space-y-2 break-words">
          <p>Latest saved name: {conflict.current.name}</p>
          <p>Latest saved description: {conflict.current.description ?? 'None'}</p>
          <button type="button" className="text-teal-700 underline" onClick={() => openForm(conflict.current)}>Discard draft and load saved version</button>
        </div>}
      </form>
    )}
    {portfolios.length === 0 && <p role="status">Your portfolio list is empty.</p>}
    <ul className="my-6 divide-y divide-stone-300">
      {portfolios.map(item => (
        <li key={item.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
          <div className="min-w-0 break-words">
            <Link className="back text-lg font-semibold" href={'/portfolios/' + item.id} aria-label={'Open ' + item.name}>
              {item.name}
            </Link>
            <p>{item.description}</p>
          </div>
          <div className="flex gap-4">
            <button className="back" disabled={busy || editor !== null} onClick={() => openForm(item)} aria-label={'Edit ' + item.name}>Edit</button>
            <button className="back" disabled={busy || editor !== null} onClick={() => confirmDeletion(item)} aria-label={'Delete ' + item.name}>Delete</button>
          </div>
        </li>
      ))}
    </ul>
    {list.hasNextPage && <button className="back" disabled={list.isFetching} onClick={() => void list.fetchNextPage()}>Load more</button>}
  </section>;
}
