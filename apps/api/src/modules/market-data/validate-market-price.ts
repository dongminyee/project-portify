export function validateMarketPrice(price: string): void {
  // Reject excess precision before PostgreSQL can round the price to its column scale.
  if (typeof price !== 'string' || !/^(0|[1-9][0-9]{0,19})(\.[0-9]{1,8})?$/.test(price) || !/[1-9]/.test(price)) {
    throw new RangeError('Expected a positive USD price with up to 20 integer and 8 fractional digits');
  }
}
