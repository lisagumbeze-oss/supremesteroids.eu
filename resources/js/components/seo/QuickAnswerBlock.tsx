import { Link, usePage } from '@inertiajs/react';

export interface QuickAnswerData {
  question: string;
  answer: string;
  linkHref?: string | null;
  linkLabel?: string | null;
}

export function QuickAnswerBlock() {
  const page = usePage<{ quick_answer?: QuickAnswerData | null }>();
  const qa = page.props.quick_answer;
  if (!qa || !qa.question || !qa.answer) return null;

  return (
    <section
      aria-labelledby="quick-answer-heading"
      data-qa-auto="1"
      className="quick-answer mb-6 rounded-xl border border-blue-200/80 border-l-4 border-l-brand bg-blue-50/50 px-5 py-4 text-slate-800"
    >
      <h2 id="quick-answer-heading" className="text-sm font-bold leading-snug text-slate-900 sm:text-[15px]">
        <span className="mr-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-brand">
          Quick answer:
        </span>
        {qa.question}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
        {qa.answer}{' '}
        {qa.linkHref && qa.linkLabel ? (
          <Link href={qa.linkHref} className="font-semibold text-brand hover:underline">
            {qa.linkLabel}.
          </Link>
        ) : null}
      </p>
    </section>
  );
}
