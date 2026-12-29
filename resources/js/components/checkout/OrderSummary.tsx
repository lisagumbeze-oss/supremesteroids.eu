import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

export type OrderSummaryItem = {
  product_name?: string;
  product_name_snapshot?: string;
  variant_name?: string | null;
  quantity: number;
  unit_price?: string;
  line_total: string;
  image_url?: string | null;
};

export type OrderSummaryTotals = {
  subtotal?: string;
  volume_discount?: string;
  discount?: string;
  discount_label?: string | null;
  shipping?: string;
  tax?: string;
  grand_total: string;
  currency?: string;
};

export function OrderSummary({
  items = [],
  totals,
  title,
}: {
  items?: OrderSummaryItem[];
  totals: OrderSummaryTotals;
  title?: string;
}) {
  const { t } = useI18n();
  const currency = totals.currency ?? 'EUR';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/70 p-5">
      <h2 className="text-lg font-semibold text-slate-900">{title ?? t('checkout.orderSummary')}</h2>
      <ul className="mt-4 space-y-3">
        {items.map((item, index) => {
          const name = item.product_name_snapshot ?? item.product_name ?? 'Item';
          return (
            <li key={`${name}-${index}`} className="flex gap-3 text-sm">
              {item.image_url ? (
                <img src={item.image_url} alt="" referrerPolicy="no-referrer" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
              ) : (
                <div className="h-14 w-14 shrink-0 rounded-lg bg-slate-100" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900">{name}</p>
                {item.variant_name ? <p className="text-slate-500">{item.variant_name}</p> : null}
                <p className="text-slate-500">
                  Qty {item.quantity}
                  {item.unit_price ? ` · ${formatMoney(item.unit_price, currency)} each` : ''}
                </p>
              </div>
              <p className="shrink-0 font-medium text-slate-800">{formatMoney(item.line_total, currency)}</p>
            </li>
          );
        })}
      </ul>
      <dl className="mt-6 space-y-2 text-sm">
        {totals.subtotal ? (
          <div className="flex justify-between text-slate-500">
            <dt>{t('checkout.subtotal')}</dt>
            <dd className="font-mono tabular-nums">{formatMoney(totals.subtotal, currency)}</dd>
          </div>
        ) : null}
        {totals.volume_discount && Number(totals.volume_discount) > 0 ? (
          <div className="flex justify-between text-xs font-medium text-emerald-700">
            <dt>{t('checkout.volumeIncluded')}</dt>
            <dd className="font-mono tabular-nums">
              {formatMoney(totals.volume_discount, currency)} {t('checkout.savedSuffix')}
            </dd>
          </div>
        ) : null}
        {totals.discount && Number(totals.discount) > 0 ? (
          <div className="flex justify-between font-medium text-emerald-700">
            <dt>{totals.discount_label || 'Discount'}</dt>
            <dd className="font-mono tabular-nums">−{formatMoney(totals.discount, currency)}</dd>
          </div>
        ) : null}
        {totals.shipping ? (
          <div className="flex justify-between text-slate-500">
            <dt>{t('checkout.shipping')}</dt>
            <dd className="font-mono tabular-nums">{formatMoney(totals.shipping, currency)}</dd>
          </div>
        ) : null}
        {totals.tax && totals.tax !== '0.00' ? (
          <div className="flex justify-between text-slate-500">
            <dt>{t('checkout.tax')}</dt>
            <dd className="font-mono tabular-nums">{formatMoney(totals.tax, currency)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-bold text-slate-900">
          <dt>{t('checkout.total')}</dt>
          <dd className="font-mono tabular-nums">{formatMoney(totals.grand_total, currency)}</dd>
        </div>
      </dl>
    </section>
  );
}
