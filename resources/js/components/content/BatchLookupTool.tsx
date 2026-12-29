import { Link } from '@inertiajs/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Mail,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatMoney } from '@/lib/money';

export type BatchLookupRecord = {
  batch_number: string;
  lab_verification_reference: string;
  sku: string;
  status: 'RECORDED';
  status_label: string;
  methodology: string;
  packaging_standard: string;
  authenticity_notes: string;
  checks: string[];
  product: {
    id: string;
    sku: string;
    name: string;
    slug: string;
    url: string;
    brand: string | null;
    brand_slug: string | null;
    category: string | null;
    price: string;
    currency: string;
    image_url: string | null;
    in_stock: boolean;
    stock_label: string;
  };
};

export function BatchLookupTool({
  initialQuery = '',
  initialMatches = [],
  sampleBatches = [],
  supportEmail = 'info@supremesteroids.eu',
}: {
  initialQuery?: string;
  initialMatches?: BatchLookupRecord[];
  sampleBatches?: BatchLookupRecord[];
  supportEmail?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [matches, setMatches] = useState<BatchLookupRecord[]>(initialMatches);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, true>>({});

  const runLookup = async (rawQuery: string) => {
    const cleaned = rawQuery.trim();
    setQuery(rawQuery);
    setErrorMsg(null);

    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      if (cleaned) {
        nextUrl.searchParams.set('q', cleaned);
      } else {
        nextUrl.searchParams.delete('q');
      }
      window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
    }

    if (!cleaned) {
      setActiveQuery('');
      setMatches([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setActiveQuery(cleaned);
    try {
      const res = await fetch(`/api/batch-lookup?q=${encodeURIComponent(cleaned)}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error('Batch lookup is temporarily unavailable. Please try again.');
      }
      const payload = (await res.json()) as { matches?: BatchLookupRecord[] };
      setMatches(Array.isArray(payload.matches) ? payload.matches : []);
    } catch (err) {
      setMatches([]);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete batch lookup.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialQuery) return;
    setQuery(initialQuery);
    setActiveQuery(initialQuery);
    setMatches(initialMatches);
  }, [initialQuery, initialMatches]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runLookup(query);
  };

  return (
    <section
      id="batch-lookup"
      aria-labelledby="batch-lookup-heading"
      className="mb-10 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Batch &amp; COA Lookup
          </p>
          <h2 id="batch-lookup-heading" className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Verify a lot code, COA reference, or SKU
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Enter the lot code printed on your carton, an HPLC reference ID, or a catalogue SKU to view authenticity checks and the linked product listing.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="batch-lookup-input" className="sr-only">
            Batch code, COA reference, or SKU
          </label>
          <input
            id="batch-lookup-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. EU-PHA-2412, HPLC-2026-0142, or SKU"
            autoComplete="off"
            spellCheck={false}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
          {query ? (
            <button
              type="button"
              onClick={() => void runLookup('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Checking…' : 'Check batch'}
        </button>
      </form>

      {sampleBatches.length > 0 ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-600">Try a catalogue lot:</span>
          {sampleBatches.slice(0, 5).map((sample) => {
            const isSelected = activeQuery.toLowerCase() === sample.batch_number.toLowerCase();
            return (
              <button
                key={`${sample.batch_number}-${sample.sku}`}
                type="button"
                onClick={() => void runLookup(sample.batch_number)}
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                  isSelected
                    ? 'border-brand bg-blue-50 text-brand'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-brand/50 hover:text-brand'
                }`}
              >
                {sample.batch_number}
              </button>
            );
          })}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <p>{errorMsg}</p>
        </div>
      ) : null}

      {activeQuery && !loading && !errorMsg ? (
        <div className="mt-6" aria-live="polite">
          {matches.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                <div>
                  <h3 className="font-semibold text-slate-900">
                    No catalogue match found for <span className="font-mono">{activeQuery}</span>
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Double-check for hyphens or typos in the lot code or SKU. Newer manufacturer batches may not yet be indexed in our online lookup — email our support desk with a photo of the outer box label and we will confirm it manually.
                  </p>
                  <a
                    href={`mailto:${supportEmail}?subject=${encodeURIComponent(`Batch Verification Request: ${activeQuery}`)}`}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    Verify with {supportEmail}
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs font-medium text-slate-500">
                Showing <span className="font-mono font-semibold text-slate-900">{matches.length}</span>{' '}
                matching catalogue {matches.length === 1 ? 'record' : 'records'} for{' '}
                <span className="font-mono font-semibold text-slate-900">{activeQuery}</span>
              </p>

              {matches.map((record) => {
                const { product } = record;
                const imgBroken = Boolean(brokenImages[product.id]);

                return (
                  <article
                    key={`${record.batch_number}-${product.id}`}
                    className="overflow-hidden rounded-xl border border-emerald-200/90 bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50/70 px-4 py-2.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                        {record.status_label}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-emerald-900/90">
                        <span>
                          Lot: <strong className="font-bold">{record.batch_number}</strong>
                        </span>
                        <span>
                          Ref: <strong className="font-bold">{record.lab_verification_reference}</strong>
                        </span>
                        <span>
                          SKU: <strong className="font-bold">{record.sku}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <Link
                          href={product.url}
                          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1.5"
                        >
                          {product.image_url && !imgBroken ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [product.id]: true }))
                              }
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                              SKU
                            </span>
                          )}
                        </Link>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                {[product.brand, product.category].filter(Boolean).join(' · ')}
                              </p>
                              <Link
                                href={product.url}
                                className="mt-0.5 block text-base font-bold text-slate-900 hover:text-brand hover:underline"
                              >
                                {product.name}
                              </Link>
                            </div>
                            <div className="text-left sm:text-right">
                              <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
                                {formatMoney(product.price, product.currency)}
                              </p>
                              <p
                                className={`text-[11px] font-medium ${
                                  product.in_stock ? 'text-emerald-700' : 'text-slate-500'
                                }`}
                              >
                                {product.stock_label}
                              </p>
                            </div>
                          </div>

                          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                            {record.authenticity_notes}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Verification standard
                          </p>
                          <p className="mt-1 text-xs font-medium text-slate-800">
                            {record.methodology}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {record.packaging_standard}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Physical box inspection
                          </p>
                          <ul className="mt-1 space-y-1">
                            {record.checks.map((item) => (
                              <li key={item} className="flex items-start gap-1.5 text-xs text-slate-600">
                                <CheckCircle2
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                                  aria-hidden="true"
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                        <a
                          href={`mailto:${supportEmail}?subject=${encodeURIComponent(`COA / Batch Enquiry: ${record.batch_number} (${record.sku})`)}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-brand"
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          Request lot-specific support
                        </a>
                        <Link
                          href={product.url}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                        >
                          View linked product
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
