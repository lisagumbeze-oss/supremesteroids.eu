import StorefrontLayout from '../../Layouts/StorefrontLayout';
import { Deferred, Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProductCard } from '@/components/ProductCard';
import { BackInStockAlert } from '@/components/catalogue/BackInStockAlert';
import { Breadcrumbs } from '@/components/catalogue/Breadcrumbs';
import { ContactChannelButtons, emitProductSelection } from '@/components/ContactChannelIcons';
import { QuestionFaqBlock, type QuestionFaqItem } from '@/components/seo/QuestionFaqBlock';
import { StarRating } from '@/components/catalogue/LabVerificationBadge';
import { PriceDisplay } from '@/components/catalogue/PriceDisplay';
import { ProductGallery } from '@/components/catalogue/ProductGallery';
import { ProductGuidance, ProductRelatedReading } from '@/components/catalogue/ProductGuidance';
import { ProductInfoPanels } from '@/components/catalogue/ProductInfoPanels';
import { ProductReviewForm } from '@/components/catalogue/ProductReviewForm';
import { RecentlyViewed } from '@/components/catalogue/RecentlyViewed';
import { TrustBlocks } from '@/components/catalogue/TrustBlocks';
import { VolumeTierSelector } from '@/components/catalogue/VolumeTierSelector';
import { AnswerCapsule } from '@/components/seo/AnswerCapsule';
import { useCart } from '@/hooks/useCart';
import { asList } from '@/lib/asList';
import { addCartItem, getCartOverride, optimisticAddToCart } from '@/lib/cartApi';
import { fetchApprovedReviews } from '@/lib/firestoreStore';
import { jsonFetch } from '@/lib/http';
import { rememberRecentlyViewed } from '@/lib/recentlyViewed';
import { formatMoney } from '@/lib/money';
import type { CartPayload, ProductCard as ProductCardType, ProductDetail, SeoProps } from '@/types';

function moneyTimes(amount: string | null | undefined, quantity: number): string {
  const pence = Math.round(Number(amount ?? 0) * 100) * Math.max(1, quantity);
  return (pence / 100).toFixed(2);
}

function buyNowInstantProps(product: ProductDetail, variantId: string, quantity: number) {
  const variants = asList<NonNullable<ProductDetail['variants']>[number]>(product.variants);
  const images = asList<NonNullable<ProductDetail['images']>[number]>(product.images);
  const variant = variants.find((item) => item.id === variantId);
  const currency = product.pricing?.currency ?? 'EUR';
  const unit = variant?.effective_price ?? product.pricing?.effective_price ?? '0.00';
  const line = moneyTimes(unit, quantity);
  const image = images.find((item) => item.is_primary)?.url ?? product.image_url ?? null;
  const cart: CartPayload = {
    id: null,
    items: [
      {
        id: 'buy-now',
        product_id: product.id,
        product_name: product.name,
        product_slug: product.slug,
        product_sku: product.sku,
        variant_id: variant?.id ?? null,
        variant_name: variant?.name ?? null,
        unit_price: unit,
        quantity,
        subtotal: line,
        line_total: line,
        image_url: image,
        is_eligible: true,
        ineligibility_reasons: [],
      },
    ],
    totals: {
      subtotal_amount: line,
      discount_amount: '0.00',
      shipping_amount: '0.00',
      tax_amount: '0.00',
      grand_total_amount: line,
      items_count: quantity,
      currency,
    },
    shipping_eligibility: {
      free_shipping_threshold: '0.00',
      current_eligible_subtotal: line,
      remaining_to_threshold: '0.00',
      free_shipping_eligible: false,
      progress_percent: 0,
      currency,
    },
    is_checkout_ready: true,
  };

  return {
    instant: true,
    component: 'Checkout/Index',
    pageProps: (_current: Record<string, unknown>, shared: Record<string, unknown>) => ({
      ...shared,
      cart,
      checkout: null,
      checkoutPreview: {
        country_code: 'DE',
        shipping_method_code: null,
        items_subtotal: line,
        discount: '0.00',
        shipping: '0.00',
        tax: '0.00',
        grand_total: line,
        currency,
      },
      addresses: [],
      countries: [
        { code: 'DE', name: 'Germany' },
      ],
      checkout_step: 'details',
      checkout_steps: [
        { key: 'details', label: 'Details', state: 'current' },
        { key: 'delivery', label: 'Delivery', state: 'upcoming' },
        { key: 'payment', label: 'Payment', state: 'upcoming' },
        { key: 'confirmation', label: 'Order placed', state: 'upcoming' },
      ],
      warnings: [],
      affected_items: [],
      requires_acknowledgement: false,
      seo: {
        title: 'Checkout details',
        description: 'Secure checkout.',
        robots: 'noindex,nofollow',
      },
    }),
  };
}

type RelatedGroups = {
  related?: ProductCardType[];
  alternative?: ProductCardType[];
  complementary?: ProductCardType[];
};

export default function CatalogueShow({
  product,
  seo,
  preview = false,
  related_groups,
  page_faqs = [],
}: {
  product?: ProductDetail | null;
  seo?: SeoProps;
  preview?: boolean;
  related_groups?: RelatedGroups | null;
  page_faqs?: QuestionFaqItem[];
}) {
  const page = usePage<{ auth?: { user?: { name?: string; email?: string } | null }; wishlistProductIds?: string[]; cart?: CartPayload }>();
  const cart = useCart();
  const wishlistIds = asList<string>(page.props.wishlistProductIds);
  const initialVariants = asList<NonNullable<ProductDetail['variants']>[number]>(product?.variants);
  const saved = product ? wishlistIds.includes(product.id) : false;
  const isPreview = Boolean(preview || product?.is_preview);
  const [variantId, setVariantId] = useState(initialVariants[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [cartError, setCartError] = useState<string | null>(null);
  const [extraReviews, setExtraReviews] = useState<
    NonNullable<NonNullable<ProductDetail['reviews']>['items']>
  >([]);
  const notify = useForm({
    email: '',
    product_variant_id: initialVariants[0]?.id ?? '',
  });

  useEffect(() => {
    if (!product?.id) return;
    emitProductSelection({
      productId: product.id,
      variantId: variantId || undefined,
      quantity,
    });
  }, [product?.id, variantId, quantity]);

  useEffect(() => {
    const nextVariants = asList<NonNullable<ProductDetail['variants']>[number]>(product?.variants);
    setVariantId(nextVariants[0]?.id ?? '');
    setQuantity(1);
    setCartError(null);
    setExtraReviews([]);
  }, [product?.id]);

  useEffect(() => {
    if (product?.slug && ! isPreview) {
      rememberRecentlyViewed(product.slug);
    }
  }, [product?.slug, isPreview]);

  useEffect(() => {
    if (!product?.slug || isPreview) return;
    let active = true;
    void fetchApprovedReviews(product.slug, 50)
      .then((rows) => {
        if (!active || rows.length === 0) return;
        setExtraReviews(
          rows.map((r) => ({
            id: r.id,
            rating: r.rating,
            title: r.title,
            body: r.body,
            display_name: r.region ? `${r.displayName} · ${r.region}` : r.displayName,
            verified_purchase: r.verifiedPurchase,
            created_at:
              typeof r.createdAt === 'object' && r.createdAt
                ? new Date(r.createdAt.seconds * 1000).toISOString()
                : new Date().toISOString(),
          })),
        );
      })
      .catch(() => {
        // Non-fatal; server-side reviews remain displayed
      });
    return () => {
      active = false;
    };
  }, [product?.slug, isPreview]);

  const scrollToReviewForm = () => {
    const el = document.getElementById('write-review');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submitCart = (mode: 'add' | 'buy') => {
    if (!product?.id) {
      return;
    }
    setCartError(null);

    if (mode === 'buy') {
      // Establish buy-now session first, then Instant Visit checkout (avoids empty-cart bounce).
      void jsonFetch<{ redirect?: string }>('/checkout/buy-now', {
        method: 'POST',
        body: JSON.stringify({
          product_id: product.id,
          product_variant_id: variantId || null,
          quantity,
        }),
      })
        .then(() => {
          const params = new URLSearchParams({
            buy_now: '1',
            product_id: product.id,
            quantity: String(quantity),
          });
          if (variantId) {
            params.set('product_variant_id', variantId);
          }
          router.visit(`/checkout?${params.toString()}`, buyNowInstantProps(product, variantId, quantity));
        })
        .catch(() => {
          setCartError('This item could not be checked out right now.');
        });
      return;
    }

    const selected = asList<NonNullable<ProductDetail['variants']>[number]>(product.variants).find(
      (variant) => variant.id === variantId,
    );
    const unit = selected?.effective_price ?? product.pricing?.effective_price ?? '0.00';
    const image =
      asList<NonNullable<ProductDetail['images']>[number]>(product.images).find((item) => item.is_primary)?.url ??
      product.image_url ??
      null;

    // Optimistic: update badge + open drawer on the same click, sync server in background.
    optimisticAddToCart(getCartOverride() ?? cart, {
      product_id: product.id,
      product_name: product.name,
      product_slug: product.slug,
      product_sku: product.sku,
      variant_id: selected?.id ?? null,
      variant_name: selected?.name ?? null,
      unit_price: unit,
      quantity,
      image_url: image,
    });
    window.dispatchEvent(new CustomEvent('ss:open-cart'));

    void addCartItem({
      product_id: product.id,
      product_variant_id: variantId || null,
      quantity,
    }).catch(() => {
      setCartError('This item could not be added. Availability is confirmed on the server.');
    });
  };

  if (! product?.id) {
    return (
      <StorefrontLayout seo={seo}>
        <div className="grid animate-pulse gap-8 lg:grid-cols-2" aria-busy="true" aria-label="Loading product">
          <div className="aspect-square rounded-2xl bg-slate-100" />
          <div className="space-y-4 pt-2">
            <div className="h-8 w-3/4 rounded-lg bg-slate-100" />
            <div className="h-5 w-1/3 rounded-lg bg-slate-100" />
            <div className="h-24 w-full rounded-lg bg-slate-100" />
            <div className="h-12 w-full rounded-lg bg-slate-100" />
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  const variants = asList<NonNullable<ProductDetail['variants']>[number]>(product.variants);
  const images = asList<NonNullable<ProductDetail['images']>[number]>(product.images);
  const badges = asList<NonNullable<ProductDetail['badges']>[number]>(product.badges);
  const highlights = asList<string>(product.highlights);
  const structuredData = asList<Record<string, unknown>>(product.structured_data);
  const breadcrumbs = asList<NonNullable<ProductDetail['breadcrumbs']>[number]>(product.breadcrumbs);
  const relatedProducts = asList<ProductCardType>(product.related_products);

  const selectedVariant = variants.find((variant) => variant.id === variantId);
  const stock = selectedVariant?.stock ?? product.stock;
  const canBuy = ! isPreview && (selectedVariant ? selectedVariant.is_purchasable : product.is_purchasable);
  const useButtons = variants.length > 0 && variants.length <= 6;
  const selectedPricing = selectedVariant
    ? {
        currency: product.pricing?.currency ?? 'EUR',
        base_price: selectedVariant.compare_at_price ?? selectedVariant.effective_price,
        sale_price: selectedVariant.is_on_sale ? selectedVariant.effective_price : null,
        effective_price: selectedVariant.effective_price,
        is_on_sale: Boolean(selectedVariant.is_on_sale),
        discount_percent: product.pricing?.discount_percent ?? null,
      }
    : product.pricing;

  return (
    <StorefrontLayout seo={seo}>
      <Head>
        {structuredData.map((schema, index) => (
          <script key={index} type="application/ld+json">
            {JSON.stringify(schema)}
          </script>
        ))}
      </Head>

      {isPreview ? (
        <div className="mb-6 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          Draft / unpublished admin preview — cart, wishlist, and inventory are disabled. Source import provenance is never shown publicly.
        </div>
      ) : null}

      <Breadcrumbs items={breadcrumbs} />

      <div className="grid gap-8 lg:grid-cols-2">
        <ProductGallery images={images} variantId={selectedVariant?.id} />

        <div>
          <div className="flex flex-wrap gap-2">
            {badges
              .filter((badge) => badge.code !== 'VERIFIED_DOCUMENTATION' || Boolean(product.lab_verification_reference))
              .map((badge) => (
                <Badge key={badge.code} variant={badge.code === 'SALE' ? 'gold' : 'neutral'}>
                  {badge.label}
                </Badge>
              ))}
          </div>
          {product.brand ? (
            <p className="mt-3 text-sm text-blue-600">
              <Link href={`/brand/${product.brand.slug}`}>{product.brand.name}</Link>
            </p>
          ) : null}
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">{product.name}</h1>
          <p className="mt-2 font-mono text-xs text-slate-500">SKU {selectedVariant?.sku ?? product.sku}</p>
          {(() => {
            const baseItems = asList<NonNullable<NonNullable<ProductDetail['reviews']>['items']>[number]>(product.reviews?.items);
            const seen = new Set<string>();
            const merged = [...extraReviews, ...baseItems].filter((item) => {
              if (seen.has(item.id)) return false;
              seen.add(item.id);
              return true;
            });
            const count = merged.length;
            const avg = count > 0 ? merged.reduce((s, r) => s + r.rating, 0) / count : 0;
            return (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                {count > 0 ? (
                  <>
                    <StarRating rating={avg} size="sm" />
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-800">
                      {avg.toFixed(1)} / 5
                    </span>
                    <span className="text-xs text-slate-500">
                      ({count} review{count === 1 ? '' : 's'})
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-slate-500">No approved reviews yet</span>
                )}
                {!isPreview ? (
                  <button
                    type="button"
                    onClick={scrollToReviewForm}
                    className="text-xs font-semibold text-brand hover:underline"
                  >
                    Write a review
                  </button>
                ) : null}
              </div>
            );
          })()}
          <div className="mt-6">
            <PriceDisplay pricing={selectedPricing} size="lg" />
          </div>
          <p className="mt-2 text-sm text-emerald-600">{stock?.label ?? 'Availability confirmed at checkout'}</p>
          <p className="mt-4 text-slate-600">{product.short_description}</p>
          <div className="mt-4">
            <AnswerCapsule answer={product.answer_capsule || product.content?.answer_capsule} />
          </div>

          {variants.length ? (
            <div className="mt-6">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Choose option</p>
              {useButtons ? (
                <div className="flex flex-wrap gap-2">
                  {variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      className={`min-h-11 rounded-lg border px-3 py-2 text-sm ${variantId === variant.id ? 'border-blue-500 text-blue-600' : 'border-slate-200 text-slate-800'}`}
                      onClick={() => {
                        setVariantId(variant.id);
                        notify.setData('product_variant_id', variant.id);
                      }}
                    >
                      {variant.name}
                      <span className="mt-1 block text-xs text-slate-500">
                        {formatMoney(variant.effective_price, product.pricing?.currency)} · {variant.stock?.label}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <select
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  value={variantId}
                  onChange={(event) => {
                    setVariantId(event.target.value);
                    notify.setData('product_variant_id', event.target.value);
                  }}
                >
                  {variants.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.name} — {formatMoney(variant.effective_price, product.pricing?.currency)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : null}

          {canBuy ? (
            <div className="mt-6 space-y-4">
              <VolumeTierSelector
                unitPrice={Number(selectedPricing?.effective_price ?? 0)}
                quantity={quantity}
                onSelectQuantity={(nextQty) => setQuantity(nextQty)}
                currency={selectedPricing?.currency ?? 'EUR'}
              />
              <div>
                <label htmlFor="qty" className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Quantity
                </label>
                <input
                  id="qty"
                  type="number"
                  min={1}
                  max={99}
                  value={quantity}
                  onChange={(event) => setQuantity(Math.max(1, Number(event.target.value) || 1))}
                  className="mt-1.5 w-32 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono tabular-nums"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" className="min-h-12" onClick={() => submitCart('add')}>
                  Add to cart
                </Button>
                <Button variant="primary" className="min-h-12" onClick={() => submitCart('buy')}>
                  Buy now
                </Button>
                {page.props.auth?.user ? (
                  <Button
                    variant="secondary"
                    className="min-h-12"
                    onClick={() => router.post('/wishlist', { product_id: product.id }, { preserveScroll: true })}
                  >
                    {saved ? 'Remove from wishlist' : 'Add to wishlist'}
                  </Button>
                ) : null}
              </div>
              {cartError ? <p className="text-sm text-rose-600">{cartError}</p> : null}
              <div className="flex items-center gap-3 pt-1">
                <span className="text-xs font-medium text-slate-500">Ask about this product:</span>
                <ContactChannelButtons
                  productId={product.id}
                  productName={product.name}
                  variantId={variantId || undefined}
                  quantity={quantity}
                  context="product"
                  location="product_page"
                />
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {isPreview ? (
                <p className="text-sm text-blue-700">Preview only — purchasing is disabled.</p>
              ) : (
                <>
                  <p className="text-sm font-semibold text-rose-600">Currently out of stock</p>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-slate-500">Ask about availability:</span>
                    <ContactChannelButtons
                      productId={product.id}
                      productName={product.name}
                      variantId={variantId || undefined}
                      context="product"
                      location="product_page"
                    />
                  </div>
                  {product.allow_stock_notification !== false ? (
                    <BackInStockAlert
                      slug={product.slug}
                      productName={product.name}
                      variantId={variantId || null}
                      initialEmail={page.props.auth?.user?.email ?? ''}
                    />
                  ) : null}
                  {relatedProducts.length > 0 ? (
                    <p className="text-xs text-slate-500">
                      Need something now? Browse similar in-stock options below.
                    </p>
                  ) : null}
                </>
              )}
            </div>
          )}

          {highlights.length > 0 ? (
            <ul className="mt-8 list-disc space-y-1 pl-5 text-slate-600">
              {highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <ProductGuidance product={product} />
      <ProductInfoPanels
        product={product}
        extraReviews={extraReviews}
        onWriteReview={!isPreview ? scrollToReviewForm : undefined}
      />
      <ProductRelatedReading product={product} />

      {!isPreview ? (
        <section id="write-review" className="mt-10 scroll-mt-24 max-w-2xl">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
                Verified Customer Feedback
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                Share your experience
              </h2>
            </div>
            <Link href="/reviews" className="text-xs font-semibold text-brand hover:underline">
              Browse all reviews →
            </Link>
          </div>
          <ProductReviewForm
            productSlug={product.slug}
            productName={product.name}
            initialName={page.props.auth?.user?.name ?? ''}
            initialEmail={page.props.auth?.user?.email ?? ''}
            onSubmitted={(submitted, status) => {
              if (status === 'published') {
                setExtraReviews((prev) => [
                  {
                    id: submitted.id,
                    rating: submitted.rating,
                    title: submitted.title,
                    body: submitted.body,
                    display_name: submitted.region
                      ? `${submitted.display_name} · ${submitted.region}`
                      : submitted.display_name,
                    verified_purchase: submitted.verified_purchase,
                    created_at: submitted.created_at,
                  },
                  ...prev,
                ]);
              }
            }}
          />
        </section>
      ) : null}

      <Deferred data="related_groups" fallback={<></>}>
        {() => {
          const groups = related_groups ?? product.related_groups;
          const related = asList<ProductCardType>(groups?.related);
          const alternative = asList<ProductCardType>(groups?.alternative);
          const complementary = asList<ProductCardType>(groups?.complementary);
          const rails = [
            { title: 'Related products', items: related },
            { title: 'Alternative products', items: alternative },
            { title: 'Complementary products', items: complementary },
          ];
          const hasGroupedRails = related.length + alternative.length + complementary.length > 0;

          return (
            <>
              {rails.map((group) =>
                group.items.length > 0 ? (
                  <section key={group.title} className="mt-12">
                    <h2 className="mb-6 text-xl font-semibold text-slate-900">{group.title}</h2>
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                      {group.items.map((relatedItem) => (
                        <ProductCard key={relatedItem.id} product={relatedItem} />
                      ))}
                    </div>
                  </section>
                ) : null,
              )}

              {!hasGroupedRails && relatedProducts.length > 0 ? (
                <section className="mt-12">
                  <h2 className="mb-6 text-xl font-semibold text-slate-900">Related products</h2>
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {relatedProducts.map((relatedItem) => (
                      <ProductCard key={relatedItem.id} product={relatedItem} />
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          );
        }}
      </Deferred>

      {page_faqs.length > 0 ? (
        <QuestionFaqBlock faqs={page_faqs} heading={`Questions about ${product.name}`} />
      ) : null}

      <RecentlyViewed excludeSlug={product.slug} />
      <TrustBlocks />
    </StorefrontLayout>
  );
}
