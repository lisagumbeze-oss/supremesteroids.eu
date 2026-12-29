import { Bell, CheckCircle2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { persistStockAlert } from '@/lib/firestoreStore';
import { csrfHeaders } from '@/lib/http';

type BackInStockAlertProps = {
  slug: string;
  productName: string;
  variantId?: string | null;
  initialEmail?: string;
  compact?: boolean;
  onSubscribed?: (email: string) => void;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function BackInStockAlert({
  slug,
  productName,
  variantId = null,
  initialEmail = '',
  compact = false,
  onSubscribed,
}: BackInStockAlertProps) {
  const [email, setEmail] = useState(initialEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ status: 'subscribed' | 'already_subscribed'; email: string; message: string } | null>(null);

  useEffect(() => {
    if (initialEmail && !email) {
      setEmail(initialEmail);
    }
  }, [initialEmail, email]);

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [slug, variantId]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const cleaned = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch(`/product/${encodeURIComponent(slug)}/notify`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...csrfHeaders(),
        },
        body: JSON.stringify({
          email: cleaned,
          product_variant_id: variantId || null,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        status?: 'subscribed' | 'already_subscribed';
        email?: string;
        message?: string;
        errors?: { email?: string };
      } | null;

      if (!response.ok) {
        setError(payload?.errors?.email || payload?.message || 'Could not save your alert. Please try again.');
        return;
      }

      const savedEmail = payload?.email || cleaned;
      const status = payload?.status === 'already_subscribed' ? 'already_subscribed' : 'subscribed';
      setResult({
        status,
        email: savedEmail,
        message:
          payload?.message ||
          (status === 'already_subscribed'
            ? "You're already on the restock list for this item."
            : "You'll receive a one-time email as soon as this item returns."),
      });
      if (status === 'subscribed') {
        void persistStockAlert(savedEmail, slug, productName).catch(() => {
          // Server-side alert already saved
        });
      }
      onSubscribed?.(savedEmail);
    } catch {
      setError('Could not save your alert. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div
        role="status"
        className={`rounded-xl border border-emerald-200 bg-emerald-50/75 ${compact ? 'p-3' : 'p-4'}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className={`font-bold text-emerald-950 ${compact ? 'text-xs' : 'text-sm'}`}>
              {result.status === 'already_subscribed' ? 'Alert already active' : 'Back-in-stock alert saved'}
            </p>
            <p className={`mt-0.5 leading-relaxed text-emerald-800 ${compact ? 'text-[11px]' : 'text-xs'}`}>
              {result.message}{' '}
              <span className="font-mono font-semibold text-emerald-950">{result.email}</span>
            </p>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="mt-1.5 text-[11px] font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-950"
            >
              Use another email
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-slate-50/80 ${compact ? 'p-3' : 'p-4'}`}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="flex items-start gap-2">
        <Bell className={`mt-0.5 shrink-0 text-brand ${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className={`font-bold text-slate-900 ${compact ? 'text-xs' : 'text-sm'}`}>
            Notify me when back in stock
          </p>
          <p className={`mt-0.5 text-slate-500 ${compact ? 'text-[11px]' : 'text-xs'}`}>
            One-time restock email for {productName}. No spam.
          </p>
        </div>
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className={`mt-2.5 flex gap-2 ${compact ? 'flex-col' : 'flex-col sm:flex-row'}`}
      >
        <input
          type="email"
          required
          autoComplete="email"
          aria-label={`Email for ${productName} restock alert`}
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError(null);
          }}
          className={`min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 ${
            compact ? 'h-9 text-xs' : 'h-10 text-sm'
          }`}
        />
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-slate-900 px-3.5 font-semibold text-white transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-60 ${
            compact ? 'h-9 text-xs' : 'h-10 text-sm'
          }`}
        >
          {submitting ? 'Saving…' : 'Notify me'}
        </button>
      </form>

      {error ? (
        <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
