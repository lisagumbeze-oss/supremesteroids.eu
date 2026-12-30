import { Link } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import type { HomepagePayload } from '@/types';

export function FaqSection({ faqs }: { faqs: HomepagePayload['faqs'] }) {
  if (faqs.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="faq-heading" data-animate="fade-up" className="mt-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Support</p>
          <h2 id="faq-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Frequently asked questions
          </h2>
        </div>
        <Link href="/faq" className="text-sm font-semibold text-brand hover:underline">
          View all FAQs
        </Link>
      </div>
      <div className="mt-2 divide-y divide-slate-200 border-b border-slate-200">
        {faqs.map((item) => (
          <details key={item.id} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 transition-colors hover:text-brand sm:text-[15px]">
              <span>{item.question}</span>
              <Plus
                className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-45 group-open:text-brand"
                aria-hidden="true"
              />
            </summary>
            <p className="motion-faq-body mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
