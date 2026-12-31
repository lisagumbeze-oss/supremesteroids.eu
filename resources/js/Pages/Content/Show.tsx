import { HelpCircle } from 'lucide-react';
import { ContactChannelButtons } from '@/components/ContactChannelIcons';
import { BatchLookupTool, type BatchLookupRecord } from '@/components/content/BatchLookupTool';
import { InfoPageChrome } from '@/components/content/InfoPageChrome';
import StorefrontLayout from '../../Layouts/StorefrontLayout';
import type { SeoProps } from '@/types';

export default function ContentShow({
  page,
  sample_batches = [],
  initial_batch_query = '',
  initial_batch_matches = [],
  answer_capsule = null,
  seo,
}: {
  page: { title: string; slug: string; content?: string | null; is_placeholder: boolean };
  sample_batches?: BatchLookupRecord[];
  initial_batch_query?: string;
  initial_batch_matches?: BatchLookupRecord[];
  answer_capsule?: string | null;
  seo?: SeoProps;
}) {
  const isFaq = page.slug === 'faq';
  const isLabTests = page.slug === 'lab-tests';
  const isContact = page.slug === 'contact-us';
  const isBpc = page.slug === 'bpc-157-eu' || page.slug === 'bpc-157-uk';

  return (
    <StorefrontLayout seo={seo}>
      <InfoPageChrome
        title={page.title}
        activeSlug={page.slug}
        answerCapsule={answer_capsule}
        extraBadges={
          <>
            {isFaq ? (
              <span className="text-slate-400">· Help &amp; Answers</span>
            ) : null}
            {isContact ? (
          <div className="mb-8 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">Instant Direct Support</h2>
            <p className="mt-1 text-sm text-slate-600">
              Start a private conversation with our European support desk on WhatsApp or Telegram.
            </p>
            <div className="mt-4">
              <ContactChannelButtons
                context="general"
                location="contact_page"
                labelStyle="labeled"
              />
            </div>
          </div>
        ) : null}

        {isLabTests ? (
              <span className="text-slate-400">· Batch &amp; COA Lookup</span>
            ) : null}
            {isBpc ? (
              <span className="text-slate-400">· Peptide Reference</span>
            ) : null}
          </>
        }
      >
        {isContact ? (
          <div className="mb-8 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">Instant Direct Support</h2>
            <p className="mt-1 text-sm text-slate-600">
              Start a private conversation with our European support desk on WhatsApp or Telegram.
            </p>
            <div className="mt-4">
              <ContactChannelButtons
                context="general"
                location="contact_page"
                labelStyle="labeled"
              />
            </div>
          </div>
        ) : null}

        {isLabTests ? (
          <BatchLookupTool
            initialQuery={initial_batch_query}
            initialMatches={initial_batch_matches}
            sampleBatches={sample_batches}
          />
        ) : null}

        {page.is_placeholder || !page.content ? (
          <div className="py-12 text-center">
            <HelpCircle className="mx-auto h-12 w-12 text-slate-300" />
            <p className="mt-4 text-base font-semibold text-slate-700">Content Pending Review</p>
            <p className="mt-2 text-sm text-slate-500">
              This section is undergoing compliance validation. Official details will be posted shortly.
            </p>
          </div>
        ) : (
          <article className="blog-prose max-w-none" dangerouslySetInnerHTML={{ __html: page.content }} />
        )}
      </InfoPageChrome>
    </StorefrontLayout>
  );
}
