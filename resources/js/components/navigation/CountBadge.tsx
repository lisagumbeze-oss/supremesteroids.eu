import { useEffect, useRef, useState } from 'react';

export function CountBadge({ count, label }: { count: number; label: string }) {
  const prevRef = useRef(count);
  const [bumpKey, setBumpKey] = useState(0);

  useEffect(() => {
    if (count > prevRef.current) {
      setBumpKey((k) => k + 1);
    }
    prevRef.current = count;
  }, [count]);

  return (
    <span
      key={bumpKey}
      className={`absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[11px] font-bold text-white ${
        count > 0 ? (bumpKey > 0 ? 'motion-badge-bump' : '') : 'invisible'
      }`}
      aria-hidden={count === 0}
    >
      <span className="sr-only">{label}: </span>
      {count}
    </span>
  );
}
