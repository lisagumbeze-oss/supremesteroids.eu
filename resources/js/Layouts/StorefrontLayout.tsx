import { usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { CartDrawer } from '@/components/CartDrawer';
import { ContactIconsSprite, FloatingContactDock } from '@/components/ContactChannelIcons';
import { Footer } from '@/components/Footer';
import { AnnouncementBar } from '@/components/home/AnnouncementBar';
import { Header } from '@/components/Header';
import { MobileBottomNav } from '@/components/navigation/MobileBottomNav';
import SeoHead from '@/components/SeoHead';
import { InternalLinkMesh } from '@/components/seo/InternalLinkMesh';
import { QuickAnswerBlock } from '@/components/seo/QuickAnswerBlock';
import { ToastStack } from '@/components/ToastStack';
import { useCart } from '@/hooks/useCart';
import { hydrateLocaleFromServer } from '@/lib/i18n';
import { initMotionObservers } from '@/lib/motion';
import type { SeoProps } from '@/types';
import clsx from 'clsx';

const CompareBar = lazy(() =>
  import('@/components/catalogue/CompareBar').then((module) => ({ default: module.CompareBar })),
);

const LiveSocialProof = lazy(() =>
  import('@/components/LiveSocialProof').then((module) => ({ default: module.LiveSocialProof })),
);

export default function StorefrontLayout({
  children,
  seo,
  chrome = 'storefront',
}: PropsWithChildren<{ seo?: SeoProps; chrome?: 'storefront' | 'checkout' }>) {
  const page = usePage<{ wishlistCount?: number; i18n?: { locale?: string; shipping_country?: string } }>();
  const cart = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const cartCount = cart.totals?.items_count ?? 0;
  const checkout = chrome === 'checkout';
  const openCart = () => setCartOpen(true);

  useEffect(() => {
    hydrateLocaleFromServer(page.props.i18n?.locale, page.props.i18n?.shipping_country);
  }, [page.props.i18n?.locale, page.props.i18n?.shipping_country]);

  useEffect(() => {
    const onOpen = () => setCartOpen(true);
    window.addEventListener('ss:open-cart', onOpen);
    return () => window.removeEventListener('ss:open-cart', onOpen);
  }, []);

  useEffect(() => {
    const cleanup = initMotionObservers();
    return cleanup;
  }, [page.url]);

  return (
    <div
      className={clsx(
        'flex min-h-screen flex-col bg-[#f8fafc] text-slate-900 antialiased',
        checkout ? null : 'pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0',
      )}
    >
      <SeoHead seo={seo} />
      <a href="#main-content" className="sr-only print:hidden focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <div data-header-sentinel aria-hidden="true" className="pointer-events-none h-px w-full" />
      <div data-backtotop-sentinel aria-hidden="true" className="pointer-events-none absolute top-[320px] h-px w-px" />
      <ContactIconsSprite />
      <div className="sticky top-0 z-40 print:hidden">
        {checkout ? null : <AnnouncementBar />}
        <Header cartCount={cartCount} wishlistCount={page.props.wishlistCount ?? 0} onOpenCart={openCart} compact={checkout} />
      </div>
      <ToastStack />
      <div className="flex min-h-0 flex-1 flex-col overflow-x-clip">
        <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 md:py-10 lg:px-8">
          {checkout || (page.url || '/').split('?')[0] === '/' ? null : <QuickAnswerBlock />}
          {children}
          {checkout || (page.url || '/').split('?')[0] !== '/' ? null : (
            <div className="mt-10">
              <QuickAnswerBlock />
            </div>
          )}
          {checkout ? null : <InternalLinkMesh />}
        </main>
        {checkout ? null : <Footer />}
        {checkout ? null : (
          <Suspense fallback={null}>
            <CompareBar />
          </Suspense>
        )}
      </div>
      <div className="print:hidden">
        <FloatingContactDock />
        {checkout ? null : (
          <Suspense fallback={null}>
            <LiveSocialProof />
          </Suspense>
        )}
        {checkout ? null : (
          <MobileBottomNav
            cartCount={cartCount}
            wishlistCount={page.props.wishlistCount}
            onOpenCart={openCart}
          />
        )}
        <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
      </div>
    </div>
  );
}
