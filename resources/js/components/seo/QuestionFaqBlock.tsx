import { Plus } from 'lucide-react';

export interface QuestionFaqItem {
  question: string;
  answer: string;
}

export function QuestionFaqBlock({
  faqs = [],
  heading = 'Questions & Answers',
  eyebrow = 'Quick Answers',
}: {
  faqs?: QuestionFaqItem[];
  heading?: string;
  eyebrow?: string;
}) {
  if (!faqs || faqs.length === 0) return null;

  return (
    <section
      aria-label={heading}
      data-qa-auto="1"
      data-animate="fade-up"
      className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>
      <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{heading}</h2>
      <div className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
        {faqs.map((item) => (
          <details key={item.question} className="group py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 hover:text-brand">
              <span>{item.question}</span>
              <Plus
                className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-45 group-open:text-brand"
                aria-hidden="true"
              />
            </summary>
            <p className="motion-faq-body mt-2.5 max-w-3xl text-sm leading-relaxed text-slate-600">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
