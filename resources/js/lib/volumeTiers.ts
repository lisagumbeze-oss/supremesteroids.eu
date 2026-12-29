export type VolumeTier = {
  minQty: number;
  maxQty: number | null;
  discountPercent: number;
  label: string;
  packQty: number;
  badge?: string;
};

export const VOLUME_TIERS: VolumeTier[] = [
  { minQty: 1, maxQty: 1, discountPercent: 0, label: '1 unit', packQty: 1 },
  { minQty: 2, maxQty: 2, discountPercent: 5, label: '2 units', packQty: 2 },
  { minQty: 3, maxQty: 4, discountPercent: 10, label: '3–4 units', packQty: 3 },
  { minQty: 5, maxQty: null, discountPercent: 15, label: '5+ units', packQty: 5, badge: 'Best value' },
];

export function getVolumeTier(quantity: number): VolumeTier {
  const safeQty = Math.max(1, Math.floor(Number.isFinite(quantity) ? quantity : 1));
  for (let i = VOLUME_TIERS.length - 1; i >= 0; i -= 1) {
    if (safeQty >= VOLUME_TIERS[i].minQty) {
      return VOLUME_TIERS[i];
    }
  }
  return VOLUME_TIERS[0];
}

export function getNextVolumeTier(quantity: number): { minQty: number; discountPercent: number; unitsAway: number } | null {
  const safeQty = Math.max(1, Math.floor(Number.isFinite(quantity) ? quantity : 1));
  const next = VOLUME_TIERS.find((tier) => tier.minQty > safeQty && tier.discountPercent > 0);
  if (!next) {
    return null;
  }
  return {
    minQty: next.minQty,
    discountPercent: next.discountPercent,
    unitsAway: next.minQty - safeQty,
  };
}

export function calculateVolumePricing(unitPrice: number, quantity: number) {
  const safeUnit = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0;
  const safeQty = Math.max(1, Math.floor(Number.isFinite(quantity) ? quantity : 1));
  const tier = getVolumeTier(safeQty);
  const baseTotal = Math.round(safeUnit * safeQty * 100) / 100;
  const discountAmount = Math.round(baseTotal * (tier.discountPercent / 100) * 100) / 100;
  const finalTotal = Math.max(0, Math.round((baseTotal - discountAmount) * 100) / 100);
  const discountedUnitPrice = Math.round((finalTotal / safeQty) * 100) / 100;

  return {
    tier,
    nextTier: getNextVolumeTier(safeQty),
    unitPrice: safeUnit,
    discountedUnitPrice,
    baseTotal,
    discountAmount,
    finalTotal,
    tierPercent: tier.discountPercent,
  };
}
