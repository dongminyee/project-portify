import Link from 'next/link';
import { SessionExpired } from '../lib/session';

type QueryState = { isPending: boolean; error: Error | null; refetch: () => Promise<unknown> };

export function QueryFeedback({ query, loading }: { query: QueryState; loading: string }) {
  if (query.isPending) return <p role="status">{loading}</p>;
  if (query.error instanceof SessionExpired) return <Link className="back" href="/login">{query.error.message}</Link>;
  if (query.error) return <p role="alert">{query.error.message} <button type="button" className="back" onClick={() => void query.refetch()}>Retry</button></p>;
  return null;
}
