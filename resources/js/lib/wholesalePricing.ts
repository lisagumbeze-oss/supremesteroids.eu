/**
 * Centralized Wholesale & Bulk Tier Pricing Engine (integer-cent math).
 * Single source of truth for /wholesale, product tier tables, and cart nudges.
 */

export interface WholesaleTier {
  id: string;
  label: string;
  minQty: number;
  maxQty: number | null;
  discountPercent: number;
  badge?: string;
}

export const WHOLESALE_MOQ = 6;

export const WHOLESALE_TIERS: WholesaleTier[] = [
  { id: 'retail', label: 'Retail', minQty: 1, maxQty: 5, discountPercent: 0 },
  { id: 'bulk1', label: 'Bulk 1', minQty: 6, maxQty: 11, discountPercent: 10 },
  { id: 'bulk2', label: 'Bulk 2', minQty: 12, maxQty: 24, discountPercent: 15, badge: 'Most popular' },
  { id: 'bulk3', label: 'Bulk 3', minQty: 25, maxQty: 49, discountPercent: 20 },
  { id: 'bulk4', label: 'Bulk 4', minQty: 50, maxQty: 99, discountPercent: 25 },
  { id: 'bulk5', label: 'Bulk 5', minQty: 100, maxQty: null, discountPercent: 30, badge: 'Best value' },
];

export const TOP_WHOLESALE_DISCOUNT = WHOLESALE_TIERS[WHOLESALE_TIERS.length - 1].discountPercent;

function toCents(amount: number): number {
  return Math.round((Number.isFinite(amount) ? amount : 0) * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function getTiers(): WholesaleTier[] {
  return WHOLESALE_TIERS;
}

export function getTierForQuantity(totalUnits: number): WholesaleTier {
  const qty = Math.max(0, Math.floor(Number.isFinite(totalUnits) ? totalUnits : 0));
  for (let i = WHOLESALE_TIERS.length - 1; i >= 0; i -= 1) {
    if (qty >= WHOLESALE_TIERS[i].minQty) {
      return WHOLESALE_TIERS[i];
    }
  }
  return WHOLESALE_TIERS[0];
}

export function getNextTier(totalUnits: number): { tier: WholesaleTier; unitsAway: number } | null {
  const qty = Math.max(0, Math.floor(Number.isFinite(totalUnits) ? totalUnits : 0));
  const next = WHOLESALE_TIERS.find((t) => t.minQty > qty && t.discountPercent > 0);
  if (!next) return null;
  return { tier: next, unitsAway: next.minQty - qty };
}

export function getUnitPrice(retailPrice: number, totalUnits: number): {
  retailUnit: number;
  discountedUnit: number;
  unitSavings: number;
  tier: WholesaleTier;
} {
  const tier = getTierForQuantity(totalUnits);
  const retailCents = toCents(retailPrice);
  const discountCents = Math.round((retailCents * tier.discountPercent) / 100);
  const discountedCents = Math.max(0, retailCents - discountCents);
  return {
    retailUnit: fromCents(retailCents),
    discountedUnit: fromCents(discountedCents),
    unitSavings: fromCents(retailCents - discountedCents),
    tier,
  };
}

export function getLineTotal(retailPrice: number, lineQty: number, totalOrderUnits?: number): {
  retailTotal: number;
  discountedTotal: number;
  savings: number;
  discountedUnit: number;
  tier: WholesaleTier;
} {
  const qty = Math.max(0, Math.floor(Number.isFinite(lineQty) ? lineQty : 0));
  const basisUnits = totalOrderUnits ?? qty;
  const tier = getTierForQuantity(basisUnits);
  const retailCents = toCents(retailPrice) * qty;
  const discountCents = Math.round((retailCents * tier.discountPercent) / 100);
  const discountedCents = Math.max(0, retailCents - discountCents);
  const unitCents = qty > 0 ? Math.round(discountedCents / qty) : toCents(retailPrice);

  return {
    retailTotal: fromCents(retailCents),
    discountedTotal: fromCents(discountedCents),
    savings: fromCents(retailCents - discountedCents),
    discountedUnit: fromCents(unitCents),
    tier,
  };
}
