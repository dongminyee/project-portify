import Link from 'next/link';
import { formatPortfolioNumber } from '../lib/format-portfolio-number';
import type { Trade } from '../lib/transactions';

const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

type TradeTableProps = {
  trades: Trade[];
  historyPath: string;
  actionsDisabled: boolean;
  onEdit: (trade: Trade) => void;
  onDelete: (trade: Trade) => void;
};

export function TradeTable({ trades, historyPath, actionsDisabled, onEdit, onDelete }: TradeTableProps) {
  return (
    <div className="my-6 overflow-x-auto rounded-lg border border-stone-300 bg-white">
      <table aria-label="Recorded trades" className="w-full text-left text-sm">
        <thead className="bg-stone-100">
          <tr>
            <th scope="col" className="whitespace-nowrap px-4 py-3">Executed (UTC)</th>
            <th scope="col" className="px-4 py-3">Asset</th>
            <th scope="col" className="px-4 py-3">Side</th>
            <th scope="col" className="px-4 py-3 text-right">Shares</th>
            <th scope="col" className="whitespace-nowrap px-4 py-3 text-right">Price (USD)</th>
            <th scope="col" className="whitespace-nowrap px-4 py-3 text-right">Fee (USD)</th>
            <th scope="col" className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200">{trades.map(trade => <tr key={trade.id}>
          <td className="px-4 py-3"><time dateTime={trade.executedAt}>{dateTime.format(new Date(trade.executedAt))}</time></td>
          <td className="px-4 py-3"><Link className="back font-semibold" aria-label={'Filter trades for ' + trade.asset.symbol}
            href={historyPath + '?' + new URLSearchParams({ assetId: trade.assetId })}>{trade.asset.symbol}</Link>
            <p>{trade.asset.name} · {trade.asset.exchangeMic}</p></td>
          <td className="px-4 py-3">{trade.side === 'BUY' ? 'Buy' : 'Sell'}</td>
          <td className="px-4 py-3 text-right tabular-nums">{formatPortfolioNumber(trade.quantity)}</td>
          <td className="px-4 py-3 text-right tabular-nums">{formatPortfolioNumber(trade.unitPrice)}</td>
          <td className="px-4 py-3 text-right tabular-nums">{formatPortfolioNumber(trade.fee)}</td>
          <td className="px-4 py-3 text-right"><button className="back" disabled={actionsDisabled}
            onClick={() => onEdit(trade)}>Edit</button>
            <button className="back ml-3" disabled={actionsDisabled}
              onClick={() => onDelete(trade)}>Delete</button></td>
        </tr>)}</tbody>
      </table>
    </div>
  );
}
