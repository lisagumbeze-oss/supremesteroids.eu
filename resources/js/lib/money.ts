export function formatMoney(amount: string | number | null | undefined, currency = 'EUR'): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount ?? 0);
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(numeric) ? numeric : 0);
}
