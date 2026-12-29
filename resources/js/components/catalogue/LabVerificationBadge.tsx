import { Link } from '@inertiajs/react';
import { CheckCircle2, FlaskConical, ShieldCheck, Star } from 'lucide-react';

export function StarRating({ rating, size = 'sm' }: { rating: number; size?: 'xs' | 'sm' | 'md' }) {
  const clamped = Math.max(0, Math.min(5, rating));
  const iconClass = size === 'xs' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${clamped.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((index) => {
        const filled = index <= Math.round(clamped);
        return (
          <Star
            key={index}
            className={`${iconClass} ${filled ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
            aria-hidden="true"
          />
        );
      })}
    </span>
  );
}

export function LabVerificationBadge({
  batchNumber,
  reference,
  compact = false,
}: {
  batchNumber?: string | null;
  reference?: string | null;
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border border-emerald-200/80 bg-emerald-50/50 ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <span>Laboratory Test Verification</span>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-800/80">
              HPLC purity &amp; identity screened · Sealed factory packaging
            </p>
          </div>
        </div>
        <Link
          href={batchNumber ? `/lab-tests?q=${encodeURIComponent(batchNumber)}` : reference ? `/lab-tests?q=${encodeURIComponent(reference)}` : '/lab-tests'}
          className="shrink-0 text-[11px] font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-950"
        >
          {batchNumber || reference ? 'Verify lot' : 'Standards'}
        </Link>
      </div>

      {batchNumber || reference ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-emerald-200/70 pt-2.5 text-[11px] text-emerald-900/90">
          {batchNumber ? (
            <Link
              href={`/lab-tests?q=${encodeURIComponent(batchNumber)}`}
              className="hover:text-emerald-950 hover:underline"
            >
              Batch:{' '}
              <span className="font-mono font-semibold tabular-nums">{batchNumber}</span>
            </Link>
          ) : null}
          {reference ? (
            <Link
              href={`/lab-tests?q=${encodeURIComponent(reference)}`}
              className="hover:text-emerald-950 hover:underline"
            >
              Ref:{' '}
              <span className="font-mono font-semibold tabular-nums">{reference}</span>
            </Link>
          ) : null}
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Tamper-evident seal
          </span>
        </div>
      ) : null}
    </div>
  );
}
