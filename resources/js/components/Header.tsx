import { Link, usePage } from '@inertiajs/react';
import { Heart, Menu, Search, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { SearchDialog } from '@/components/catalogue/SearchDialog';
import { AccountMenu } from '@/components/navigation/AccountMenu';
import { CountBadge } from '@/components/navigation/CountBadge';
import { HeaderSearch } from '@/components/navigation/HeaderSearch';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { MobileDrawer } from '@/components/navigation/MobileDrawer';
import { useI18n } from '@/lib/i18n';
import { jsonFetch } from '@/lib/http';
import type { CatalogueNav } from '@/types';

type HeaderProps = {
  cartCount: number;
  wishlistCount?: number;
  onOpenCart: () => void;
  compact?: boolean;
};

const navLinkClass =
  'motion-nav-link shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

const iconButtonClass =
  'motion-press shrink-0 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:border-brand/40 hover:bg-slate-50 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

let catalogueNavCache: CatalogueNav | null = null;

export function Header({ cartCount, wishlistCount = 0, onOpenCart, compact = false }: HeaderProps) {
  const page = usePage<{
    store?: { name?: string; logo_url?: string };
    auth?: { user?: { name: string; email?: string } | null };
  }>();
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [nav, setNav] = useState<CatalogueNav | undefined>(() => catalogueNavCache ?? undefined);
  const storeName = page.props.store?.name ?? 'Supreme Steroids EU';
  const logoUrl = page.props.store?.logo_url ?? '/assets/branding/supreme-steroids-logo-white.png';

  const openMobileMenu = () => {
    setMobileOpen(true);
    if (catalogueNavCache) {
      setNav(catalogueNavCache);
      return;
    }
    void jsonFetch<CatalogueNav>('/catalogue/nav')
      .then((payload) => {
        catalogueNavCache = payload;
        setNav(payload);
      })
      .catch(() => {
        // Drawer still opens with Shop / Account links; categories load on retry.
      });
  };

  return (
    <header className="motion-header border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex min-w-0 shrink-0 items-center gap-3">
          <Link
            href="/"
            prefetch="hover"
            cacheFor="2m"
            className="flex shrink-0 items-center gap-2 rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <img
              src={logoUrl}
              alt={storeName}
              className="h-9 w-auto rounded bg-white object-contain sm:h-10"
              fetchPriority="high"
              loading="eager"
              decoding="async"
            />
            <span className="hidden text-[10px] font-bold uppercase tracking-widest text-slate-400 sm:inline">
              EU
            </span>
          </Link>
        </div>

        {/* Zone 2: Primary Navigation (single-line, 5 concise links) */}
        {compact ? (
          <p className="hidden text-xs font-medium text-slate-500 sm:block">{t('nav.secureCheckout')}</p>
        ) : (
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            <Link href="/shop" prefetch="hover" cacheFor="2m" className={navLinkClass}>
              {t('nav.shop')}
            </Link>
            <Link
              href="/deals"
              prefetch="hover"
              cacheFor="2m"
              className="motion-press shrink-0 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-[12px] font-semibold text-emerald-800 transition-colors hover:border-emerald-600 hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Deals
            </Link>
            <Link href="/bundles" prefetch="hover" cacheFor="2m" className={navLinkClass}>
              {t('nav.bundles')}
            </Link>
            <Link
              href="/wholesale"
              prefetch="hover"
              cacheFor="2m"
              className="motion-press shrink-0 whitespace-nowrap rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 text-[12px] font-semibold text-brand transition-colors hover:border-brand hover:bg-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Wholesale
            </Link>
            <Link href="/#categories" className={navLinkClass}>
              {t('nav.categories')}
            </Link>
            <Link href="/#brands" className={navLinkClass}>
              {t('nav.brands')}
            </Link>
            <Link href="/blog" prefetch="hover" cacheFor="2m" className={navLinkClass}>
              {t('nav.guides')}
            </Link>
            <Link
              href="/how-to-pay-with-crypto"
              className={navLinkClass}
            >
              {t('nav.cryptoGuide')}
            </Link>
          </nav>
        )}

        {/* Zone 3: Actions */}
        {compact ? (
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher compact />
            <Link
              href="/cart"
              prefetch="hover"
              cacheFor="30s"
              className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-brand"
            >
              {t('nav.returnToBasket')}
            </Link>
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden lg:block">
              <HeaderSearch />
            </div>

            <LanguageSwitcher compact />

            <button
              type="button"
              className={`${iconButtonClass} lg:hidden`}
              onClick={() => setSearchOpen(true)}
              aria-label={t('nav.search')}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="hidden sm:block">
              <AccountMenu user={page.props.auth?.user} />
            </div>

            <Link
              href="/account/wishlist"
              className={`relative hidden sm:inline-flex ${iconButtonClass}`}
              aria-label={`Wishlist, ${wishlistCount} items`}
            >
              <Heart className="h-4 w-4" />
              <CountBadge count={wishlistCount} label="Wishlist items" />
            </Link>

            <button
              type="button"
              onClick={onOpenCart}
              className={`relative ${iconButtonClass} border-brand/25 bg-blue-50/60 text-brand hover:bg-blue-50`}
              aria-label={`Open cart, ${cartCount} items`}
            >
              <ShoppingBag className="h-4 w-4" />
              <CountBadge count={cartCount} label="Cart items" />
            </button>

            <button
              type="button"
              className={`${iconButtonClass} lg:hidden`}
              aria-expanded={mobileOpen}
              aria-label="Open menu"
              onClick={openMobileMenu}
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {compact ? null : <MobileDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} nav={nav} />}
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
