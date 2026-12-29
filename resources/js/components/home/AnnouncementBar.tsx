import { usePage } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';

export function AnnouncementBar() {
  const page = usePage<{
    chrome?: { announcement?: { enabled?: boolean; message?: string } | null };
    cart?: { shipping_eligibility?: { free_shipping_threshold?: string } };
  }>();
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(false);
  const announcement = page.props.chrome?.announcement;
  const threshold = page.props.cart?.shipping_eligibility?.free_shipping_threshold ?? '351.00';

  if (dismissed || !announcement?.enabled || !announcement.message) {
    return null;
  }

  return (
    <div className="bg-brand px-3 py-1.5 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3">
        <p className="min-w-0 truncate text-center text-xs font-medium tracking-wide">
          {t('announcement.bar', { threshold })}
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="shrink-0 rounded p-0.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
