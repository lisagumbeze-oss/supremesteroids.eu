import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/Button';
import { persistNewsletterSignup } from '@/lib/firestoreStore';
import type { HomepagePayload } from '@/types';

export function NewsletterSignup({ newsletter }: { newsletter: NonNullable<HomepagePayload['newsletter']> }) {
  const form = useForm({
    email: '',
    consent: false,
  });

  return (
    <section aria-labelledby="newsletter-heading" className="mt-16 rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Updates</p>
          <h2 id="newsletter-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {newsletter.heading}
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600">{newsletter.body}</p>
        </div>

        <form
          className="space-y-3 lg:col-span-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (form.data.email.trim() && form.data.consent) {
              void persistNewsletterSignup(form.data.email, 'homepage').catch(() => {
                // Express session copy still records signup
              });
            }
            form.post('/newsletter', { preserveScroll: true });
          }}
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              required
              placeholder="name@example.eu"
              autoComplete="email"
              value={form.data.email}
              onChange={(event) => form.setData('email', event.target.value)}
              className="field h-11 flex-1"
            />
            <Button type="submit" className="h-11 shrink-0 bg-brand px-6 text-white hover:bg-brand-dark" isLoading={form.processing}>
              Subscribe
            </Button>
          </div>
          {form.errors.email ? <p className="text-xs text-rose-600">{form.errors.email}</p> : null}
          <label className="flex items-start gap-2.5 text-xs text-slate-500">
            <input
              type="checkbox"
              checked={form.data.consent}
              onChange={(event) => form.setData('consent', event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-brand focus:ring-brand"
            />
            <span>I consent to receive occasional EU catalogue updates and restock notices. Unsubscribe anytime.</span>
          </label>
          {form.errors.consent ? <p className="text-xs text-rose-600">{form.errors.consent}</p> : null}
          {form.recentlySuccessful ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              Thank you — your subscription preference has been saved.
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}
