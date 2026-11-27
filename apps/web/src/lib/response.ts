import { z } from 'zod';

export const timestamp = z.string().refine(value => Number.isFinite(Date.parse(value)));
export const decimal = z.string().regex(/^-?\d+(\.\d+)?$/);
export const unsignedDecimal = z.string().regex(/^\d+(\.\d+)?$/);
export const version = z.int().positive();
export const assetKey = z.object({ id: z.string(), symbol: z.string(), exchangeMic: z.string() });
export const listing = assetKey.extend({ name: z.string(), type: z.enum(['STOCK', 'ETF']) });

export function pageOf<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}

export function read<T>(schema: z.ZodType<T>, body: unknown, label: string): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new Error('Unexpected ' + label + ' response.');
  return result.data;
}
