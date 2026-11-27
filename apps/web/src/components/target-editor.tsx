'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { searchAssets } from '../lib/assets';
import { SessionExpired } from '../lib/session';
import { requestTargets, TargetConflict, type TargetAsset, type TargetSet } from '../lib/targets';

type DraftRow = { asset: TargetAsset; percent: string };

function basisPoints(text: string) {
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const bps = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return bps > 0 && bps <= 10000 ? bps : null;
}

function TargetForm({ initial, close }: { initial: TargetSet; close: (saved?: TargetSet, message?: string) => void }) {
  const [rows, setRows] = useState<DraftRow[]>(() => initial.items.map(({ asset, weightBps }) => ({ asset, percent: String(weightBps / 100) })));
  const [term, setTerm] = useState('');
  const catalog = useQuery({ queryKey: ['trade-assets', term], queryFn: () => searchAssets(term, null) });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const items: { assetId: string; weightBps: number }[] = [];
  let total = 0;

  for (const row of rows) {
    const weightBps = basisPoints(row.percent);
    if (weightBps !== null) {
      items.push({ assetId: row.asset.id, weightBps });
      total += weightBps;
    }
  }

  const invalid = items.length !== rows.length;
  const valid = rows.length === 0 || (!invalid && total === 10000);
  const problem = saveError ?? catalog.error;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !valid) return;

    setSaving(true);
    setSaveError(null);
    try {
      const saved = await requestTargets(initial.portfolioId, {
        expectedVersion: initial.portfolioVersion,
        items,
      });
      close(saved, items.length ? 'Targets saved.' : 'Targets cleared.');
    } catch (error) {
      if (error instanceof TargetConflict) {
        close(error.current, error.message);
      } else {
        setSaveError(error instanceof Error ? error : new Error('Could not save targets.'));
      }
    } finally {
      setSaving(false);
    }
  }

  return <form className="trade-entry" onSubmit={submit}>
    <fieldset disabled={saving}>
      <div className="trade-fields">
        <label>Find asset<input type="search" placeholder="Ticker or name" maxLength={100} value={term} onChange={e => setTerm(e.target.value)} /></label>
        <label>Add asset<select value="" onChange={e => {
          const asset = catalog.data?.items.find(item => item.id === e.target.value);
          if (asset) setRows([...rows, { asset, percent: '' }]);
        }}>
          <option value="">{catalog.isPending ? 'Loading assets…' : 'Choose a listing'}</option>
          {catalog.data?.items.map(asset => <option key={asset.id} value={asset.id} disabled={rows.some(row => row.asset.id === asset.id)}>
            {asset.symbol} · {asset.exchangeMic} · {asset.name}
          </option>)}
        </select></label>
      </div>
      {catalog.data?.items.length === 0 && <p>No matching listings.</p>}
      {catalog.data?.nextCursor && <p>Refine your search to see more listings.</p>}
      {rows.map(({ asset, percent }) => <div key={asset.id} className="mt-3 flex flex-wrap items-end gap-4">
        <label className="grid gap-1">{asset.symbol} · {asset.exchangeMic} (%)
          <input className="w-32 rounded border p-2" inputMode="decimal" maxLength={6} value={percent}
            onChange={e => setRows(rows.map(row => row.asset.id === asset.id ? { asset, percent: e.target.value } : row))} />
        </label>
        <button type="button" className="back" aria-label={'Remove ' + asset.symbol + ' on ' + asset.exchangeMic}
          onClick={() => setRows(rows.filter(row => row.asset.id !== asset.id))}>Remove</button>
      </div>)}
      <p role="status" className="my-4">{invalid ? 'Enter 0.01–100% for each asset, with up to two decimal places.'
        : rows.length ? 'Total: ' + total / 100 + '% of 100%' : 'Saving an empty list clears all targets.'}</p>
      {problem && <p role="alert">{problem.message} {problem instanceof SessionExpired ? <Link href="/login">Sign in</Link>
        : catalog.isError && <button type="button" onClick={() => void catalog.refetch()}>Retry search</button>}</p>}
      <button className="primary" disabled={!valid}>{saving ? 'Saving…' : 'Save targets'}</button>
      <button className="back ml-4" type="button" onClick={() => close()}>Cancel</button>
    </fieldset>
  </form>;
}

export function TargetEditor({ id }: { id: string }) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['targets', id], queryFn: () => requestTargets(id) });
  const [editing, setEditing] = useState<TargetSet>();
  const [message, setMessage] = useState('');
  function close(saved?: TargetSet, notice = '') {
    if (saved) {
      client.setQueryData(['targets', id], saved);
      void client.invalidateQueries({ queryKey: ['allocation', id] });
      void client.invalidateQueries({ queryKey: ['portfolio', id] });
      void client.invalidateQueries({ queryKey: ['portfolios'] });
    }
    setMessage(notice);
    setEditing(undefined);
  }
  return <section className="mt-8 border-t border-stone-300 pt-5" aria-label="Target allocation">
    <h2 className="text-xl font-semibold">Target allocation</h2>
    {message && <p role="status">{message}</p>}
    {editing ? <TargetForm initial={editing} close={close} /> : query.isPending ? <p role="status">Loading targets…</p>
      : query.isError ? <p role="alert">{query.error.message} {query.error instanceof SessionExpired ? <Link href="/login">Sign in</Link>
        : <button className="back" onClick={() => void query.refetch()}>Retry targets</button>}</p>
      : <>
        {query.data.items.length ? <dl className="my-4 divide-y divide-stone-200">{query.data.items.map(({ asset, weightBps }) =>
          <div key={asset.id} className="flex justify-between gap-3 py-2"><dt>{asset.symbol} · {asset.exchangeMic}</dt><dd>{weightBps / 100}%</dd></div>)}</dl>
          : <p className="my-3">No targets set.</p>}
        <button className="back" onClick={() => { setEditing(query.data); setMessage(''); }}>Edit targets</button>
      </>}
  </section>;
}
