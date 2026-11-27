'use client';

import { QueryFeedback } from './query-feedback';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getPriceHistory } from '../lib/assets';

const ranges = [7, 30, 90];
const dayMs = 86_400_000;
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const isoDay = (stamp: number) => new Date(stamp).toISOString().slice(0, 10);

export function AssetPriceHistory({ assetId }: { assetId: string }) {
  const [days, setDays] = useState(30);
  const [now] = useState(() => Date.now());
  const from = isoDay(now - (days - 1) * dayMs);
  const to = isoDay(now);
  const history = useQuery({
    queryKey: ['asset-history', assetId, from, to],
    queryFn: () => getPriceHistory(assetId, from, to),
  });

  const points = history.data?.items.map(row => ({
    ...row, timestamp: Date.parse(row.tradingDate), y: Number(row.close),
  }));
  const priceByDay = new Map(points?.map(point => [point.timestamp, point.close]));

  return <section aria-label="Daily closing prices" className="mt-5 min-w-0 space-y-3 border-t border-stone-200 pt-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">Daily closing prices</h2>
      <div role="group" aria-label="Price history range" className="flex gap-1">
        {ranges.map(range => <button key={range} type="button" aria-pressed={days === range}
          className="rounded px-3 py-1 text-sm aria-pressed:bg-emerald-100 aria-pressed:font-semibold"
          onClick={() => setDays(range)}>{range} days</button>)}
      </div>
    </div>
    <QueryFeedback query={history} loading="Loading closing prices…" />
    {history.isSuccess && <p className="text-sm">USD · {history.data.source === 'mock' ? 'Mock data' : history.data.source}</p>}
    {history.isSuccess && points?.length === 0 && <p>No closing prices for this range.</p>}
    {history.isSuccess && !!points?.length && <>
      <div className="h-64 w-full overflow-hidden">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={points} accessibilityLayer>
            <CartesianGrid stroke="#dedbd3" vertical={false} />
            <XAxis dataKey="timestamp" type="number" domain={[Date.parse(from), Date.parse(to)]}
              tickFormatter={value => shortDate.format(value)} tickMargin={8} minTickGap={28} />
            <YAxis domain={['auto', 'auto']} width={65} tick={{ fontSize: 12 }} />
            <Tooltip labelFormatter={label => isoDay(Number(label))}
              formatter={(value, _name, item) => [priceByDay.get(item.payload.timestamp) ?? value, 'Close (USD)']} />
            <Line type="linear" dataKey="y" stroke="#236450" strokeWidth={2} dot={points.length === 1} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details>
        <summary className="back cursor-pointer text-sm">Show closing prices</summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead><tr><th scope="col">Date (UTC)</th><th scope="col">Close (USD)</th><th scope="col">Price basis</th></tr></thead>
          <tbody>{points.map(point => <tr key={point.tradingDate} className="border-t border-stone-100">
            <td className="py-1">{point.tradingDate}</td>
            <td className="break-all py-1 tabular-nums">{point.close}</td>
            <td className="py-1">{point.adjustmentBasis === 'RAW' ? 'Raw' : 'Adjusted'}</td>
          </tr>)}</tbody>
        </table>
      </details>
    </>}
  </section>;
}
