const decimal = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
  signDisplay: 'negative',
  useGrouping: false,
});

const signedDecimal = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
  useGrouping: false,
});

export function formatPortfolioNumber(value: string, signed = false): string {
  // API decimals are validated strings. Pass them directly to preserve precision before rounding.
  return (signed ? signedDecimal : decimal).format(value as `${number}`);
}
