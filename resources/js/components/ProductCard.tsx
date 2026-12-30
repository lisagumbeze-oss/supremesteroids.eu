import { Link, router, usePage } from '@inertiajs/react';
import { Bell, Eye, GitCompare } from 'lucide-react';
import { useEffect, useState, type MouseEvent } from 'react';
import { BackInStockAlert } from '@/components/catalogue/BackInStockAlert';
import { QuickView } from '@/components/catalogue/QuickView';
import { ContactChannelButtons } from '@/components/ContactChannelIcons';
import { useCart } from '@/hooks/useCart';
import { addCartItem, getCartOverride, optimisticAddToCart } from '@/lib/cartApi';
import { formatMoney } from '@/lib/money';
import { readCompareIds, toggleCompareId } from '@/lib/compare';
import type { ProductCard as ProductCardType, ProductDetail, ProductVariant } from '@/types';

function ImagePlaceholder({ label = 'Image unavailable' }: { label?: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-50 text-slate-400">
      <svg className="h-9 w-9 opacity-50" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="8.5" cy="10" r="1.5" fill="currentColor" />
        <path d="M4 16l4.5-4.5L12 15l3-3 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[11px] font-medium">{label}</span>
    </div>
  );
}

function productInstantProps(product: ProductCardType) {
  return {
    instant: true,
    component: 'Catalogue/Show',
    pageProps: (_current: Record<string, unknown>, shared: Record<string, unknown>) => ({
      ...shared,
      product: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        image_url: product.image_url,
        image_alt: product.image_alt,
        pricing: product.pricing,
        stock: product.stock,
        is_purchasable: product.is_purchasable,
        badges: product.badges,
        short_description: product.short_description,
        images: product.image_url
          ? [{ id: 'preview', url: product.image_url, alt_text: product.image_alt || product.name, is_primary: true }]
          : [],
        variants: [],
        breadcrumbs: [
          { name: 'Shop', url: '/shop' },
          { name: product.name, url: `/product/${product.slug}` },
        ],
      },
      preview: false,
    }),
  };
}

function productShowLinkProps(product: ProductCardType) {
  return {
    href: `/product/${product.slug}`,
    prefetch: 'hover' as const,
    cacheFor: '1m',
    ...productInstantProps(product),
  };
}

export function ProductCard({ product }: { product: ProductCardType }) {
  const page = usePage<{ auth?: { user?: { email?: string } | null } }>();
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [variantPicker, setVariantPicker] = useState<ProductVariant[] | null>(null);
  const [comparing, setComparing] = useState(false);
  const currency = product.pricing?.currency ?? 'EUR';
  const showLabNote = Boolean(product.lab_verification_reference)
    || (product.badges ?? []).some((badge) => badge.code === 'VERIFIED_DOCUMENTATION');
  const kicker = product.brand || product.category || (showLabNote ? 'Lab Verified' : 'Catalogue');

  useEffect(() => {
    setImageFailed(false);
  }, [product.id, product.image_url]);

  useEffect(() => {
    const sync = () => setComparing(readCompareIds().includes(product.id));
    sync();
    window.addEventListener('ss:compare', sync);
    return () => window.removeEventListener('ss:compare', sync);
  }, [product.id]);

  const postCart = (variantId?: string, variantName?: string | null) => {
    setError(null);
    optimisticAddToCart(getCartOverride() ?? cart, {
      product_id: product.id,
      product_name: product.name,
      product_slug: product.slug,
      product_sku: product.sku,
      variant_id: variantId ?? null,
      variant_name: variantName ?? null,
      unit_price: product.pricing?.effective_price ?? '0.00',
      quantity: 1,
      image_url: product.image_url ?? null,
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
    window.dispatchEvent(new CustomEvent('ss:open-cart'));

    void addCartItem({
      product_id: product.id,
      product_variant_id: variantId || null,
      quantity: 1,
    }).catch(() => {
      setError('Could not add item. Stock is confirmed on the server.');
    });
  };

  const addToCart = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!product.is_purchasable) return;
    if (!product.has_variants) {
      postCart();
      return;
    }

    setError(null);
    try {
      const response = await fetch(`/product/${product.slug}/quick-view`);
      if (!response.ok) throw new Error('unavailable');
      const payload = (await response.json()) as { product: ProductDetail };
      const purchasable = (payload.product.variants ?? []).filter((variant) => variant.is_purchasable);
      if (purchasable.length === 1) {
        postCart(purchasable[0].id, purchasable[0].name);
        return;
      }
      if (purchasable.length > 1) {
        setVariantPicker(purchasable);
        return;
      }
      setError('No purchasable option is available.');
    } catch {
      setError('This item is unavailable.');
    }
  };

  const openProduct = () => {
    router.visit(`/product/${product.slug}`, {
      ...productInstantProps(product),
      preserveScroll: false,
    });
  };

  const prefetchProduct = () => {
    try {
      router.prefetch(`/product/${product.slug}`, {}, { cacheFor: 60000 });
    } catch {
      // Ignore
    }
  };

  return (
    <article
      className="motion-card group flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left hover:border-brand/40"
      onMouseEnter={prefetchProduct}
    >
      <div className="relative shrink-0 overflow-hidden border-b border-slate-100 bg-slate-50/70">
        <Link {...productShowLinkProps(product)} className="relative block aspect-square p-4">
          {product.image_url && !imageFailed ? (
            <img
              src={product.image_url}
              alt={product.image_alt || product.name}
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <ImagePlaceholder label={product.image_url ? 'Image unavailable' : 'No image'} />
          )}
        </Link>

        <div className="absolute right-2.5 top-2.5 z-10 flex flex-col gap-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setQuickViewOpen(true);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-600 shadow-xs transition-colors hover:border-brand/40 hover:text-brand"
            aria-label={`Quick view ${product.name}`}
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setComparing(toggleCompareId(product.id).includes(product.id));
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border bg-white/95 shadow-xs transition-colors ${
              comparing ? 'border-brand text-brand' : 'border-slate-200 text-slate-600 hover:border-brand/40 hover:text-brand'
            }`}
            aria-label={comparing ? 'Remove from comparison' : 'Add to comparison'}
            aria-pressed={comparing}
          >
            <GitCompare className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        className="flex flex-1 cursor-pointer flex-col p-3.5 sm:p-4"
        onClick={openProduct}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openProduct();
          }
        }}
        role="link"
        tabIndex={0}
        aria-label={`View ${product.name}`}
      >
        <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          {kicker}
          {showLabNote && kicker !== 'Lab Verified' ? ' · Lab Tested' : ''}
        </p>

        <h3 className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 text-slate-900">
          <Link {...productShowLinkProps(product)} className="hover:text-brand" onClick={(event) => event.stopPropagation()}>
            {product.name}
          </Link>
        </h3>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {product.pricing ? (
            <>
              <span className="font-mono text-base font-semibold tabular-nums text-slate-900">
                {formatMoney(product.pricing.effective_price, currency)}
              </span>
              {product.pricing.is_on_sale ? (
                <del className="font-mono text-xs tabular-nums text-slate-400">
                  {formatMoney(product.pricing.base_price, currency)}
                </del>
              ) : null}
              {product.pricing.discount_percent ? (
                <span className="text-[11px] font-semibold text-brand">
                  -{product.pricing.discount_percent}%
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-sm text-slate-500">Unavailable</span>
          )}
        </div>

        <p className={`mt-1.5 text-[11px] font-medium ${product.is_purchasable ? 'text-emerald-700' : 'text-slate-400'}`}>
          {product.stock?.label ?? (product.is_purchasable ? 'In stock' : 'Out of stock')}
        </p>
        {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : null}

        <div className="mt-auto space-y-2 pt-3.5">
          {product.is_purchasable ? (
            <button
              type="button"
              onClick={addToCart}
              className="flex h-10 w-full items-center justify-center rounded-lg bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1"
            >
              {added ? 'Added to basket' : product.has_variants ? 'Choose option' : 'Add to cart'}
            </button>
          ) : (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setAlertOpen((open) => !open);
              }}
              aria-expanded={alertOpen}
              className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 ${
                alertOpen
                  ? 'border-brand bg-blue-50 text-brand'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-brand hover:text-brand'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              {alertOpen ? 'Close alert form' : 'Notify me'}
            </button>
          )}
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] font-medium text-slate-400">Quick enquiry</span>
            <ContactChannelButtons
              productId={product.id}
              productName={product.name}
              context="product"
              location="shop_card"
              size="sm"
            />
          </div>
        </div>
      </div>

      {!product.is_purchasable && alertOpen ? (
        <div className="border-t border-slate-100 bg-slate-50/70 p-3">
          <BackInStockAlert
            compact
            slug={product.slug}
            productName={product.name}
            initialEmail={page.props.auth?.user?.email ?? ''}
          />
        </div>
      ) : null}

      {variantPicker ? (
        <div className="border-t border-slate-100 bg-slate-50/50 px-3.5 pb-3.5 sm:px-4">
          <p className="pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Choose option</p>
          <div className="mt-2 space-y-1.5">
            {variantPicker.map((variant) => (
              <button
                key={variant.id}
                type="button"
                className="flex min-h-10 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-left text-xs font-medium text-slate-800 hover:border-brand"
                onClick={() => {
                  setVariantPicker(null);
                  postCart(variant.id, variant.name);
                }}
              >
                <span>{variant.name}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {formatMoney(variant.effective_price, currency)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <QuickView slug={product.slug} open={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
    </article>
  );
}
