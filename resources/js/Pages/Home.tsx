import StorefrontLayout from '../Layouts/StorefrontLayout';
import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { ApprovedReviews } from '@/components/home/ApprovedReviews';
import { BrandShowcase } from '@/components/home/BrandShowcase';
import { CategoryShowcase } from '@/components/home/CategoryShowcase';
import { CuratedBundles } from '@/components/home/CuratedBundles';
import { EditorialFeature } from '@/components/home/EditorialFeature';
import { FaqSection } from '@/components/home/FaqSection';
import { HeroSection } from '@/components/home/HeroSection';
import { PromoBanner } from '@/components/home/PromoBanner';
import { NewsletterSignup } from '@/components/home/NewsletterSignup';
import { ShippingInformation } from '@/components/home/ShippingInformation';
import { ProductCard } from '@/components/ProductCard';
import { useI18n } from '@/lib/i18n';
import type { HomepagePayload, ProductCard as ProductCardType, SeoProps } from '@/types';

type TabKey = 'featured' | 'new' | 'offers';

const DEFAULT_SECTIONS = [
  { key: 'hero', enabled: true, position: 10 },
  { key: 'featured', enabled: true, position: 20 },
  { key: 'bundles', enabled: true, position: 25 },
  { key: 'categories', enabled: true, position: 30 },
  { key: 'editorial', enabled: true, position: 40 },
  { key: 'reviews', enabled: true, position: 50 },
  { key: 'shipping', enabled: true, position: 60 },
  { key: 'brands', enabled: true, position: 70 },
  { key: 'faq', enabled: true, position: 80 },
  { key: 'newsletter', enabled: true, position: 90 },
];

export default function Home({
  homepage,
  featuredProducts = [],
  structured_data = [],
  seo,
}: {
  homepage?: HomepagePayload;
  featuredProducts?: ProductCardType[];
  structured_data?: Array<Record<string, unknown>>;
  seo?: SeoProps;
}) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabKey>('featured');

  const data = homepage ?? {
    hero: {
      eyebrow: 'European Storefront · EUR',
      headline: 'Clinical-grade performance compounds, shipped across Europe',
      description: 'Lab-tested oral, injectable, peptide, and PCT essentials priced transparently in EUR with discreet tracked EU delivery.',
      primary_cta: { label: 'Explore catalogue', url: '/shop' },
      secondary_cta: { label: 'Browse categories', url: '/#categories' },
      products: featuredProducts.slice(0, 3),
    },
    categories: [],
    featuredProducts,
    newProducts: [],
    saleProducts: [],
    brands: [],
    intent: [],
    editorial: null,
    trustItems: [],
    shipping: { currency: 'EUR', free_shipping_threshold: '351.00', methods: [] },
    faqs: [],
    newsletter: null,
    answer_capsule: null,
    sections: DEFAULT_SECTIONS,
  };

  const tabItems: Array<{ key: TabKey; label: string; count: number; products: ProductCardType[]; href: string }> = [
    { key: 'featured' as const, label: t('home.tabFeatured'), count: data.featuredProducts.length, products: data.featuredProducts, href: '/shop?collection=featured' },
    { key: 'new' as const, label: t('home.tabNew'), count: data.newProducts.length, products: data.newProducts, href: '/shop?collection=new' },
    { key: 'offers' as const, label: t('home.tabOffers'), count: data.saleProducts.length, products: data.saleProducts, href: '/shop?on_sale=1' },
  ].filter((t) => t.products.length > 0);

  const currentTab = tabItems.find((t) => t.key === activeTab) ?? tabItems[0];

  const sections = (data.sections?.length ? data.sections : DEFAULT_SECTIONS)
    .filter((section) => section.enabled && !['new', 'offers', 'intent', 'trust'].includes(section.key))
    .sort((a, b) => a.position - b.position);

  return (
    <StorefrontLayout seo={seo}>
      <Head>
        {structured_data.map((schema, index) => (
          <script key={index} type="application/ld+json">
            {JSON.stringify(schema)}
          </script>
        ))}
      </Head>

      {sections.map((section) => {
        switch (section.key) {
          case 'hero':
            return (
              <div key={section.key}>
                <HeroSection hero={data.hero} />
                <PromoBanner />
              </div>
            );
          case 'featured':
            if (!currentTab) return null;
            return (
              <section key="collections" id="featured" aria-labelledby="collections-heading" className="mt-14 scroll-mt-24">
                <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
                      {t('home.catalogueEyebrow')}
                    </p>
                    <h2 id="collections-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                      {t('home.curatedHeading')}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div role="tablist" aria-label="Product collections" className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-1">
                      {tabItems.map((tab) => {
                        const active = tab.key === currentTab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveTab(tab.key)}
                            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    <Link href={currentTab.href} className="whitespace-nowrap text-sm font-semibold text-brand hover:underline">
                      {t('home.viewAll')}
                    </Link>
                  </div>
                </div>

                <div data-stagger className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {currentTab.products.slice(0, 8).map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </section>
            );
          case 'bundles':
            return <div key={section.key} data-animate="fade-up"><CuratedBundles bundles={data.bundles} /></div>;
          case 'categories':
            return <div key={section.key} data-animate="fade-up"><CategoryShowcase categories={data.categories} /></div>;
          case 'editorial':
            return data.editorial ? <div key={section.key} data-animate="fade-up"><EditorialFeature editorial={data.editorial} /></div> : null;
          case 'reviews':
            return <div key={section.key} data-animate="fade-up"><ApprovedReviews reviews={data.reviews} /></div>;
          case 'shipping':
            return <div key={section.key} data-animate="fade-up"><ShippingInformation shipping={data.shipping} /></div>;
          case 'brands':
            return <div key={section.key} data-animate="fade-up"><BrandShowcase brands={data.brands} /></div>;
          case 'faq':
            return <FaqSection key={section.key} faqs={data.faqs} />;
          case 'newsletter':
            return data.newsletter ? <NewsletterSignup key={section.key} newsletter={data.newsletter} /> : null;
          default:
            return null;
        }
      })}

      <p className="mt-14 border-t border-slate-200 pt-6 text-xs leading-relaxed text-slate-500">
        {t('home.disclaimer')}
      </p>
    </StorefrontLayout>
  );
}
