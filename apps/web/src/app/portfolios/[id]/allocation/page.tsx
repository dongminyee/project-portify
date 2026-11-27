'use client';

import { QueryFeedback } from '../../../../components/query-feedback';

import { formatPortfolioNumber } from '../../../../lib/format-portfolio-number';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Pie, PieChart, ResponsiveContainer } from 'recharts';
import { TargetComparison } from '../../../../components/target-comparison';
import { TargetEditor } from '../../../../components/target-editor';
import { getAllocation } from '../../../../lib/allocation';

const colors = ['#236450', '#ad623d', '#426c9a', '#756193', '#8a671c', '#45767a'];
const percent = (value: string | null) => value === null ? 'Unavailable' : formatPortfolioNumber(value) + '%';
const usd = (value: string | null) => value === null ? 'Unavailable' : formatPortfolioNumber(value) + ' USD';
const utc = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

function AllocationBreakdown({ allocation }: { allocation: Awaited<ReturnType<typeof getAllocation>> }) {
  if (allocation.items.length === 0) return <p role="status">No open positions to allocate.</p>;

  const chartData = allocation.items.map((position, index) => ({
    weight: Number(position.weightPercent),
    fill: colors[index % colors.length],
  }));
  const showChart = allocation.complete && allocation.items.every(position => position.weightPercent !== null);

  const valueLabel = allocation.complete ? 'Securities value' : 'Priced holdings subtotal';
  const value = allocation.complete ? allocation.securitiesValue : allocation.pricedSubtotal;
  const metrics = [
    { label: valueLabel, text: usd(value) },
    { label: 'Largest holding', text: percent(allocation.largestWeightPercent) },
    { label: 'Top three holdings', text: percent(allocation.topThreeWeightPercent) },
  ];

  return <div className="mt-6 space-y-5">
    <dl className="grid gap-3 sm:grid-cols-3">
      {metrics.map(metric => (
        <div key={metric.label} className="min-w-0 rounded-lg border border-stone-300 bg-white p-4">
          <dt className="text-sm">{metric.label}</dt>
          <dd className="mt-1 break-all font-semibold tabular-nums">{metric.text}</dd>
        </div>
      ))}
    </dl>
    <p className="text-sm">{allocation.source === 'mock' ? 'Mock prices' : allocation.source === 'twelvedata' ? 'Twelve Data · Daily close' : 'Quote source · ' + allocation.source}</p>
    {allocation.providerUnavailable && <p role="status">The quote provider is unavailable. Cached prices are used where available.</p>}
    {!allocation.complete && <p role="status">Allocation weights are unavailable until every holding has a price.</p>}
    {showChart && <div aria-hidden="true" className="h-64 w-full overflow-hidden">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart accessibilityLayer={false}>
          <Pie data={chartData} dataKey="weight" innerRadius="55%" outerRadius="85%" isAnimationActive={false} />
        </PieChart>
      </ResponsiveContainer>
    </div>}
    <div className="overflow-x-auto rounded-lg border border-stone-300 bg-white">
      <table aria-label="Allocation by holding" className="w-full min-w-[35rem] table-fixed text-sm">
        <thead className="bg-stone-100"><tr>
          <th scope="col" className="w-1/4 p-3 text-left">Holding</th>
          <th scope="col" className="p-3 text-right">Value</th>
          <th scope="col" className="p-3 text-right">Weight</th>
          <th scope="col" className="w-1/3 p-3 text-left">Quote</th>
        </tr></thead>
        <tbody className="divide-y divide-stone-200">{allocation.items.map((position, index) => <tr key={position.asset.id}>
          <th scope="row" className="break-words p-3 text-left">
            {showChart && <span aria-hidden="true" className="mr-2 inline-block size-2.5 rounded-full"
              style={{ backgroundColor: chartData[index].fill }} />}
            {position.asset.symbol}<span className="block font-normal">{position.asset.exchangeMic}</span>
          </th>
          <td className="break-all p-3 text-right tabular-nums">{usd(position.value)}</td>
          <td className="break-all p-3 text-right tabular-nums">{percent(position.weightPercent)}</td>
          <td className="p-3">
            {position.status === 'missing' ? 'Price unavailable' : position.status === 'stale' ? 'Stale price' : 'Fresh price'}
            {position.priceAsOf && <time className="block text-xs" dateTime={position.priceAsOf}>
              {allocation.source === 'twelvedata' ? position.priceAsOf.slice(0, 10) : utc.format(new Date(position.priceAsOf)) + ' UTC'}
            </time>}
          </td>
        </tr>)}</tbody>
      </table>
    </div>
  </div>;
}

export default function PortfolioAllocation() {
  const { id } = useParams<{ id: string }>();
  const portfolioId = id.toLowerCase();
  const query = useQuery({
    queryKey: ['allocation', portfolioId],
    queryFn: () => getAllocation(portfolioId),
  });

  return <section className="detail">
    <Link href={'/portfolios/' + encodeURIComponent(id)} className="back">← Portfolio overview</Link>
    <h1>Allocation</h1>
    <QueryFeedback query={query} loading="Loading allocation…" />
    {query.isSuccess && <>
      {query.data.items.length > 0 && <button className="back text-sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
        {query.isFetching ? 'Refreshing…' : 'Refresh prices'}
      </button>}
      <AllocationBreakdown allocation={query.data} />
      {query.data.comparison && <TargetComparison rows={query.data.comparison} />}
    </>}
    <TargetEditor key={portfolioId} id={portfolioId} />
  </section>;
}
