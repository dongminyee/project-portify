'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { searchAssets } from '../lib/assets';
import { getPortfolio, SessionExpired } from '../lib/portfolios';
import { editTrade, recordTrade, refreshTradeQueries, StaleTradeVersion, type Trade, type TradeFields } from '../lib/transactions';

const quantityPattern = '(0|[1-9][0-9]{0,11})([.][0-9]{1,8})?';
const moneyPattern = '(0|[1-9][0-9]{0,19})([.][0-9]{1,8})?';

export function TradeEntry({ id, trade, onClose }: { id: string; trade?: Trade; onClose: (saved: boolean) => void }) {
  const client = useQueryClient();
  const [term, setTerm] = useState('');
  const requestId = useRef<string | null>(null);
  const detail = useQuery({ queryKey: ['portfolio', id], queryFn: () => getPortfolio(id), enabled: !trade });
  const catalog = useQuery({ queryKey: ['trade-assets', term], queryFn: () => searchAssets(term, null) });

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Error | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const portfolio = detail.data;
    if (saving || (!trade && !portfolio)) return;

    const data = new FormData(event.currentTarget);
    const time = new Date(String(data.get('time')) + 'Z');
    const quantity = String(data.get('quantity'));
    const unitPrice = String(data.get('price'));

    if (!Number.isFinite(time.getTime()) || time.getTime() > Date.now()) {
      setSaveError(new Error('Enter a past or present execution time in UTC.'));
      return;
    }
    if (!/[1-9]/.test(quantity) || !/[1-9]/.test(unitPrice)) {
      setSaveError(new Error('Shares and unit price must both be greater than zero.'));
      return;
    }

    const fields: TradeFields = {
      assetId: String(data.get('asset')),
      side: data.get('side') === 'SELL' ? 'SELL' : 'BUY',
      executedAt: time.toISOString(),
      quantity,
      unitPrice,
      fee: String(data.get('fee') || '0'),
    };

    setSaving(true);
    setSaveError(null);
    try {
      if (trade) {
        await editTrade(id, trade, fields);
      } else if (portfolio) {
        // Keep the same ID if the user retries this form.
        if (!requestId.current) requestId.current = crypto.randomUUID();
        await recordTrade(id, {
          ...fields,
          clientRequestId: requestId.current,
          expectedVersion: portfolio.version,
        });
      }
      await refreshTradeQueries(client, id);
      onClose(true);
    } catch (error) {
      if (error instanceof StaleTradeVersion) await refreshTradeQueries(client, id);
      setSaveError(error instanceof Error ? error : new Error('Could not confirm the trade.'));
    } finally {
      setSaving(false);
    }
  }

  const problem = saveError ?? detail.error ?? catalog.error;
  const saveDisabled = trade
    ? saveError instanceof StaleTradeVersion
    : !detail.data || detail.isError || !catalog.data?.items.length;

  return <form className="trade-entry" onSubmit={submit}>
    <fieldset disabled={saving}>
      <legend>{trade ? 'Edit trade' : 'Record a trade'}</legend>
      <div className="trade-fields">
        <label>Find asset<input type="search" maxLength={100} placeholder="Ticker or name" value={term} onChange={event => setTerm(event.target.value)} /></label>
        <label>Asset<select key={term} required name="asset" defaultValue={trade?.assetId ?? ''}>
          <option value="">{catalog.isPending ? 'Loading listings…' : 'Choose a listing'}</option>
          {trade && <option value={trade.assetId}>{trade.asset.symbol} · {trade.asset.name} · {trade.asset.exchangeMic}</option>}
          {catalog.data?.items.filter(asset => asset.id !== trade?.assetId).map(asset => <option key={asset.id} value={asset.id}>{asset.symbol} · {asset.name} · {asset.exchangeMic}</option>)}
        </select></label>
        <label>Side<select name="side" defaultValue={trade?.side}><option value="BUY">Buy</option><option value="SELL">Sell</option></select></label>
        <label>Execution time (UTC)<input name="time" type="datetime-local" step="0.001" defaultValue={trade?.executedAt.slice(0, -1)} required /></label>
        <label>Shares<input name="quantity" defaultValue={trade?.quantity} inputMode="decimal" pattern={quantityPattern} required title="Positive quantity with up to 8 decimal places" /></label>
        <label>Unit price (USD)<input name="price" defaultValue={trade?.unitPrice} inputMode="decimal" pattern={moneyPattern} required title="Positive USD price with up to 8 decimal places" /></label>
        <label>Fee (USD)<input name="fee" defaultValue={trade?.fee} inputMode="decimal" pattern={moneyPattern} placeholder="0" /></label>
      </div>
      {catalog.data?.items.length === 0 && <p role="status">No matching listings.</p>}
      {catalog.data?.nextCursor && <p>Refine your search to find more listings.</p>}
      {detail.isSuccess && !detail.data && <p role="alert">Portfolio unavailable.</p>}
      {problem && <p role="alert">{problem.message}{problem instanceof SessionExpired ? <> <Link className="back" href="/login">Sign in</Link></> :
        (detail.isError || catalog.isError) && <> <button type="button" className="back" onClick={() => { void detail.refetch(); void catalog.refetch(); }}>Retry</button></>}</p>}
      <div className="mt-5 flex items-center gap-5">
        <button className="primary" disabled={saveDisabled}>{saving ? 'Saving…' : trade ? 'Save changes' : 'Save trade'}</button>
        <button type="button" className="back" onClick={() => onClose(false)}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}
