'use client';

import { QueryFeedback } from './query-feedback';

import { formatPortfolioNumber } from '../lib/format-portfolio-number';
import { useQuery } from '@tanstack/react-query';
import { getHoldings } from '../lib/holdings';

export function PortfolioHoldings({ portfolioId }: { portfolioId: string }) {
  const holdings = useQuery({
    queryKey: ['holdings', portfolioId],
    queryFn: () => getHoldings(portfolioId),
  });

  return <section aria-labelledby="holdings-title" className="mt-9">
    <h2 id="holdings-title" className="mb-4 text-2xl font-semibold">Holdings</h2>
    <QueryFeedback query={holdings} loading="Loading holdings…" />
    {holdings.isSuccess && holdings.data.items.length === 0 && <p role="status">No open positions.</p>}
    {holdings.isSuccess && holdings.data.items.length > 0 && <div className="overflow-x-auto rounded-lg border border-stone-300 bg-white">
      <table aria-labelledby="holdings-title" className="w-full min-w-[36rem] table-fixed text-sm">
        <thead className="bg-stone-100">
          <tr>
            <th scope="col" className="w-[32%] px-3 py-3 text-left">Asset</th>
            <th scope="col" className="w-[18%] px-3 py-3 text-right">Shares</th>
            <th scope="col" className="px-3 py-3 text-right">Average cost per share ({holdings.data.currency})</th>
            <th scope="col" className="px-3 py-3 text-right">Remaining cost ({holdings.data.currency})</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200">
          {holdings.data.items.map(({ asset, quantity, remainingCost, averagePurchasePrice }) => <tr key={asset.id}>
            <th scope="row" className="px-3 py-3 text-left">
              <span>{asset.symbol}</span>
              <span className="block font-normal">{asset.name} · {asset.exchangeMic}</span>
            </th>
            <td className="break-all px-3 py-3 text-right tabular-nums">{formatPortfolioNumber(quantity)}</td>
            <td className="break-all px-3 py-3 text-right tabular-nums">{formatPortfolioNumber(averagePurchasePrice)}</td>
            <td className="break-all px-3 py-3 text-right tabular-nums">{formatPortfolioNumber(remainingCost)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>}
  </section>;
}
