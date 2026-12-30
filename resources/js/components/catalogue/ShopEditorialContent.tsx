import { Link } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, Truck } from 'lucide-react';

export function ShopEditorialContent() {
  const mainCategories = [
    { name: 'Oral Steroids', desc: 'Anavar, Dianabol, Winstrol, Turinabol, and Anadrol tablets priced in EUR.', url: '/category/oral-steroids' },
    { name: 'Injectable Steroids', desc: 'Testosterone Enanthate, Sustanon 250, Tri Test 400, Masteron, and Primobolan.', url: '/category/injectable-steroids' },
    { name: 'Anavar (Oxandrolone)', desc: 'Batch-verifiable Anavar 10mg and 50mg tablets from Pharmaqo & Proper Labs.', url: '/category/anavar' },
    { name: 'Testosterone Enanthate', desc: 'Test E 300 vials and ampoules from Pharmaqo, Proper Labs, Hemi Pharma & Syncom.', url: '/category/testosterone-enanthate' },
    { name: 'Post Cycle Therapy (PCT)', desc: 'Recovery essentials including Nolvadex, Clomid, Arimidex, Cabergoline, and HCG.', url: '/category/pct' },
    { name: 'Peptides EU', desc: 'BPC-157, TB-500, Tirzepatide, Semaglutide, and cellular recovery peptides.', url: '/category/peptides' },
    { name: 'SARMs EU', desc: 'Selective androgen receptor modulators including RAD-140, MK-677, and LGD-4033.', url: '/category/sarms-eu' },
    { name: 'Needles & Syringes', desc: 'Sterile B Braun syringes, drawing needles, and injection supplies.', url: '/category/needles-and-syringes' },
  ];

  const compoundQuickLinks = [
    { name: 'Dianabol Tablets', url: '/category/dianabol' },
    { name: 'Winstrol Tablets', url: '/category/winstrol' },
    { name: 'Clenbuterol 40mcg', url: '/category/clenbuterol' },
    { name: 'Sustanon 250', url: '/category/sustanon' },
    { name: 'Tri Test 400', url: '/category/tri-ester' },
    { name: 'Testosterone Cypionate', url: '/category/testosterone-cypionate' },
    { name: 'Primobolan', url: '/category/primobolan' },
    { name: 'Masteron', url: '/category/masteron' },
    { name: 'Trenbolone', url: '/category/trenbolone' },
    { name: 'Primobolan vs Masteron Guide', url: '/blog/primobolan-vs-masteron-which-one-is-better-for-cutting-goals' },
  ];

  const premiumBrands = [
    { name: 'Pharmaqo Labs', slug: 'pharmaqo-labs' },
    { name: 'Proper Labs', slug: 'proper-labs' },
    { name: 'Hemi Pharma', slug: 'hemi-pharma' },
    { name: 'Deus Medical', slug: 'deus-medical' },
    { name: 'Intex Pharma', slug: 'intex-pharma' },
    { name: 'Syncom Labs', slug: 'syncom-labs' },
    { name: 'Samarth Pharma', slug: 'samarth' },
    { name: 'Beligas Pharmaceuticals', slug: 'beligas-pharmaceuticals' },
    { name: 'IMUSCLE SARMs', slug: 'imuscle-sarms' },
    { name: 'Sopharma', slug: 'sopharma' },
  ];

  const buyingSteps = [
    { step: '01', title: 'Select compounds', desc: 'Browse verified listings priced clearly in EUR (1 GBP = 1.17 EUR conversion basis).' },
    { step: '02', title: 'Add to basket', desc: 'Review live stock status and add items directly to your EU basket.' },
    { step: '03', title: 'EU dispatch', desc: 'Plain, unmarked parcels dispatched within 1–2 working days with full tracking.' },
    { step: '04', title: 'Pay in EUR or crypto', desc: 'Complete orders via SEPA bank transfer (orders €117.00+) or BTC/ETH/USDT.' },
  ];

  const benefits = [
    'All catalogue prices displayed transparently in EUR',
    'Free EU Standard Delivery on orders over €351.00',
    'Plain, unbranded packaging with zero external product references',
    'Tracked delivery across 27 EU member states & Europe',
    'Responsive EU support desk at info@supremesteroids.eu',
    'Batch-verifiable products from established manufacturers',
  ];

  return (
    <section className="mt-16 border-t border-slate-200 pt-14">
      <div className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">European Catalogue Guide</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Supreme Steroids EU — Structured Sourcing &amp; Discreet Dispatch
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          Explore oral, injectable, peptide, SARM, and PCT lines priced in euros with exact two-decimal conversion (<span className="font-mono">1 GBP = 1.17 EUR</span>) and tracked delivery across the European Union.
        </p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {mainCategories.map((cat) => (
          <Link
            key={`${cat.name}-${cat.url}`}
            href={cat.url}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand/40"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900 group-hover:text-brand">{cat.name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{cat.desc}</p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand">
              Browse <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Popular searches:</span>
        {compoundQuickLinks.map((item) => (
          <Link
            key={item.url}
            href={item.url}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-brand/40 hover:text-brand"
          >
            {item.name}
          </Link>
        ))}
      </div>

      <div className="mt-12 grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:grid-cols-2">
        <div>
          <h3 className="text-lg font-bold text-slate-900">How EU ordering works</h3>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {buyingSteps.map((s) => (
              <div key={s.step} className="border-t border-slate-100 pt-3">
                <p className="font-mono text-xs font-semibold text-brand">{s.step}</p>
                <h4 className="mt-1 text-sm font-semibold text-slate-900">{s.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-brand" aria-hidden="true" />
            <h3 className="text-lg font-bold text-slate-900">Storefront standards</h3>
          </div>
          <ul className="mt-4 space-y-2.5">
            {benefits.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-600">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-4">
            {premiumBrands.map((b) => (
              <Link key={b.slug} href={`/brand/${b.slug}`} className="text-xs font-medium text-slate-600 hover:text-brand">
                {b.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
