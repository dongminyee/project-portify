import { z } from 'zod';
import { pageOf, read, timestamp, version } from './response';
import { privateRequest, SessionExpired } from './session';

const portfolio = z.object({
  id: z.string(), name: z.string(), description: z.string().nullable(), currency: z.literal('USD'), version,
});
export type Portfolio = z.infer<typeof portfolio>;

export { SessionExpired } from './session';

async function portfolioResponse(path: string, input?: { name: string; description: string }) {
  const response = await privateRequest(path, input);
  if (response.status === 401) throw new SessionExpired('Please sign in.');
  if (response.status === 400) throw new Error('Check the portfolio name and description.');
  if (!response.ok) throw new Error('Portfolio request failed. Please try again.');
  return response;
}

export async function listPortfolios(cursor: string | null) {
  const path = cursor ? '/portfolios?cursor=' + encodeURIComponent(cursor) : '/portfolios';
  return read(pageOf(portfolio), await (await portfolioResponse(path)).json(), 'portfolio list');
}

export async function createPortfolio(input: { name: string; description: string }) {
  const response = await portfolioResponse('/portfolios', input);
  return read(portfolio, await response.json(), 'portfolio');
}

export class PortfolioConflict extends Error {
  constructor(readonly current: Portfolio) {
    super('Another edit was saved. Review the latest version before continuing.');
  }
}

async function checkPortfolioMutation(response: Response) {
  if (response.status === 401) throw new SessionExpired('Please sign in.');
  if (response.status === 409) {
    const conflict = z.object({ current: portfolio }).safeParse(await response.json());
    if (conflict.success) throw new PortfolioConflict(conflict.data.current);
  }
  if (response.status === 404) throw new Error('This portfolio is no longer available.');
}

export async function editPortfolio(id: string, input: { expectedVersion: number; name: string; description: string }) {
  const response = await privateRequest('/portfolios/' + encodeURIComponent(id), input, 'PATCH');
  await checkPortfolioMutation(response);
  if (!response.ok) throw new Error('Could not save your changes. Check your input and try again.');
  return read(portfolio, await response.json(), 'portfolio');
}

export async function deletePortfolio(portfolio: Portfolio): Promise<void> {
  const response = await privateRequest('/portfolios/' + encodeURIComponent(portfolio.id),
    { expectedVersion: portfolio.version }, 'DELETE');
  await checkPortfolioMutation(response);
  if (response.status !== 204) throw new Error('Could not delete the portfolio. Please try again.');
}

export async function getPortfolio(id: string) {
  const response = await privateRequest('/portfolios/' + encodeURIComponent(id));
  if (response.status === 401) throw new SessionExpired('Sign in to view this portfolio.');
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new Error('Could not load the portfolio.');
  return read(portfolio.extend({ createdAt: timestamp }), await response.json(), 'portfolio details');
}
