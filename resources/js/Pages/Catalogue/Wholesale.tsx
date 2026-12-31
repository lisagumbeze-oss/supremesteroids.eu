import StorefrontLayout from '../../Layouts/StorefrontLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Mail,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Breadcrumbs } from '@/components/catalogue/Breadcrumbs';
import { ContactChannelButtons } from '@/components/ContactChannelIcons';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { publishCart } from '@/lib/cartApi';
import { formatMoney } from '@/lib/money';
import {
  getLineTotal,
  getNextTier,
  getTierForQuantity,
  getTiers,
  TOP_WHOLESALE_DISCOUNT,
  WHOLESALE_MOQ,
} from '@/lib/wholesalePricing';
import type { CartPayload, SeoProps } from '@/types';

interface WholesaleProduct {
  id: string;
  sku: string;
  name: string;
  slug: string;
  brand: string;
  category: string;
  category_slug: string;
  price: number;
  stock_qty: number;
  image_url: string | null;
}

interface WholesaleFaq {
  question: string;
  answer: string;
}

export default function WholesalePage({
  products = [],
  categories = [],
  restored_selection = [],
  resume_notice = null,
  faqs = [],
  free_shipping_threshold = 351,
  structured_data = [],
  seo,
}: {
  products?: WholesaleProduct[];
  categories?: Array<{ id: string; name: string; slug: string }>;
  restored_selection?: Array<{ id: string; qty: number }>;
  resume_notice?: string | null;
  faqs?: WholesaleFaq[];
  free_shipping_threshold?: number;
  structured_data?: Array<Record<string, unknown>>;
  seo?: SeoProps;
}) {
  const page = usePage<{ auth?: { user?: { name?: string; email?: string } | null } }>();
  const tiers = getTiers();

  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const item of restored_selection) {
      if (item.id && item.qty > 0) initial[item.id] = item.qty;
    }
    return initial;
  });

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [onlySelected, setOnlySelected] = useState(false);

  // Buyer details for Proforma Invoice
  const [buyerOpen, setBuyerOpen] = useState(false);
  const [buyer, setBuyer] = useState({
    name: page.props.auth?.user?.name ?? '',
    company: '',
    email: page.props.auth?.user?.email ?? '',
    phone: '',
    vat: '',
    po: '',
    notes: '',
  });

  // Action states
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(resume_notice);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Email Invoice Dialog
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({
    email: page.props.auth?.user?.email ?? '',
    name: page.props.auth?.user?.name ?? '',
    note: '',
    copy_to_store: false,
    website: '', // honeypot
  });
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Large-order Inquiry form
  const [inquiryForm, setInquiryForm] = useState({
    name: page.props.auth?.user?.name ?? '',
    email: page.props.auth?.user?.email ?? '',
    phone: '',
    product_interest: '',
    estimated_quantity: '500+',
    message: '',
    website: '', // honeypot
  });
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const selectedItems = useMemo(() => {
    const out: Array<{ product: WholesaleProduct; qty: number }> = [];
    for (const p of products) {
      const q = quantities[p.id] ?? 0;
      if (q > 0) out.push({ product: p, qty: q });
    }
    return out;
  }, [products, quantities]);

  const totalUnits = useMemo(() => selectedItems.reduce((sum, item) => sum + item.qty, 0), [selectedItems]);
  const activeTier = useMemo(() => getTierForQuantity(totalUnits), [totalUnits]);
  const nextTier = useMemo(() => getNextTier(totalUnits), [totalUnits]);

  const orderTotals = useMemo(() => {
    let retail = 0;
    let discounted = 0;
    for (const { product, qty } of selectedItems) {
      const calc = getLineTotal(product.price, qty, totalUnits);
      retail += calc.retailTotal;
      discounted += calc.discountedTotal;
    }
    const savings = Math.max(0, Math.round((retail - discounted) * 100) / 100);
    return {
      retail: Math.round(retail * 100) / 100,
      discounted: Math.round(discounted * 100) / 100,
      savings,
    };
  }, [selectedItems, totalUnits]);

  const meetsMoq = totalUnits >= WHOLESALE_MOQ;
  const freeShippingQualified = orderTotals.discounted >= free_shipping_threshold || totalUnits >= 25;

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (onlySelected && !(quantities[p.id] > 0)) return false;
        if (selectedCategory && p.category_slug !== selectedCategory) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [products, search, selectedCategory, onlySelected, quantities]);

  const setQty = (productId: string, raw: number, maxStock: number) => {
    const safe = Math.max(0, Math.min(Math.max(maxStock, 500), Math.floor(Number.isFinite(raw) ? raw : 0)));
    setQuantities((prev) => {
      if (safe <= 0) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      return { ...prev, [productId]: safe };
    });
  };

  const payloadItems = () => selectedItems.map(({ product, qty }) => ({ product_id: product.id, quantity: qty }));

  const handleCheckout = async () => {
    if (selectedItems.length === 0) return;
    setCheckoutBusy(true);
    setStatusError(null);
    try {
      const res = await fetch('/cart/bulk-add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: payloadItems() }),
      });
      const data = (await res.json()) as { ok?: boolean; cart?: CartPayload; message?: string };
      if (!res.ok || !data.ok) {
        setStatusError(data.message || 'Could not add items to checkout.');
        setCheckoutBusy(false);
        return;
      }
      if (data.cart) publishCart(data.cart);
      router.visit('/checkout');
    } catch {
      setStatusError('Network error while adding bulk items to cart.');
      setCheckoutBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!meetsMoq) return;
    setPdfBusy(true);
    setStatusError(null);
    setStatusMessage('Generating server-verified PDF proforma invoice…');
    try {
      const res = await fetch('/api/wholesale/invoice/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: payloadItems(), buyer }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        setStatusError(err.message || 'Could not generate PDF invoice.');
        setStatusMessage(null);
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get('Content-Disposition') || '';
      const match = cd.match(/filename="([^"]+)"/);
      const filename = match?.[1] || 'Proforma-Invoice-SupremeSteroidsEU.pdf';
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
      setStatusMessage(`Downloaded ${filename}.`);
    } catch {
      setStatusError('Could not download PDF invoice. Please try again.');
      setStatusMessage(null);
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadCsv = async () => {
    if (!meetsMoq) return;
    setStatusError(null);
    try {
      const res = await fetch('/api/wholesale/invoice/csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: payloadItems() }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `Wholesale-Order-SupremeSteroidsEU-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
    } catch {
      setStatusError('Could not export CSV.');
    }
  };

  const handleEmailInvoiceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEmailBusy(true);
    setEmailFeedback(null);
    try {
      const res = await fetch('/api/wholesale/invoice/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...emailForm,
          items: payloadItems(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setEmailFeedback({ type: 'error', text: data.message || 'Could not send invoice.' });
      } else {
        setEmailFeedback({ type: 'success', text: data.message || `Invoice sent to ${emailForm.email}.` });
      }
    } catch {
      setEmailFeedback({ type: 'error', text: 'Network error while sending invoice.' });
    } finally {
      setEmailBusy(false);
    }
  };

  const handleInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInquiryBusy(true);
    setInquiryFeedback(null);
    try {
      const res = await fetch('/api/wholesale/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(inquiryForm),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setInquiryFeedback({ type: 'error', text: data.message || 'Could not submit inquiry.' });
      } else {
        setInquiryFeedback({ type: 'success', text: data.message || 'Inquiry submitted.' });
        setInquiryForm((prev) => ({ ...prev, product_interest: '', message: '' }));
      }
    } catch {
      setInquiryFeedback({ type: 'error', text: 'Network error while submitting inquiry.' });
    } finally {
      setInquiryBusy(false);
    }
  };

  return (
    <StorefrontLayout seo={seo}>
      <Head>
        {structured_data.map((schema, i) => (
          <script key={i} type="application/ld+json">
            {JSON.stringify(schema)}
          </script>
        ))}
      </Head>

      <Breadcrumbs
        items={[
          { name: 'Home', url: '/' },
          { name: 'Wholesale & Bulk Orders', url: '/wholesale' },
        ]}
      />

      {/* 1. Hero */}
      <section className="rounded-3xl bg-[#070a18] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-200">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            Public EU Bulk Pricing · Mix &amp; Match
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
            Wholesale &amp; Bulk Orders
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
            Order {WHOLESALE_MOQ}+ units across any in-stock oral, injectable, peptide, SARM, or PCT line and save up to{' '}
            <strong className="text-white">{TOP_WHOLESALE_DISCOUNT}% per unit</strong> automatically in EUR — no trade approval required. Download a server-verified PDF proforma invoice before checkout.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#bulk-builder"
              className="motion-press inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Build bulk order <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href="#large-orders"
              className="motion-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Ask about 500+ units
            </a>
          </div>
        </div>
      </section>

      {/* 2. Tier Pricing Ladder */}
      <section aria-labelledby="tiers-heading" data-animate="fade-up" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Automatic Volume Ladder</p>
            <h2 id="tiers-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Mix &amp; Match Bulk Pricing Tiers
            </h2>
          </div>
          <p className="text-xs text-slate-500">All eligible units in your order count together toward your tier.</p>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {tiers.map((tier) => {
            const isActive = totalUnits >= tier.minQty && (tier.maxQty === null || totalUnits <= tier.maxQty) && totalUnits > 0;
            const exampleRetail = 50;
            const exampleUnit = Math.round(exampleRetail * (1 - tier.discountPercent / 100) * 100) / 100;
            const exampleOrderSavings = Math.round((exampleRetail - exampleUnit) * tier.minQty * 100) / 100;
            return (
              <div
                key={tier.id}
                className={`relative flex flex-col rounded-xl border p-4 transition-colors ${
                  isActive
                    ? 'border-brand bg-blue-50/70 ring-2 ring-brand/20'
                    : tier.badge
                      ? 'border-blue-200 bg-white'
                      : 'border-slate-200 bg-white'
                }`}
              >
                {tier.badge ? (
                  <span className="mb-2 inline-flex w-fit rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    {tier.badge}
                  </span>
                ) : null}
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{tier.label}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {tier.maxQty ? `${tier.minQty}–${tier.maxQty}` : `${tier.minQty}+`} units
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-brand">
                  {tier.discountPercent > 0 ? `${tier.discountPercent}% off` : 'Standard'}
                </p>
                <p className="mt-auto pt-3 text-[11px] leading-snug text-slate-500">
                  e.g. €50 item → <strong className="text-slate-800">{formatMoney(exampleUnit, 'EUR')}</strong>/unit
                  {exampleOrderSavings > 0 ? ` (save ${formatMoney(exampleOrderSavings, 'EUR')}+)` : ''}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. How It Works */}
      <section data-animate="fade-up" className="mt-12 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { step: '01', title: 'Choose products', desc: 'Search across 466 EU catalogue products and mix any brands or categories.' },
          { step: '02', title: 'Set quantities', desc: 'Enter 6+ total units to unlock 10%–30% off every line automatically.' },
          { step: '03', title: 'Invoice or checkout', desc: 'Download a PDF proforma invoice, email it, or proceed directly to checkout.' },
          { step: '04', title: 'Tracked EU dispatch', desc: 'Free tracked EU delivery on orders of 25+ units or €351.00+.' },
        ].map((item) => (
          <div key={item.step} className="border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
            <p className="font-mono text-xs font-bold text-brand">{item.step}</p>
            <h3 className="mt-1 text-sm font-bold text-slate-900">{item.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
          </div>
        ))}
      </section>

      {/* 4. Bulk Order Builder + Order Summary */}
      <section id="bulk-builder" aria-labelledby="builder-heading" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Interactive Builder</p>
            <h2 id="builder-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Bulk Order Builder &amp; Proforma Invoice
            </h2>
          </div>
          {totalUnits > 0 ? (
            <button
              type="button"
              onClick={() => setQuantities({})}
              className="text-xs font-semibold text-slate-500 hover:text-rose-600"
            >
              Clear selection ({totalUnits} units)
            </button>
          ) : null}
        </div>

        {statusMessage ? (
          <div role="status" aria-live="polite" className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            {statusMessage}
          </div>
        ) : null}
        {statusError ? (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {statusError}
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Searchable Product Table */}
          <div className="lg:col-span-8">
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by product name, SKU, or brand (e.g. Anavar, Pharmaqo, Test E)…"
                  aria-label="Search wholesale products"
                  className="field pl-9 text-sm"
                />
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter by category"
                className="field text-sm sm:w-48"
              >
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={onlySelected}
                  onChange={(e) => setOnlySelected(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand"
                />
                Selected ({selectedItems.length})
              </label>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-100">
                {visibleProducts.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">No matching products found.</p>
                ) : (
                  visibleProducts.map((prod) => {
                    const qty = quantities[prod.id] ?? 0;
                    const calc = getLineTotal(prod.price, Math.max(qty, 1), Math.max(totalUnits, qty));
                    return (
                      <div
                        key={prod.id}
                        className={`flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                          qty > 0 ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
                            {prod.image_url ? (
                              <img
                                src={prod.image_url}
                                alt=""
                                width={48}
                                height={48}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-contain p-1"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/product/${prod.slug}`}
                              className="line-clamp-1 text-sm font-semibold text-slate-900 hover:text-brand"
                            >
                              {prod.name}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {prod.brand} · <span className="font-mono">{prod.sku}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <div className="text-right">
                            <p className="font-mono text-sm font-bold text-slate-900">
                              {formatMoney(qty > 0 ? calc.discountedUnit : prod.price, 'EUR')}
                            </p>
                            {qty > 0 && activeTier.discountPercent > 0 ? (
                              <p className="font-mono text-[11px] text-emerald-700">
                                Line: {formatMoney(calc.discountedTotal, 'EUR')}
                              </p>
                            ) : (
                              <p className="text-[11px] text-slate-400">per unit</p>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setQty(prod.id, qty - 1, prod.stock_qty)}
                              aria-label={`Decrease quantity for ${prod.name}`}
                              className="motion-press flex h-10 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={Math.max(prod.stock_qty, 500)}
                              step={1}
                              value={qty === 0 ? '' : qty}
                              placeholder="0"
                              aria-label={`Quantity for ${prod.name}`}
                              onChange={(e) => setQty(prod.id, Number(e.target.value), prod.stock_qty)}
                              className="h-10 w-16 rounded-lg border border-slate-200 bg-white text-center font-mono text-sm font-semibold text-slate-900 focus:border-brand focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setQty(prod.id, qty + 1, prod.stock_qty)}
                              aria-label={`Increase quantity for ${prod.name}`}
                              className="motion-press flex h-10 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right: Sticky Running Order Summary + Checkout & Invoice Actions */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Bulk Order Summary</h3>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-bold text-brand">
                  {totalUnits} {totalUnits === 1 ? 'unit' : 'units'}
                </span>
              </div>

              {nextTier ? (
                <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-blue-900" aria-live="polite">
                  Add <strong>{nextTier.unitsAway}</strong> more {nextTier.unitsAway === 1 ? 'unit' : 'units'} to unlock{' '}
                  <strong>
                    {nextTier.tier.label} ({nextTier.tier.discountPercent}% off)
                  </strong>
                  .
                </div>
              ) : totalUnits >= 100 ? (
                <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  Maximum tier unlocked: Bulk 5 ({TOP_WHOLESALE_DISCOUNT}% off every unit).
                </div>
              ) : null}

              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <dt>Active tier</dt>
                  <dd className="font-semibold text-slate-900">
                    {activeTier.label} {activeTier.discountPercent > 0 ? `(−${activeTier.discountPercent}%)` : ''}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Retail subtotal</dt>
                  <dd className="font-mono">{formatMoney(orderTotals.retail, 'EUR')}</dd>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <dt>Bulk savings</dt>
                  <dd className="font-mono font-semibold">−{formatMoney(orderTotals.savings, 'EUR')}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>EU shipping</dt>
                  <dd className="text-xs font-medium text-slate-800">
                    {freeShippingQualified ? 'Free tracked EU delivery' : 'Calculated at checkout'}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
                  <dt>Estimated total</dt>
                  <dd className="font-mono">{formatMoney(orderTotals.discounted, 'EUR')}</dd>
                </div>
              </dl>

              {/* Optional buyer details for Proforma Invoice */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setBuyerOpen((v) => !v)}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  {buyerOpen ? 'Hide buyer invoice details' : '+ Add company / VAT / PO details to invoice (optional)'}
                </button>
                {buyerOpen ? (
                  <div className="mt-3 space-y-2">
                    <input
                      type="text"
                      placeholder="Company name"
                      value={buyer.company}
                      onChange={(e) => setBuyer({ ...buyer, company: e.target.value })}
                      className="field text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Contact name"
                      value={buyer.name}
                      onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                      className="field text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="VAT / Tax ID"
                        value={buyer.vat}
                        onChange={(e) => setBuyer({ ...buyer, vat: e.target.value })}
                        className="field text-xs"
                      />
                      <input
                        type="text"
                        placeholder="PO number"
                        value={buyer.po}
                        onChange={(e) => setBuyer({ ...buyer, po: e.target.value })}
                        className="field text-xs"
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Three primary/secondary actions in required order */}
              <div className="mt-5 space-y-2.5">
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full gap-2"
                  disabled={selectedItems.length === 0 || checkoutBusy}
                  isLoading={checkoutBusy}
                  onClick={handleCheckout}
                >
                  <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                  Checkout
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  className="w-full gap-2"
                  disabled={!meetsMoq || pdfBusy}
                  isLoading={pdfBusy}
                  onClick={handleDownloadPdf}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download your invoice
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  className="w-full gap-2"
                  disabled={!meetsMoq}
                  onClick={() => {
                    setEmailFeedback(null);
                    setEmailModalOpen(true);
                  }}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Send invoice by email
                </Button>

                {meetsMoq ? (
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="flex w-full items-center justify-center gap-1.5 pt-1 text-xs font-medium text-slate-500 hover:text-brand"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                    Export items as CSV / Excel
                  </button>
                ) : (
                  <p className="pt-1 text-center text-[11px] text-slate-500">
                    Select at least {WHOLESALE_MOQ} units to create a proforma invoice.
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs font-medium text-slate-500">Chat with trade desk</span>
                  <ContactChannelButtons
                    context="wholesale"
                    location="wholesale"
                    wholesaleItems={selectedItems.map(({ product, qty }) => ({ id: product.id, quantity: qty }))}
                    size="sm"
                  />
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* 5. Trust & Trade Overview (SEO editorial copy) */}
      <section data-animate="fade-up" className="mt-16 grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">European Bulk Fulfilment</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            How Supreme Steroids EU Wholesale Pricing Works
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Our European wholesale programme is built for gyms, coaches, independent resellers, and repeat buyers who want transparent EUR pricing without waiting for manual trade-account approval. Every in-stock product across Pharmaqo Labs, Proper Labs, Hemi Pharma, Deus Medical, Intex Pharma, Syncom Labs, and Beligas Pharmaceuticals qualifies for mix-and-match tier counting.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Once your combined basket reaches {WHOLESALE_MOQ} units, every line automatically drops by 10% (Bulk 1), scaling through 15% at 12+ units, 20% at 25+ units, 25% at 50+ units, and up to 30% off at 100+ units. Need internal sign-off or a written record before paying? Generate a server-verified PDF Proforma Invoice containing only your selected SKUs, exact EUR tier prices, and a 7-day resume link.
          </p>
        </div>
        <div className="space-y-3 border-t border-slate-100 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          {[
            { icon: ShieldCheck, title: 'Batch-Verifiable Sealed Stock', body: 'Original manufacturer-sealed cartons with lot codes verifiable on our Lab Tests page.' },
            { icon: Truck, title: 'Discreet Tracked EU Dispatch', body: 'Reinforced, unbranded cartons shipped from our Amsterdam hub with end-to-end tracking.' },
            { icon: CheckCircle2, title: 'Existing SEPA & Crypto Checkout', body: 'Checkout seamlessly via SEPA bank transfer (€117.00+) or BTC, ETH, and USDT.' },
          ].map((b) => (
            <div key={b.title} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <b.icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">{b.title}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{b.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Large-Order Inquiry Form */}
      <section id="large-orders" data-animate="fade-up" className="mt-14 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Need 500+ Units or Custom European Distribution?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Submit your target SKUs and quantities below for custom pallet/multi-carton dispatch terms.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-1.5">
            <span className="text-xs font-medium text-slate-600">Direct trade desk</span>
            <ContactChannelButtons
              context="wholesale"
              location="wholesale"
              wholesaleItems={selectedItems.map(({ product, qty }) => ({ id: product.id, quantity: qty }))}
              size="sm"
            />
          </div>
        </div>

        <form onSubmit={handleInquirySubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={inquiryForm.website}
            onChange={(e) => setInquiryForm({ ...inquiryForm, website: e.target.value })}
            className="hidden"
            aria-hidden="true"
          />
          <input
            type="text"
            required
            placeholder="Your name *"
            value={inquiryForm.name}
            onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
            className="field text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email address *"
            value={inquiryForm.email}
            onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
            className="field text-sm"
          />
          <input
            type="text"
            placeholder="Phone / Telegram (optional)"
            value={inquiryForm.phone}
            onChange={(e) => setInquiryForm({ ...inquiryForm, phone: e.target.value })}
            className="field text-sm"
          />
          <input
            type="text"
            placeholder="Estimated quantity (e.g. 500 units)"
            value={inquiryForm.estimated_quantity}
            onChange={(e) => setInquiryForm({ ...inquiryForm, estimated_quantity: e.target.value })}
            className="field text-sm"
          />
          <input
            type="text"
            placeholder="Products / brands of interest"
            value={inquiryForm.product_interest}
            onChange={(e) => setInquiryForm({ ...inquiryForm, product_interest: e.target.value })}
            className="field text-sm sm:col-span-2"
          />
          <textarea
            required
            rows={3}
            placeholder="Order requirements, destination EU country, and preferred timeline *"
            value={inquiryForm.message}
            onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
            className="field text-sm sm:col-span-2"
          />
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <Button type="submit" variant="primary" isLoading={inquiryBusy} disabled={inquiryBusy}>
              Send wholesale inquiry
            </Button>
            {inquiryFeedback ? (
              <p className={`text-sm ${inquiryFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'}`} role="status">
                {inquiryFeedback.text}
              </p>
            ) : null}
          </div>
        </form>
      </section>

      {/* 7. Wholesale FAQ */}
      {faqs.length > 0 ? (
        <section aria-labelledby="wholesale-faq-heading" data-animate="fade-up" className="mt-14">
          <h2 id="wholesale-faq-heading" className="border-b border-slate-200 pb-4 text-2xl font-bold text-slate-900">
            Wholesale &amp; Bulk Ordering FAQ
          </h2>
          <div className="mt-2 divide-y divide-slate-200 border-b border-slate-200">
            {faqs.map((item) => (
              <details key={item.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 hover:text-brand">
                  <span>{item.question}</span>
                  <Plus className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-45 group-open:text-brand" aria-hidden="true" />
                </summary>
                <p className="motion-faq-body mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {/* Email Proforma Invoice Dialog */}
      <Dialog open={emailModalOpen} title="Send Proforma Invoice by Email" onClose={() => setEmailModalOpen(false)} size="md">
        <form onSubmit={handleEmailInvoiceSubmit} className="space-y-4">
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={emailForm.website}
            onChange={(e) => setEmailForm({ ...emailForm, website: e.target.value })}
            className="hidden"
            aria-hidden="true"
          />
          <p className="text-xs leading-relaxed text-slate-600">
            We will generate a server-verified Proforma Invoice for your {totalUnits} selected units (total{' '}
            <strong>{formatMoney(orderTotals.discounted, 'EUR')}</strong>) with a 7-day resume link.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="inv-email">
              Email address *
            </label>
            <input
              id="inv-email"
              type="email"
              required
              value={emailForm.email}
              onChange={(e) => setEmailForm({ ...emailForm, email: e.target.value })}
              placeholder="you@company.eu"
              className="field text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="inv-name">
              Name (optional)
            </label>
            <input
              id="inv-name"
              type="text"
              value={emailForm.name}
              onChange={(e) => setEmailForm({ ...emailForm, name: e.target.value })}
              className="field text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="inv-note">
              Order note / PO reference (optional)
            </label>
            <textarea
              id="inv-note"
              rows={2}
              value={emailForm.note}
              onChange={(e) => setEmailForm({ ...emailForm, note: e.target.value })}
              className="field text-sm"
            />
          </div>
          <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={emailForm.copy_to_store}
              onChange={(e) => setEmailForm({ ...emailForm, copy_to_store: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand"
            />
            <span>Send a copy of this request to Supreme Steroids EU so our trade desk can assist with this order.</span>
          </label>
          {emailFeedback ? (
            <p
              role="status"
              aria-live="polite"
              className={`rounded-lg px-3 py-2 text-xs ${
                emailFeedback.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
              }`}
            >
              {emailFeedback.text}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setEmailModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={emailBusy} disabled={emailBusy}>
              Send invoice
            </Button>
          </div>
        </form>
      </Dialog>
    </StorefrontLayout>
  );
}
