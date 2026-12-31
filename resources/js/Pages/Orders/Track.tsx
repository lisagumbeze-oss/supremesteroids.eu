import { Link } from '@inertiajs/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { InfoPageChrome } from '@/components/content/InfoPageChrome';
import { ContactChannelButtons } from '@/components/ContactChannelIcons';
import { lookupGuestTrackingInFirestore } from '@/lib/firestoreStore';
import { csrfHeaders } from '@/lib/http';
import { formatMoney } from '@/lib/money';
import type { SeoProps } from '@/types';
import StorefrontLayout from '../../Layouts/StorefrontLayout';

type TrackedOrder = {
  order_number: string;
  placed_at: string;
  status: string;
  status_label: string;
  payment_status_label: string;
  payment_method_label: string | null;
  shipping_method: string;
  destination: string;
  currency: string;
  total_amount: string;
  items_count: number;
  items: Array<{
    name: string;
    sku: string;
    variant_name: string | null;
    quantity: number;
    line_total: string;
  }>;
  timeline: Array<{
    key: string;
    label: string;
    reached: boolean;
    at?: string | null;
  }>;
  tracking: {
    available: boolean;
    message: string;
    carrier: string | null;
    tracking_number: string | null;
    tracking_url: string | null;
    estimated_delivery: string | null;
  };
};

export default function OrdersTrack({
  initial_order_number = '',
  support_email = 'info@supremesteroids.eu',
  answer_capsule = null,
  seo,
}: {
  initial_order_number?: string;
  support_email?: string;
  answer_capsule?: string | null;
  seo?: SeoProps;
}) {
  const [orderNumber, setOrderNumber] = useState(initial_order_number);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedOrder = orderNumber.trim();
    const cleanedEmail = email.trim();

    if (!cleanedOrder || !cleanedEmail) {
      setErrorMsg('Please enter both your order number and checkout email address.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    try {
      // 1. Check persistent Firestore zero-PII SHA-256 tracking projection first (survives redeploys)
      const projected = await lookupGuestTrackingInFirestore(cleanedOrder, cleanedEmail).catch(() => null);
      if (projected) {
        const paid = projected.status === 'PAID' || projected.status === 'DISPATCHED' || projected.status === 'DELIVERED';
        const dispatched = projected.status === 'DISPATCHED' || projected.status === 'DELIVERED';
        setTracked({
          order_number: projected.orderNumber,
          placed_at: projected.placedAtIso,
          status: projected.status,
          status_label: projected.statusLabel,
          payment_status_label: projected.paymentStatusLabel,
          payment_method_label: projected.paymentMethodLabel,
          shipping_method: projected.shippingMethod,
          destination: projected.destination,
          currency: projected.currency,
          total_amount: projected.totalAmount,
          items_count: projected.itemsCount,
          items: projected.items.map((item) => ({
            name: item.name,
            sku: item.sku,
            variant_name: item.variantName,
            quantity: item.quantity,
            line_total: item.lineTotal,
          })),
          timeline: [
            { key: 'placed', label: 'Order placed', reached: true, at: projected.placedAtIso },
            { key: 'payment', label: 'Payment verification', reached: paid, at: null },
            { key: 'dispatched', label: 'Dispatched across EU', reached: dispatched, at: null },
          ],
          tracking: {
            available: Boolean(projected.trackingNumber),
            message: projected.trackingMessage,
            carrier: projected.trackingCarrier ?? null,
            tracking_number: projected.trackingNumber ?? null,
            tracking_url: projected.trackingUrl ?? null,
            estimated_delivery: projected.estimatedDelivery ?? null,
          },
        });
        return;
      }

      // 2. Fall back to active Express session/in-memory orders
      const response = await fetch('/api/track-order', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...csrfHeaders(),
        },
        body: JSON.stringify({
          order_number: cleanedOrder,
          email: cleanedEmail,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { order?: TrackedOrder; message?: string }
        | null;

      if (!response.ok || !payload?.order) {
        setTracked(null);
        setErrorMsg(
          payload?.message ||
            'We could not find an order matching those details. Please check your confirmation email and try again.',
        );
        return;
      }

      setTracked(payload.order);
    } catch {
      setTracked(null);
      setErrorMsg('Unable to check order status right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  const copyTrackingNumber = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTracking(true);
      window.setTimeout(() => setCopiedTracking(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return null;
    try {
      return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return null;
    }
  };

  return (
    <StorefrontLayout seo={seo}>
      <InfoPageChrome
        title="Track your order"
        activeHref="/track-order"
        badgeLabel="Guest Order Lookup"
        subtitle="Check payment verification, dispatch progress, and European courier tracking using your order number and email address—no account required."
        answerCapsule={answer_capsule}
      >
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="track-order-number"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Order number
              </label>
              <input
                id="track-order-number"
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. SS-10001"
                autoComplete="off"
                spellCheck={false}
                required
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>

            <div>
              <label
                htmlFor="track-order-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Checkout email
              </label>
              <input
                id="track-order-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Your order number (<span className="font-mono font-medium text-slate-700">SS-…</span>) is shown on your checkout confirmation screen and email receipt.
            </p>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Looking up…' : 'Track order'}
            </button>
          </div>
        </form>

        {errorMsg ? (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="min-w-0">
              <p>{errorMsg}</p>
              <a
                href={`mailto:${support_email}?subject=${encodeURIComponent(
                  orderNumber.trim() ? `Order Tracking Request: ${orderNumber.trim()}` : 'Order Tracking Request',
                )}`}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 underline hover:text-rose-950"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Contact {support_email}
              </a>
            </div>
          </div>
        ) : null}

        {tracked ? (
          <section aria-live="polite" className="mt-8 space-y-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Order status
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 className="font-mono text-lg font-bold tabular-nums text-slate-900">
                      {tracked.order_number}
                    </h2>
                    {formatDate(tracked.placed_at) ? (
                      <span className="text-xs text-slate-500">
                        Placed {formatDate(tracked.placed_at)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${
                    tracked.status === 'DISPATCHED' || tracked.status === 'DELIVERED'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-blue-50 text-brand'
                  }`}
                >
                  {tracked.status === 'DISPATCHED' || tracked.status === 'DELIVERED' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {tracked.status_label}
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <ol className="grid gap-4 sm:grid-cols-3" aria-label="Dispatch progress">
                  {tracked.timeline.map((step, index) => (
                    <li key={step.key} className="flex items-start gap-3 sm:flex-col sm:gap-2">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          step.reached
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        {step.reached ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <span>{index + 1}</span>
                        )}
                      </span>
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            step.reached ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="text-xs text-slate-500">
                          {step.at ? formatDate(step.at) : step.reached ? 'Completed' : 'Pending'}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          tracked.tracking.available
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        <Truck className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {tracked.tracking.available ? 'Courier tracking available' : 'Awaiting dispatch'}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                          {tracked.tracking.message}
                        </p>
                        {tracked.tracking.carrier ? (
                          <p className="mt-1 text-xs font-medium text-slate-700">
                            Carrier: {tracked.tracking.carrier}
                            {tracked.tracking.estimated_delivery
                              ? ` · Est. ${tracked.tracking.estimated_delivery}`
                              : ''}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {tracked.tracking.available && tracked.tracking.tracking_number ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-slate-900">
                          {tracked.tracking.tracking_number}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyTrackingNumber(tracked.tracking.tracking_number!)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand/40 hover:text-brand"
                        >
                          {copiedTracking ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy
                            </>
                          )}
                        </button>
                        {tracked.tracking.tracking_url ? (
                          <a
                            href={tracked.tracking.tracking_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Track parcel
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>

                <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Delivery destination
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">{tracked.destination}</dd>
                    <dd className="text-xs text-slate-500">{tracked.shipping_method}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Payment status
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">{tracked.payment_status_label}</dd>
                    {tracked.payment_method_label ? (
                      <dd className="text-xs text-slate-500">{tracked.payment_method_label}</dd>
                    ) : null}
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Order total
                    </dt>
                    <dd className="mt-1 font-mono font-bold tabular-nums text-slate-900">
                      {formatMoney(tracked.total_amount, tracked.currency)}
                    </dd>
                    <dd className="text-xs text-slate-500">
                      {tracked.items_count} {tracked.items_count === 1 ? 'item' : 'items'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 border-t border-slate-100 pt-5">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <Package className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    Items in this order
                  </h3>
                  <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/40">
                    {tracked.items.map((item, idx) => (
                      <li
                        key={`${item.sku}-${idx}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            Qty {item.quantity}
                            {item.variant_name ? ` · ${item.variant_name}` : ''}
                            {item.sku ? ` · SKU ${item.sku}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-700">
                          {formatMoney(item.line_total, tracked.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">Typical EU dispatch timeline</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Parcels are packed in plain, unbranded cartons and handed to our European courier partners within 24 hours of payment confirmation. Tracking becomes active as soon as the parcel leaves our Amsterdam hub.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">Have an account?</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Sign in to view your full order history, saved European delivery addresses, and payment receipts in one place.
              </p>
              <Link
                href="/login"
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                Sign in to your account
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs font-medium text-slate-500">Order tracking help</span>
                <ContactChannelButtons context="order" location="order" size="sm" />
              </div>
            </div>
          </div>
        )}
      </InfoPageChrome>
    </StorefrontLayout>
  );
}
