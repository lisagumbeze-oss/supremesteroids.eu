import { Layers } from 'lucide-react';
import { formatMoney } from '@/lib/money';
import { VOLUME_TIERS, calculateVolumePricing } from '@/lib/volumeTiers';

export function VolumeTierSelector({
  unitPrice,
  quantity,
  onSelectQuantity,
  currency = 'EUR',
  compact = false,
}: {
  unitPrice: number;
  quantity: number;
  onSelectQuantity: (qty: number) => void;
  currency?: string;
  compact?: boolean;
}) {
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    return null;
  }

  const current = calculateVolumePricing(unitPrice, quantity);
  const cryptoEstimate = Math.round(current.finalTotal * 0.8 * 100) / 100;

  return (
    <div className={`rounded-xl border border-slate-200 bg-slate-50/60 ${compact ? 'p-3' : 'p-3.5'}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
          <Layers className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          Volume tiers
        </p>
        {current.tierPercent > 0 ? (
          <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-700">
            −{current.tierPercent}% active
          </span>
        ) : (
          <span className="text-[11px] text-slate-500">Save up to 15%</span>
        )}
      </div>

      <div className={`grid grid-cols-4 gap-1.5 ${compact ? '' : 'sm:gap-2'}`}>
        {VOLUME_TIERS.map((tier) => {
          const isActive =
            quantity >= tier.minQty && (tier.maxQty === null || quantity <= tier.maxQty);
          const preview = calculateVolumePricing(unitPrice, tier.packQty);
          return (
            <button
              key={tier.label}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectQuantity(tier.packQty)}
              className={`flex flex-col items-center rounded-lg border text-center transition-colors ${
                compact ? 'px-1.5 py-2' : 'px-2 py-2.5'
              } ${
                isActive
                  ? 'border-brand bg-white text-slate-900 ring-1 ring-brand/30'
                  : 'border-slate-200 bg-white/80 text-slate-700 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <span className={`${compact ? 'text-[11px]' : 'text-xs'} font-bold leading-tight`}>
                {tier.label}
              </span>
              <span
                className={`mt-1 font-mono tabular-nums ${compact ? 'text-[10px]' : 'text-[11px]'} ${
                  tier.discountPercent > 0 ? 'font-semibold text-emerald-700' : 'text-slate-500'
                }`}
              >
                {tier.discountPercent > 0 ? `−${tier.discountPercent}%` : 'Std.'}
              </span>
              <span className={`mt-0.5 font-mono tabular-nums text-slate-500 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
                {formatMoney(preview.discountedUnitPrice, currency)}/ea
              </span>
            </button>
          );
        })}
      </div>

      {quantity >= 2 ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200/80 pt-2 text-[11px]">
          <span className="text-slate-600">
            {quantity} units:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatMoney(current.finalTotal, currency)}
            </strong>{' '}
            <span className="font-mono tabular-nums text-emerald-700">
              (save {formatMoney(current.discountAmount, currency)})
            </span>
          </span>
          <span className="font-mono tabular-nums text-emerald-700">
            Crypto: {formatMoney(cryptoEstimate, currency)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
