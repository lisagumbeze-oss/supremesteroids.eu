import { Link, usePage } from '@inertiajs/react';
import { ContactChannelButtons } from '@/components/ContactChannelIcons';
import { useI18n } from '@/lib/i18n';

type Policy = { title: string; slug: string; url: string };

export function Footer() {
  const { t } = useI18n();
  const page = usePage<{
    store?: {
      name?: string;
      logo_url?: string;
      support_email?: string;
      support_phone?: string | null;
      address?: {
        street?: string;
        locality?: string;
        city?: string;
        postal_code?: string;
        country?: string;
      };
    };
    chrome?: {
      policies?: Policy[];
      social?: Record<string, string>;
    };
  }>();
  const storeName = page.props.store?.name ?? 'Supreme Steroids EU';
  const logoUrl = page.props.store?.logo_url ?? '/assets/branding/supreme-steroids-logo-white.png';
  const supportEmail = page.props.store?.support_email ?? 'info@supremesteroids.eu';
  const policies = page.props.chrome?.policies ?? [];
  const social = Object.fromEntries(Object.entries(page.props.chrome?.social ?? {}).filter(([, url]) => Boolean(url)));
  const legalSlugs = ['terms-conditions', 'privacy-policy', 'cookies'];
  const legal =
    policies.filter((item) => legalSlugs.includes(item.slug)).length > 0
      ? policies.filter((item) => legalSlugs.includes(item.slug))
      : [
          { title: 'Terms & Conditions', slug: 'terms-conditions', url: '/terms-conditions' },
          { title: 'Privacy Policy', slug: 'privacy-policy', url: '/privacy-policy' },
          { title: 'Cookie Policy', slug: 'cookies', url: '/cookies' },
        ];

  return (
    <footer className="mt-20 border-t border-slate-200 bg-white text-sm text-slate-600">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2 rounded-md">
              <img
                src={logoUrl}
                alt={storeName}
                className="h-9 w-auto rounded bg-white object-contain"
                loading="lazy"
                decoding="async"
              />
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              {t('footer.hubNote')}
            </p>
            <p className="mt-3 text-xs">
              <a href={`mailto:${supportEmail}`} className="font-medium text-slate-800 hover:text-brand">
                {supportEmail}
              </a>
            </p>
            <p className="mt-1 text-xs text-slate-500">{t('footer.paymentsNote')}</p>
            <div className="mt-3">
              <ContactChannelButtons context="general" location="footer" size="sm" />
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">{t('footer.colCatalogue')}</h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li><Link href="/shop" prefetch="hover" cacheFor="2m" className="hover:text-brand">All Products</Link></li>
              <li><Link href="/deals" prefetch="hover" cacheFor="2m" className="font-semibold text-emerald-700 hover:underline">Seasonal Deals &amp; Offers</Link></li>
              <li><Link href="/wholesale" prefetch="hover" cacheFor="2m" className="font-semibold text-brand hover:underline">Wholesale &amp; Bulk Orders</Link></li>
              <li><Link href="/shop?collection=featured" prefetch="hover" cacheFor="2m" className="hover:text-brand">Featured</Link></li>
              <li><Link href="/shop?collection=new" prefetch="hover" cacheFor="2m" className="hover:text-brand">New Arrivals</Link></li>
              <li><Link href="/shop?on_sale=1" prefetch="hover" cacheFor="2m" className="hover:text-brand">Current Offers</Link></li>
              <li><Link href="/category/sarms-eu" prefetch="hover" cacheFor="2m" className="hover:text-brand">SARMs EU</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">{t('footer.colSupport')}</h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li><Link href="/about-us" prefetch="hover" cacheFor="2m" className="hover:text-brand">About Us</Link></li>
              <li><Link href="/contact-us" prefetch="hover" cacheFor="2m" className="hover:text-brand">Contact Us</Link></li>
              <li><Link href="/track-order" prefetch="hover" cacheFor="2m" className="hover:text-brand">Track Your Order</Link></li>
              <li><Link href="/delivery-info" prefetch="hover" cacheFor="2m" className="hover:text-brand">EU Delivery &amp; Shipping</Link></li>
              <li><Link href="/returns-refunds" prefetch="hover" cacheFor="2m" className="hover:text-brand">Returns &amp; Refunds</Link></li>
              <li><Link href="/payment-methods" prefetch="hover" cacheFor="2m" className="hover:text-brand">Payment Methods</Link></li>
              <li><Link href="/how-to-pay-with-crypto" className="font-semibold text-emerald-700 hover:underline">{t('footer.howToPayCrypto')}</Link></li>
              <li><Link href="/faq" prefetch="hover" cacheFor="2m" className="hover:text-brand">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">{t('footer.colGuides')}</h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li><Link href="/blog" prefetch="hover" cacheFor="2m" className="hover:text-brand">Articles &amp; Guides</Link></li>
              <li><Link href="/lab-tests" prefetch="hover" cacheFor="2m" className="hover:text-brand">Lab Tests &amp; Authenticity</Link></li>
              <li><Link href="/reviews" prefetch="hover" cacheFor="2m" className="hover:text-brand">Customer Reviews</Link></li>
              <li><Link href="/bpc-157-eu" prefetch="hover" cacheFor="2m" className="hover:text-brand">BPC-157 EU Guide</Link></li>
              <li><Link href="/thebsl24" prefetch="hover" cacheFor="2m" className="hover:text-brand">The BSL 24 Partnership</Link></li>
              <li><Link href="/xmas-updates" prefetch="hover" cacheFor="2m" className="hover:text-brand">Holiday Dispatch Updates</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">{t('footer.colLegal')}</h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              {legal.map((item) => (
                <li key={item.slug}>
                  <Link href={item.url} prefetch="hover" cacheFor="2m" className="hover:text-brand">{item.title}</Link>
                </li>
              ))}
            </ul>
            {Object.keys(social).length > 0 ? (
              <ul className="mt-5 flex flex-wrap gap-3 text-xs">
                {Object.entries(social).map(([network, url]) => (
                  <li key={network}>
                    <a href={url} className="capitalize hover:text-brand" rel="noreferrer">
                      {network}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {storeName} · All prices in EUR (1 GBP = 1.17 EUR conversion basis).</p>
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-slate-400 transition-colors hover:text-brand">
              Admin
            </Link>
            <p className="font-mono text-[11px] text-slate-400">supremesteroids.eu</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
