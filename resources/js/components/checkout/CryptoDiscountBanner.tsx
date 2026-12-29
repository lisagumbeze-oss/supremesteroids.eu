import { CheckCircle2, Coins, RotateCcw, Sparkles } from 'lucide-react';
import {
  CRYPTO_COINS,
  calculateCryptoDiscount,
  getCryptoCoinMeta,
  type CryptoCoinCode,
} from '@/lib/cryptoPreference';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

type CryptoDiscountBannerProps = {
  subtotal: number;
  shipping?: number | null;
  currency?: string;
  selectedCoin: CryptoCoinCode | null;
  onSelectCoin: (coin: CryptoCoinCode | null) => void;
  disabled?: boolean;
  compact?: boolean;
  allowReset?: boolean;
  className?: string;
};

export function CryptoDiscountBanner({
  subtotal,
  shipping,
  currency = 'EUR',
  selectedCoin,
  onSelectCoin,
  disabled = false,
  compact = false,
  allowReset = true,
  className = '',
}: CryptoDiscountBannerProps) {
  const { t } = useI18n();
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return null;
  }

  const activeCoin = getCryptoCoinMeta(selectedCoin);
  const { subtotal: cleanSubtotal, discount, discountedSubtotal } = calculateCryptoDiscount(subtotal);
  const hasShipping = typeof shipping === 'number' && Number.isFinite(shipping) && shipping >= 0;
  const discountedTotal = hasShipping
    ? Math.max(0, Math.round((discountedSubtotal + shipping) * 100) / 100)
    : discountedSubtotal;

  return (
    <div
      role="region"
      aria-label="Cryptocurrency 20% discount calculator"
      className={`rounded-xl border transition-colors ${
        activeCoin
          ? 'border-emerald-300 bg-emerald-50/80'
          : 'border-slate-200 bg-white'
      } ${compact ? 'p-3' : 'p-4 sm:p-5'} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-0.5 flex shrink-0 items-center justify-center rounded-lg ${
              compact ? 'h-7 w-7' : 'h-8 w-8'
            } ${
              activeCoin
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {activeCoin ? (
              <CheckCircle2 className={compact ? 'h-4 w-4' : 'h-4 w-4'} aria-hidden="true" />
            ) : (
              <Coins className={compact ? 'h-4 w-4' : 'h-4 w-4'} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p
                className={`font-bold leading-snug ${
                  compact ? 'text-xs' : 'text-sm'
                } ${activeCoin ? 'text-emerald-950' : 'text-slate-900'}`}
              >
                {activeCoin
                  ? t('crypto.activeTitle', { coin: activeCoin.name })
                  : t('crypto.inactiveTitle')}
              </p>
              {!activeCoin ? (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums text-emerald-700">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {t('crypto.save', { amount: formatMoney(discount, currency) })}
                </span>
              ) : null}
            </div>
            <p
              className={`mt-0.5 leading-relaxed ${
                compact ? 'text-[11px]' : 'text-xs'
              } ${activeCoin ? 'text-emerald-800/90' : 'text-slate-500'}`}
            >
              {activeCoin
                ? t('crypto.activeDesc', { symbol: activeCoin.symbol, network: activeCoin.network })
                : t('crypto.inactiveDesc')}
            </p>
          </div>
        </div>

        {activeCoin && allowReset ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectCoin(null)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 hover:text-emerald-950 disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            {compact ? t('crypto.reset') : t('crypto.standardPrice')}
          </button>
        ) : null}
      </div>

      <div
        role="group"
        aria-label="Choose cryptocurrency for 20% discount"
        className={`grid grid-cols-3 gap-2 ${compact ? 'mt-2.5' : 'mt-3.5'}`}
      >
        {CRYPTO_COINS.map((coin) => {
          const isSelected = activeCoin?.code === coin.code;
          return (
            <button
              key={coin.code}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelectCoin(isSelected && allowReset ? null : coin.code)}
              className={`flex flex-col items-center justify-center rounded-lg border text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                compact ? 'px-2 py-1.5' : 'px-3 py-2'
              } ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : activeCoin
                    ? 'border-emerald-200 bg-white text-emerald-950 hover:border-emerald-400 hover:bg-emerald-50'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-900'
              }`}
            >
              <span className={`${compact ? 'text-[11px]' : 'text-xs'} font-bold leading-tight`}>
                {coin.name}
              </span>
              <span
                className={`mt-0.5 font-mono text-[10px] leading-none ${
                  isSelected ? 'text-emerald-100' : 'text-slate-500'
                }`}
              >
                {coin.symbol} · −20%
              </span>
            </button>
          );
        })}
      </div>

      {activeCoin ? (
        <dl
          aria-live="polite"
          className={`space-y-1.5 border-t border-emerald-200/80 ${
            compact ? 'mt-2.5 pt-2.5 text-[11px]' : 'mt-3.5 pt-3 text-xs'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-900/80">
            <dt>{t('crypto.productSubtotal')}</dt>
            <dd className="font-mono tabular-nums">{formatMoney(cleanSubtotal, currency)}</dd>
          </div>
          <div className="flex items-center justify-between font-semibold text-emerald-800">
            <dt>{t('crypto.discountLine', { symbol: activeCoin.symbol })}</dt>
            <dd className="font-mono tabular-nums">−{formatMoney(discount, currency)}</dd>
          </div>
          {hasShipping ? (
            <div className="flex items-center justify-between text-emerald-900/80">
              <dt>{t('crypto.shipping')}</dt>
              <dd className="font-mono tabular-nums">
                {shipping === 0 ? t('shipping.free') : formatMoney(shipping, currency)}
              </dd>
            </div>
          ) : null}
          <div
            className={`flex items-center justify-between border-t border-emerald-200/70 pt-1.5 font-bold text-emerald-950 ${
              compact ? 'text-xs' : 'text-sm'
            }`}
          >
            <dt>
              {hasShipping
                ? t('crypto.totalWith', { symbol: activeCoin.symbol })
                : t('crypto.estimatedWith', { symbol: activeCoin.symbol })}
            </dt>
            <dd className="font-mono tabular-nums">{formatMoney(discountedTotal, currency)}</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}
