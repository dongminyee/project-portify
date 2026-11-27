'use client';

import { QueryFeedback } from '../../../components/query-feedback';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { PortfolioHoldings } from '../../../components/portfolio-holdings';
import { PortfolioValuation } from '../../../components/portfolio-valuation';
import { getPortfolio } from '../../../lib/portfolios';

export default function PortfolioDetail() {
  const { id } = useParams<{ id: string }>();
  const detail = useQuery({ queryKey: ['portfolio', id], queryFn: () => getPortfolio(id) });
  const item = detail.data;
  return <section className="detail">
    <Link className="back" href="/portfolios">← My portfolios</Link>
    <QueryFeedback query={detail} loading="Loading portfolio…" />
    {detail.isSuccess && !item && <h1>Portfolio unavailable</h1>}
    {detail.isSuccess && item && <>
      <h1>{item.name}</h1><p>{item.description}</p>
      <dl className="metrics">
        <div><dt>Base currency</dt><dd>{item.currency}</dd></div>
        <div><dt>Created</dt><dd>{new Date(item.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' })}</dd></div>
      </dl>
      <nav aria-label="Portfolio views" className="flex flex-wrap gap-x-6 gap-y-2">
        <Link className="back" href={'/portfolios/' + encodeURIComponent(id) + '/transactions'}>View trade history →</Link>
        <Link className="back" href={'/portfolios/' + encodeURIComponent(id) + '/allocation'}>View allocation →</Link>
      </nav>
      <PortfolioValuation portfolioId={item.id} />
      <PortfolioHoldings portfolioId={item.id} />
    </>}
  </section>;
}
