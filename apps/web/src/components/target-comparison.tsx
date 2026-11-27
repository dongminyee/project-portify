import { formatPortfolioNumber } from '../lib/format-portfolio-number';
import type { AllocationComparison } from '../lib/allocation';

function Weight({ value, color }: { value: string | null; color: string }) {
  if (value === null) return <>Unavailable</>;
  return <>
    {formatPortfolioNumber(value)}%
    <div aria-hidden="true" className="mt-1 h-1 rounded bg-stone-100">
      <div className={'h-full rounded ' + color} style={{ width: value + '%' }} />
    </div>
  </>;
}

function difference(points: string | null) {
  if (points === null) return 'Unavailable';
  return formatPortfolioNumber(points, true) + ' pp';
}

export function TargetComparison({ rows }: { rows: AllocationComparison[] }) {
  return <section className="mt-8">
    <h2 className="text-xl font-semibold">Actual vs. target</h2>
    <p className="mb-3 text-sm">The difference is measured in percentage points (pp). A positive value means the holding is above target.</p>
    <div className="overflow-x-auto rounded-lg border border-stone-300 bg-white">
      <table aria-label="Actual versus target weights" className="w-full min-w-[32rem] table-fixed text-sm">
        <thead className="bg-stone-100"><tr>
          <th scope="col" className="p-3 text-left">Asset</th>
          {['Actual', 'Target', 'Difference'].map(label => <th key={label} scope="col" className="p-3 text-right">{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-stone-200">{rows.map(row => <tr key={row.asset.id}>
          <th scope="row" className="break-words p-3 text-left">{row.asset.symbol}<span className="block font-normal">{row.asset.exchangeMic}</span></th>
          <td className="break-all p-3 text-right tabular-nums"><Weight value={row.actualPercent} color="bg-emerald-800" /></td>
          <td className="break-all p-3 text-right tabular-nums"><Weight value={row.targetPercent} color="bg-amber-700" /></td>
          <td className="break-all p-3 text-right tabular-nums">{difference(row.deviationPoints)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
