import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ChevronRight, Mail, MessageCircle, type LucideIcon } from 'lucide-react';
import type { PropsWithChildren, ReactNode } from 'react';
import { AnswerCapsule } from '@/components/seo/AnswerCapsule';

const SUPPORT_EMAIL = 'info@supremesteroids.eu';

export type InfoNavLink = {
  href: string;
  label: string;
  slug?: string;
};

const DEFAULT_LINKS: InfoNavLink[] = [
  { href: '/about-us', label: 'About Us', slug: 'about-us' },
  { href: '/contact-us', label: 'Contact Us', slug: 'contact-us' },
  { href: '/track-order', label: 'Track Your Order' },
  { href: '/delivery-info', label: 'EU Shipping & Delivery', slug: 'delivery-info' },
  { href: '/returns-refunds', label: 'Returns & Refunds', slug: 'returns-refunds' },
  { href: '/payment-methods', label: 'Payment Methods', slug: 'payment-methods' },
  { href: '/how-to-pay-with-crypto', label: 'How to Pay with Crypto (20% Off)' },
  { href: '/lab-tests', label: 'Lab Tests', slug: 'lab-tests' },
  { href: '/reviews', label: 'Customer Reviews', slug: 'reviews' },
  { href: '/faq', label: 'FAQ', slug: 'faq' },
  { href: '/bpc-157-eu', label: 'BPC-157 EU Guide', slug: 'bpc-157-eu' },
  { href: '/thebsl24', label: 'The BSL 24', slug: 'thebsl24' },
  { href: '/blog', label: 'Articles & Blog' },
  { href: '/terms-conditions', label: 'Terms & Conditions', slug: 'terms-conditions' },
  { href: '/privacy-policy', label: 'Privacy Policy', slug: 'privacy-policy' },
  { href: '/cookies', label: 'Cookie Policy', slug: 'cookies' },
];

type InfoPageChromeProps = PropsWithChildren<{
  title: string;
  breadcrumbParent?: string;
  breadcrumbParentHref?: string;
  badgeLabel?: string;
  badgeIcon?: LucideIcon;
  extraBadges?: ReactNode;
  subtitle?: string;
  heroMeta?: ReactNode;
  activeSlug?: string | null;
  activeHref?: string | null;
  backHref?: string;
  backLabel?: string;
  sidebarExtra?: ReactNode;
  links?: InfoNavLink[];
  answerCapsule?: string | null;
}>;

export function InfoPageChrome({
  title,
  breadcrumbParent = 'Information',
  breadcrumbParentHref,
  badgeLabel = 'EU Store Documentation',
  extraBadges,
  subtitle = 'Official store guidelines, shipping policies, and verified documentation for Supreme Steroids EU.',
  heroMeta,
  activeSlug = null,
  activeHref = null,
  backHref = '/shop',
  backLabel = 'Return to Shop',
  sidebarExtra,
  links = DEFAULT_LINKS,
  answerCapsule = null,
  children,
}: InfoPageChromeProps) {
  const page = usePage<{ store?: { support_email?: string } }>();
  const supportEmail = page.props.store?.support_email?.trim() || SUPPORT_EMAIL;

  return (
    <div className="mx-auto max-w-5xl">
      <nav className="mb-5 flex items-center gap-2 text-xs text-slate-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand">
          Home
        </Link>
        <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden />
        {breadcrumbParentHref ? (
          <Link href={breadcrumbParentHref} className="hover:text-brand">
            {breadcrumbParent}
          </Link>
        ) : (
          <span className="text-slate-400">{breadcrumbParent}</span>
        )}
        <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden />
        <span className="line-clamp-1 font-medium text-slate-900">{title}</span>
      </nav>

      <header className="mb-8 rounded-2xl border border-slate-200 bg-white p-7 sm:p-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
          <span>{badgeLabel}</span>
          {extraBadges}
        </div>
        <h1 className="mt-2.5 text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
        {subtitle ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">{subtitle}</p> : null}
        {heroMeta ? <div className="mt-4">{heroMeta}</div> : null}
      </header>

      {answerCapsule ? (
        <div className="mb-8">
          <AnswerCapsule answer={answerCapsule} />
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">{children}</div>

          <div className="mt-6">
            <Link href={backHref} className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {backLabel}
            </Link>
          </div>
        </div>

        <aside className="space-y-6 lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Information Hub</h3>
            <ul className="mt-3 space-y-1 text-sm">
              {links.map((link) => {
                const active =
                  Boolean(activeHref && link.href === activeHref) ||
                  Boolean(link.slug && activeSlug && link.slug === activeSlug) ||
                  (link.slug === 'bpc-157-eu' && activeSlug === 'bpc-157-uk');
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`block rounded-lg px-3 py-1.5 text-[13px] transition-colors ${
                        active ? 'bg-blue-50 font-semibold text-brand' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {sidebarExtra}

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <MessageCircle className="h-4 w-4 text-brand" aria-hidden />
              EU Support Desk
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Questions about tracked EU shipping, SEPA transfers, or product documentation?
            </p>
            <div className="mt-4">
              <a
                href={`mailto:${supportEmail}`}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:border-brand/40 hover:text-brand"
              >
                <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden />
                {supportEmail}
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
