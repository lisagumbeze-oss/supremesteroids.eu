import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight, Compass } from 'lucide-react';

interface LinkMeshData {
  internal: Array<{ target: string; anchor: string; intent?: string }>;
  outbound: Array<{ url: string; anchor: string; domain: string }>;
}

const EXCLUDED_MESH_PREFIXES = [
  '/cart',
  '/checkout',
  '/account',
  '/orders',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/search',
  '/compare',
  '/admin',
  '/design-system',
];

export function InternalLinkMesh() {
  const page = usePage<{ link_mesh?: LinkMeshData | null }>();
  const mesh = page.props.link_mesh;
  const currentPath = (page.url || '/').split('?')[0];

  if (!mesh) return null;
  if (EXCLUDED_MESH_PREFIXES.some((prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`))) {
    return null;
  }

  // Filter out self-links so a page never links to itself
  const internalLinks = (mesh.internal ?? []).filter((item) => item.target !== currentPath);
  const outboundLinks = mesh.outbound ?? [];

  if (internalLinks.length === 0 && outboundLinks.length === 0) return null;

  return (
    <section
      aria-label="Related catalogue guides and references"
      className="mt-14 border-t border-slate-200 pt-8 text-xs text-slate-600"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {internalLinks.length > 0 ? (
          <div className="lg:col-span-8">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              <Compass className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Explore European Catalogue
            </p>
            <nav aria-label="Related topics" className="mt-3 flex flex-wrap gap-2">
              {internalLinks.map((link) => (
                <Link
                  key={link.target}
                  href={link.target}
                  data-autolink="1"
                  prefetch="hover"
                  cacheFor="2m"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-brand/50 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {link.anchor}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}

        {outboundLinks.length > 0 ? (
          <div className="border-t border-slate-100 pt-5 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              External Standards &amp; References
            </p>
            <ul className="mt-2.5 space-y-1.5">
              {outboundLinks.map((ext) => (
                <li key={ext.url}>
                  <a
                    href={ext.url}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-start gap-1 text-xs text-slate-600 hover:text-brand hover:underline"
                  >
                    <span>{ext.anchor}</span>
                    <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
