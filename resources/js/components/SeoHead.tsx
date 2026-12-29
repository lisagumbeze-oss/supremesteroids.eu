import { Head } from '@inertiajs/react';
import type { SeoProps } from '@/types';

const SITE_ORIGIN = 'https://supremesteroids.eu';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/assets/branding/supreme-steroids-og.png`;

function toAbsoluteSeoUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${SITE_ORIGIN}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export default function SeoHead({ seo, defaultTitle = 'Supreme Steroids EU' }: { seo?: SeoProps; defaultTitle?: string }) {
  const title = seo?.title || defaultTitle;
  const description = seo?.description || 'Explore the published Supreme Steroids EU catalogue priced in EUR with discreet tracked European shipping.';
  const canonical =
    toAbsoluteSeoUrl(seo?.canonical) ??
    (typeof window !== 'undefined' ? `${SITE_ORIGIN}${window.location.pathname}` : undefined);
  const ogImage = toAbsoluteSeoUrl(seo?.og_image) || DEFAULT_OG_IMAGE;
  const ogType = seo?.og_type || 'website';

  return (
    <Head title={title}>
      <meta head-key="description" name="description" content={description} />
      {canonical ? <link head-key="canonical" rel="canonical" href={canonical} /> : null}
      <meta head-key="theme-color" name="theme-color" content="#1e6fd9" />
      <meta head-key="robots" name="robots" content={seo?.robots || 'index,follow'} />
      <meta head-key="og:title" property="og:title" content={seo?.og_title || title} />
      <meta head-key="og:description" property="og:description" content={seo?.og_description || description} />
      <meta head-key="og:type" property="og:type" content={ogType} />
      <meta head-key="og:site_name" property="og:site_name" content="Supreme Steroids EU" />
      <meta head-key="og:locale" property="og:locale" content="en_IE" />
      {canonical ? <meta head-key="og:url" property="og:url" content={canonical} /> : null}
      <meta head-key="og:image" property="og:image" content={ogImage} />
      <meta head-key="og:image:alt" property="og:image:alt" content={seo?.og_title || title} />
      <meta head-key="twitter:card" name="twitter:card" content="summary_large_image" />
      <meta head-key="twitter:title" name="twitter:title" content={seo?.og_title || title} />
      <meta head-key="twitter:description" name="twitter:description" content={seo?.og_description || description} />
      <meta head-key="twitter:image" name="twitter:image" content={ogImage} />
    </Head>
  );
}
