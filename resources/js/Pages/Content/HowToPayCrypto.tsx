import { Link, usePage } from '@inertiajs/react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { getHowToPayCryptoCopy, type ProviderKey } from '@/lib/howToPayCryptoI18n';
import { useI18n } from '@/lib/i18n';
import type { SeoProps } from '@/types';

const DEFAULT_SUPPORT_EMAIL = 'info@supremesteroids.eu';

export default function HowToPayCrypto({
  seo,
  support_email,
}: {
  seo?: SeoProps;
  support_email?: string;
}) {
  const { locale } = useI18n();
  const page = usePage<{
    store?: { support_email?: string };
    contact_channels?: { enabled?: boolean; whatsapp?: boolean; telegram?: boolean };
  }>();

  const copy = getHowToPayCryptoCopy(locale);
  const [activeProvider, setActiveProvider] = useState<ProviderKey>('moonpay');
  const currentGuide =
    copy.providers.find((provider) => provider.id === activeProvider) ?? copy.providers[0];

  const supportEmail =
    support_email?.trim() || page.props.store?.support_email?.trim() || DEFAULT_SUPPORT_EMAIL;

  const channels = page.props.contact_channels;
  const showWhatsApp = channels?.enabled !== false && channels?.whatsapp !== false;
  const showTelegram = channels?.enabled !== false && channels?.telegram !== false;

  const whatsappHref = '/contact/whatsapp?ctx=crypto&page=/how-to-pay-with-crypto';
  const telegramHref = '/contact/telegram?ctx=crypto&page=/how-to-pay-with-crypto';
  const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent(copy.emailSubject)}`;

  const resolvedSeo: SeoProps = {
    ...seo,
    title: copy.seoTitle,
    description: copy.seoDescription,
    canonical: seo?.canonical || 'https://supremesteroids.eu/how-to-pay-with-crypto',
  };

  return (
    <StorefrontLayout seo={resolvedSeo}>
      <div className="mx-auto max-w-5xl">
        {/* Hero Banner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-[11px] font-bold tracking-wider text-emerald-800 uppercase">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.heroBadge}</span>
          </div>

          <h1 className="mt-4 text-balance text-3xl leading-tight font-bold tracking-tight text-slate-900 sm:text-5xl">
            {copy.heroTitle}
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            {copy.heroIntroPrefix}
            <strong className="text-slate-900">{copy.heroIntroCoins}</strong>
            {copy.heroIntroMid}
            <strong className="text-slate-900">{copy.heroIntroBrand}</strong>
            {copy.heroIntroMid2}
            <strong className="text-emerald-700">{copy.heroIntroDiscount}</strong>
            {copy.heroIntroSuffix}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/shop"
              className="motion-press inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              <span>{copy.shopCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            {showWhatsApp ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="motion-press inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1ebe5d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
              >
                <svg className="h-4 w-4" aria-hidden="true">
                  <use href="#ss-icon-whatsapp" />
                </svg>
                <span>{copy.whatsappCta}</span>
              </a>
            ) : null}

            {showTelegram ? (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="motion-press inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#229ED9] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1c8cc2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#229ED9] focus-visible:ring-offset-2"
              >
                <svg className="h-4 w-4" aria-hidden="true">
                  <use href="#ss-icon-telegram" />
                </svg>
                <span>{copy.telegramCta}</span>
              </a>
            ) : null}
          </div>
        </section>

        {/* 3 Payment Option Selector Cards */}
        <section className="mt-8">
          <p className="text-xs font-bold tracking-wider text-brand uppercase">
            {copy.chooseProviderEyebrow}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {copy.providers.map((provider) => {
              const selected = provider.id === activeProvider;
              return (
                <button
                  key={provider.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveProvider(provider.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    selected
                      ? 'border-brand bg-blue-50/60 shadow-xs ring-1 ring-brand/25'
                      : 'border-slate-200 bg-white hover:border-brand/40 hover:bg-slate-50/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-brand">
                        {provider.optionLabel}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                        {provider.bestFor}
                      </span>
                    </div>
                    <h2 className="mt-2 text-xl font-bold text-slate-900">{provider.name}</h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {provider.tagline}
                    </p>
                  </div>

                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand">
                    {selected ? copy.viewingInstructions : copy.viewGuide}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Step-by-Step Guide Card */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-9">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-brand">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-brand uppercase">
                  {currentGuide.optionLabel} · {copy.stepByStepSuffix}
                </p>
                <h2 className="text-2xl font-bold text-slate-900">
                  {copy.howToPayWith} {currentGuide.name}
                </h2>
              </div>
            </div>

            <a
              href={currentGuide.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-brand/30 bg-blue-50/70 px-4 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-white"
            >
              <span>{currentGuide.urlLabel}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <ol className="mt-6 space-y-3.5">
            {currentGuide.steps.map((stepText, idx) => (
              <li
                key={`${currentGuide.id}-${idx}`}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand font-mono text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <p className="pt-0.5 text-sm leading-relaxed text-slate-700">{stepText}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Important Screenshot Notice */}
        <section className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-2xs ring-1 ring-emerald-200">
                <Camera className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-extrabold tracking-wider text-emerald-800 uppercase">
                  {copy.finalStepEyebrow}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  {copy.finalStepTitle}
                </h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                  {copy.finalStepBodyPrefix}
                  <strong className="text-slate-900">{copy.finalStepCompletedWord}</strong>
                  {copy.finalStepBodyMid}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-900 ring-1 ring-emerald-200">
                    SS-...
                  </code>
                  {copy.finalStepBodySuffix.replace('{email}', supportEmail)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2.5">
              {showWhatsApp ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#25D366] px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1ebe5d]"
                >
                  <svg className="h-4 w-4" aria-hidden="true">
                    <use href="#ss-icon-whatsapp" />
                  </svg>
                  <span>{copy.sendWhatsApp}</span>
                </a>
              ) : null}

              {showTelegram ? (
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#229ED9] px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1c8cc2]"
                >
                  <svg className="h-4 w-4" aria-hidden="true">
                    <use href="#ss-icon-telegram" />
                  </svg>
                  <span>{copy.sendTelegram}</span>
                </a>
              ) : null}

              <a
                href={mailtoHref}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{copy.emailScreenshot}</span>
              </a>
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            {copy.trust1}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            {copy.trust2}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            {copy.trust3}
          </span>
        </div>
      </div>
    </StorefrontLayout>
  );
}
