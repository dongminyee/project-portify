import type { DailyClose, QuoteListing } from './quote-provider';
import { validateMarketPrice } from './validate-market-price';

const newYork = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23',
});

function marketClock(now: Date) {
  const parts = Object.fromEntries(newYork.formatToParts(now).map(part => [part.type, part.value]));
  return { date: [parts.year, parts.month, parts.day].join('-'), hour: Number(parts.hour) };
}

export function latestExpectedUsWeekday(now: Date) {
  const clock = marketClock(now);
  const day = new Date(clock.date);
  if (clock.hour < 16) day.setUTCDate(day.getUTCDate() - 1);
  while ([0, 6].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate() - 1);
  return day;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function fetchDailySeries(listing: QuoteListing, selection: Record<string, string>, now: Date) {
  const key = process.env.TWELVE_DATA_API_KEY?.trim();
  if (!key) throw new Error('TWELVE_DATA_API_KEY is required');
  // Twelve Data identifies Apple's Nasdaq Global Select listing by its segment MIC.
  const mic = listing.symbol === 'AAPL' && listing.exchangeMic === 'XNAS' ? 'XNGS' : listing.exchangeMic;
  const url = new URL('https://api.twelvedata.com/time_series');
  url.search = new URLSearchParams({
    symbol: listing.symbol, mic_code: mic, interval: '1day', adjust: 'none', ...selection,
  }).toString();
  const response = await fetch(url, {
    headers: { Authorization: 'apikey ' + key }, signal: AbortSignal.timeout(5000), redirect: 'error',
  });
  if (!response.ok) throw new Error('Twelve Data HTTP error ' + response.status);
  const data: unknown = await response.json();
  if (!isObject(data) || data.status !== 'ok') throw new Error('Twelve Data rejected the request');
  const meta = data.meta;
  if (!isObject(meta) || meta.symbol !== listing.symbol || meta.mic_code !== mic || meta.currency !== 'USD'
    || meta.interval !== '1day' || meta.exchange_timezone !== 'America/New_York' || !Array.isArray(data.values)) {
    throw new Error('Unexpected Twelve Data listing or series');
  }

  const { date: today, hour } = marketClock(now);
  const bars: { tradingDate: string; close: string }[] = [];
  for (const bar of data.values) {
    if (!isObject(bar) || typeof bar.datetime !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(bar.datetime)) {
      throw new Error('Invalid trading date');
    }
    const day = new Date(bar.datetime + 'T00:00:00Z');
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== bar.datetime) throw new Error('Invalid trading date');
    if (bar.datetime > today || (bar.datetime === today && hour < 16)) continue;
    if (typeof bar.close !== 'string') throw new Error('Invalid closing price');
    validateMarketPrice(bar.close);
    bars.push({ tradingDate: bar.datetime, close: bar.close });
  }
  return bars.sort((a, b) => a.tradingDate.localeCompare(b.tradingDate));
}

export async function fetchLatestUsClose(listing: QuoteListing, now = new Date()) {
  const bars = await fetchDailySeries(listing, { outputsize: '3' }, now);
  return bars.at(-1) ?? null;
}

export async function fetchUsDailyCloses(listing: QuoteListing, dates: readonly Date[], now = new Date()): Promise<DailyClose[]> {
  if (!dates.length) return [];
  const days = dates.map(date => date.toISOString().slice(0, 10)).sort();
  const requested = new Set(days);
  // Include the preceding week so a weekend-only request can still return a valid series.
  const start = new Date(days[0] + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - 7);
  const bars = await fetchDailySeries(listing, {
    start_date: start.toISOString().slice(0, 10), end_date: days[days.length - 1] + ' 23:59:59', outputsize: '400',
  }, now);
  const fetchedAt = new Date();
  return bars.filter(bar => requested.has(bar.tradingDate)).map(bar => ({
    tradingDate: new Date(bar.tradingDate + 'T00:00:00Z'),
    close: bar.close, adjustmentBasis: 'RAW', fetchedAt,
  }));
}
