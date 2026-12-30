/**
 * Lightweight, zero-dependency motion observer for Supreme Steroids EU.
 * - Single shared IntersectionObserver for [data-animate] & [data-stagger]
 * - Unobserves immediately after first reveal
 * - Pauses off-screen hero marquee via data-offscreen="true"
 * - Toggles sticky header elevation via 1px sentinel (no scroll listeners)
 * - Respects prefers-reduced-motion, Save-Data, and html[data-motion="off"]
 */

function prefersReducedMotionOrSaveData(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.getAttribute('data-motion') === 'off') return true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return true;
  return false;
}

export function initMotionObservers(): () => void {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return () => {};
  }

  const root = document.documentElement;
  const cleanups: Array<() => void> = [];

  // 1. Sticky header scrolled elevation sentinel (always cheap, even in reduced motion)
  const sentinel = document.querySelector<HTMLElement>('[data-header-sentinel]');
  const header = document.querySelector<HTMLElement>('.motion-header');
  if (sentinel && header) {
    const headerObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        header.setAttribute('data-scrolled', entry.isIntersecting ? 'false' : 'true');
      },
      { threshold: 0 },
    );
    headerObserver.observe(sentinel);
    cleanups.push(() => headerObserver.disconnect());
  }

  // 2. Pause off-screen hero marquee to save CPU/battery
  const marquees = Array.from(document.querySelectorAll<HTMLElement>('.hero-marquee-wrap'));
  if (marquees.length > 0) {
    const marqueeObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          (entry.target as HTMLElement).setAttribute('data-offscreen', entry.isIntersecting ? 'false' : 'true');
        }
      },
      { threshold: 0 },
    );
    for (const el of marquees) {
      marqueeObserver.observe(el);
    }
    cleanups.push(() => marqueeObserver.disconnect());
  }

  // 3. Scroll reveals (skip hiding entirely if reduced motion or save-data)
  const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-animate], [data-stagger]'));
  if (prefersReducedMotionOrSaveData() || targets.length === 0) {
    root.classList.remove('motion-ready');
    for (const el of targets) {
      el.setAttribute('data-animated', 'true');
    }
    return () => {
      for (const fn of cleanups) fn();
    };
  }

  root.classList.add('motion-ready');

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.setAttribute('data-animated', 'true');
        observer.unobserve(el);
      }
    },
    {
      threshold: 0.1,
      rootMargin: '0px 0px -36px 0px',
    },
  );

  for (const el of targets) {
    if (el.getAttribute('data-animated') === 'true') continue;
    // Immediately reveal elements already above/inside the initial viewport
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.94) {
      el.setAttribute('data-animated', 'true');
    } else {
      revealObserver.observe(el);
    }
  }

  cleanups.push(() => revealObserver.disconnect());

  return () => {
    for (const fn of cleanups) fn();
  };
}
