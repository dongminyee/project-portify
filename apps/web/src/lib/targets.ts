import { z } from 'zod';
import { assetKey, read, version } from './response';
import { privateRequest, SessionExpired } from './session';

export type TargetAsset = z.infer<typeof assetKey>;
const targetSet = z.object({
  portfolioId: z.string(), portfolioVersion: version,
  items: z.array(z.object({ asset: assetKey, weightBps: z.int().min(1).max(10000) })),
});
export type TargetSet = z.infer<typeof targetSet>;
function readSet(value: unknown, id: string) {
  return read(targetSet.extend({ portfolioId: z.literal(id) }), value, 'target allocation');
}

export class TargetConflict extends Error {
  constructor(readonly current: TargetSet) {
    super('This portfolio changed while you were editing. Review the latest targets before editing again.');
  }
}

export async function requestTargets(id: string, input?: { expectedVersion: number; items: { assetId: string; weightBps: number }[] }) {
  const response = await privateRequest('/portfolios/' + encodeURIComponent(id) + '/targets', input, input ? 'PUT' : 'GET');
  if (response.status === 401) throw new SessionExpired('Sign in to manage targets.');
  if (response.status === 404) throw new Error('Portfolio unavailable.');
  if (response.status === 409) {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'current' in body) throw new TargetConflict(readSet(body.current, id));
  }
  if (!response.ok) throw new Error(input ? 'Could not save targets. Please try again.' : 'Could not load targets.');
  return readSet(await response.json(), id);
}
