# Supreme Steroids EU — Keyword & URL Strategy

**Domain:** `https://supremesteroids.eu`
**Data Sources:** 5 SEMrush organic keyword ranking exports (`supremesteroids.to` × 3, `supremesteroids.co.uk` × 2) mapped against the live `supremesteroids.eu` Express/Inertia catalogue (466 products, 34 categories, 26 brands, 9 blog articles).

---

## 1. Executive Summary & Key Findings from `.to` and `.co.uk` Exports

1. **Strongest Non-Brand Commercial Opportunities (Striking Distance #5–#25):**
   - **Anavar (Oxandrolone):** `buy anavar uk` (#5, 390/mo), `anavar in uk` (#12, 210/mo), `anavar uk for sale` (#12, 140/mo), `anavar to buy` (#13, 170/mo), `purchase anavar` (#20, 40/mo), `buying anavar` (#27, 40/mo), `anavar` / `annavar` / `oxandrolone` (high-volume head terms).
   - **Testosterone Enanthate & Blends:** `tri test 400` (#5–#6, 210/mo, KD 1–8), `test e 300` (#6, 390/mo), `testosterone e 300` (#8, 260/mo), `tri test` (#13–#29, 170–210/mo), `test enanthate uk` (#20, 90/mo), `test 300` (#21, 390/mo), `test 200` (#21, 110/mo), `test 400` (#23–#24, 110–140/mo).
   - **Oral Steroids & Fat Loss:** `winstrol tablets` (#13, 170/mo), `dianabol tablets price` (#15, 320/mo), `dianabol tablet` (#24, 140/mo), `dianabol purchase` (#32, 140/mo), `dianabol for sale` (#37, 210/mo), `clenbuterol tablet price` (#22, 110/mo), `buy clenbuterol` (#68, 210/mo).
   - **Sustanon & Ancillaries:** `price of sustanon 250` (#22, 110/mo), `needles for steroid injections` (#39, 170/mo), `buy cabergoline` (#58, 140/mo), `buy testosterone gel` (#62, 320/mo), `samarth hcg 5000iu` (#5, 50/mo), `mtren` (#7, 140–260/mo).
   - **Lab / Brand Demand:** `hemi pharma` (#9–#11, 590/mo, KD 0–11), `deus medical` (#13, 210/mo), `proper labs` (#30, 140/mo, KD 3), `pharmaqo` (`pharmaqo.to` #59, 70/mo).
   - **Comparison / Editorial Demand:** `primobolan vs masteron` (#19, 210/mo), `masteron vs primo` (#24, 260/mo).

2. **Technical & Indexing Pitfalls to Prevent on `supremesteroids.eu`:**
   - **Faceted & Paginated Index Bloat:** `.to` and `.co.uk` had dozens of parameterized URLs indexed (`?filter_brand=...`, `?page_products_selection...`, `/shop/page/2/`), diluting PageRank and causing brand cannibalization across 20+ URLs.
   - **Utility Pages Indexed:** `.co.uk` had `/cart`, `/auth`, and `/xmas-updates` ranking for branded queries instead of the homepage.
   - **Duplicate Category Slug:** `supremesteroids.eu` exposed both `/category/sarms-uk` (in sitemap) and `/category/sarms-eu` (alias route). Fix: 301 redirect `/category/sarms-uk` → `/category/sarms-eu` and list only `/category/sarms-eu` in `sitemap.xml`.
   - **Strict Robots Policy on `supremesteroids.eu`:**
     - Clean canonical routes (`/`, `/shop`, `/category/:slug`, `/brand/:slug`, `/product/:slug`, `/bundles`, `/lab-tests`, `/reviews`, `/blog`, `/blog/:slug`, policy pages) → `index,follow` with self-referencing canonical.
     - Filtered, sorted, or paginated listing views (`?sort=`, `?brand=`, `?category=`, `?page=2+`, `?min_price=`, `?max_price=`, `?collection=`, `?availability=`) → `noindex,follow` with canonical pointing to the clean base URL.
     - Transactional, search, auth, and utility routes (`/search`, `/compare`, `/cart`, `/checkout*`, `/login`, `/register`, `/forgot-password`, `/account*`, `/orders*`, `/design-system`, 404s) → `noindex,nofollow`.

---

## 2. Keyword-to-URL Mapping (`supremesteroids.eu`)

### A. Core Storefront Pages

| Target URL | Primary Keyword | Secondary / Supporting Keywords | Target Intent | Priority |
|---|---|---|---|---|
| `/` | `supreme steroids` | `supremesteroids`, `buy steroids online`, `steroids europe`, `buying steroids online` | Brand / Commercial | High |
| `/shop` | `buy steroids online` | `steroids online`, `oral and injectable steroids`, `sarms`, `peptides`, `pct` | Transactional | High |
| `/bundles` | `steroid bundles` | `cutting stack`, `bulking stack`, `pct bundle`, `peptide stack` | Commercial | Medium |
| `/lab-tests` | `lab tested steroids` | `batch verification`, `coa lookup`, `authentic pharmaqo`, `proper labs verification` | Informational / Trust | Medium |
| `/reviews` | `supreme steroids reviews` | `supremesteroids reviews`, `verified eu delivery reviews` | Commercial / Trust | Medium |
| `/faq` | `supreme steroids faq` | `how to order steroids eu`, `discreet eu shipping`, `crypto discount` | Informational | Medium |
| `/returns-refunds` | `supreme steroids returns` | `return policy`, `eu reshipment policy` | Informational | Low |

### B. High-Opportunity Category Pages

| Target URL | Primary Keyword | Secondary Keywords | Current `.uk`/`.to` Best Rank | Priority |
|---|---|---|---|---|
| `/category/anavar` | `buy anavar` | `anavar for sale`, `purchase anavar`, `buying anavar`, `oxandrolone`, `anavar 10mg`, `anavar 50mg` | #5 (`buy anavar uk`) | **High** |
| `/category/dianabol` | `dianabol tablets price` | `dianabol for sale`, `dianabol purchase`, `dianabol tablet`, `methandienone`, `buy dianabol` | #15 (`dianabol tablets price`) | **High** |
| `/category/winstrol` | `winstrol tablets` | `winstrol steroids`, `steroids winstrol`, `stanozolol`, `buy winstrol` | #13 (`winstrol tablets`) | **High** |
| `/category/clenbuterol` | `clenbuterol tablet price` | `buy clenbuterol`, `clenbuterol 40mcg`, `clenbuterol tablets` | #22 (`clenbuterol tablet price`) | **High** |
| `/category/sustanon` | `price of sustanon 250` | `testosterone sustanon`, `sustanon 250`, `buy sustanon 250` | #22 (`price of sustanon 250`) | **High** |
| `/category/testosterone-enanthate` | `testosterone enanthate` | `enanthate test`, `test e 300`, `testosterone e 300`, `test 300` | #6–#20 | **High** |
| `/category/testosterone-cypionate` | `testosterone cypionate` | `test cypionate`, `test 200`, `testosterone cypionate 200` | #21 (`test 200`) | **High** |
| `/category/tri-ester` | `tri test 400` | `tri ester test 400`, `test 400 steroid`, `tri test` | #5 (`tri test 400`) | **High** |
| `/category/testosterone` | `buy testosterone` | `testosterone injections`, `testosterone gel`, `injectable testosterone` | #20–#62 | **High** |
| `/category/peptides` | `supreme peptides` | `buy peptides eu`, `bpc 157`, `tb 500`, `tirzepatide`, `research peptides` | #24–#30 (`supremepeptides`) | **High** |
| `/category/needles-and-syringes` | `needles for steroid injections` | `steroid injection needles`, `syringes eu`, `b braun needles` | #39 (`needles for steroid injections`) | **Medium** |
| `/category/oral-steroids` | `oral steroids` | `buy oral steroids`, `anavar`, `dianabol`, `winstrol`, `turinabol`, `anadrol` | Branded #34 | **High** |
| `/category/injectable-steroids` | `injectable steroids` | `buy injectable steroids`, `testosterone`, `trenbolone`, `masteron`, `primobolan` | Branded #5 | **High** |
| `/category/pct` | `post cycle therapy` | `pct products`, `nolvadex`, `clomid`, `hcg 5000iu`, `arimidex`, `cabergoline` | Branded #6 | **High** |
| `/category/sarms-eu` | `buy sarms eu` | `sarms europe`, `rad 140`, `mk 677`, `lgd 4033`, `imuscle sarms` | Branded #9 | **Medium** |
| `/category/fat-burner` | `fat burners` | `cutting steroids`, `t3`, `clenbuterol`, `weight loss` | Branded #5 | **Medium** |
| `/category/bulking` | `bulking steroids` | `mass building steroids`, `dianabol`, `anadrol`, `decanoate`, `sustanon` | Branded #40 | **Medium** |
| `/category/masteron` | `masteron` | `masteron propionate`, `masteron enanthate`, `drostanolone` | #19–#24 (via blog) | **Medium** |
| `/category/primobolan` | `primobolan` | `methenolone enanthate`, `primo e 100`, `buy primobolan` | #19–#24 (via blog) | **Medium** |
| `/category/trenbolone` | `trenbolone` | `trenbolone acetate`, `trenbolone enanthate`, `trenbolone hex`, `mtren` | #7 (`mtren`) | **Medium** |

### C. High-Opportunity Brand Pages

| Target URL | Primary Keyword | Secondary Keywords | Current `.uk`/`.to` Best Rank | Priority |
|---|---|---|---|---|
| `/brand/hemi-pharma` | `hemi pharma` | `hemi pharma steroids`, `hemi pharma test enanthate`, `hemi pharma hcg` | #9–#11 (590/mo, KD 0–11) | **High** |
| `/brand/deus-medical` | `deus medical` | `deus medical eu`, `deus medical sarms`, `deus medical peptides` | #13 (210/mo) | **High** |
| `/brand/proper-labs` | `proper labs` | `proper labs steroids`, `proper labs test enanthate`, `proper labs anavar` | #30 (140/mo, KD 3) | **High** |
| `/brand/pharmaqo-labs` | `pharmaqo labs` | `pharmaqo`, `pharmaqo test e 300`, `pharmaqo tri test 400`, `pharmaqo anavar` | #5–#6 (product pages) | **High** |
| `/brand/intex-pharma` | `intex pharma` | `intex pharma mtren`, `intex pharma t400`, `intex pharma peptides` | #7 (`mtren`) | **Medium** |
| `/brand/samarth` | `samarth hcg 5000iu` | `samarth pharma`, `hcg eutrig hp 5000 iu` | #5 (50/mo, KD 0) | **Medium** |
| `/brand/syncom-labs` | `syncom labs` | `syncom labs test enanthate`, `syncom labs dianabol`, `syncom labs winstrol` | #20 (`test enanthate uk`) | **Medium** |
| `/brand/sopharma` | `sopharma` | `sopharma clenbuterol`, `sopharma eu` | Branded #6 | **Low** |

### D. Hero Product Pages (Direct Striking-Distance Targets)

| Target URL | Primary Keyword | Secondary Keywords | Current Rank | Priority |
|---|---|---|---|---|
| `/product/tri-ester-test-400-pharmaqo-labs` | `tri test 400` | `tri ester test 400`, `test 400 steroid`, `pharmaqo tri test 400` | #5–#6 (210/mo, KD 1–8) | **High** |
| `/product/testosterone-e-300-test-e-pharmaqo-labs` | `test e 300` | `testosterone e 300`, `pharmaqo test e 300`, `testosterone enanthate 300` | #6–#8 (390/mo) | **High** |
| `/product/testosterone-enanthate-300-proper-labs` | `test 300` | `proper labs testosterone enanthate 300`, `testosterone enanthate 300` | #21 (390/mo) | **High** |
| `/product/testosterone-cypionate-200-proper-labs` | `proper labs testosterone cypionate 200` | `proper labs`, `testosterone cypionate 200mg` | #30 (140/mo) | **Medium** |
| `/product/testex-c-200-pharmaqo-labs` | `test 200` | `testex c 200`, `pharmaqo testex c 200` | #21 (110/mo) | **Medium** |
| `/product/testo-enan-300-testosterone-enanthate-syncom-labs` | `testo enan 300` | `syncom labs testosterone enanthate`, `test enanthate 300` | #20 (90/mo) | **Medium** |
| `/product/intex-pharma-mtren-i` | `mtren` | `m tren`, `intex mtren injectable`, `methyltrienolone` | #7 (140–260/mo) | **High** |
| `/product/intex-pharma-mtren-1` | `mtren oral` | `intex mtren 1mg`, `methyltrienolone tablets` | #43 (50/mo) | **Medium** |
| `/product/hcg-eutrig-hp-5000-iu` | `samarth hcg 5000iu` | `hcg eutrig hp 5000 iu`, `samarth pharma hcg` | #5 (50/mo, KD 0) | **High** |
| `/product/cabaser-cabergolin` | `buy cabergoline` | `cabaser cabergoline`, `cabergoline 1mg`, `prolactin support` | #58 (140/mo, KD 6) | **Medium** |
| `/product/testosterone-gel-5g-x14` | `buy testosterone gel` | `testosterone gel 5g`, `transdermal testosterone gel` | #62 (320/mo) | **Medium** |
| `/product/clenbuterol-pharmaqo-labs` | `buy clenbuterol` | `clenbuterol pharmaqo labs`, `clen 40mcg` | #68 (210/mo, KD 0) | **Medium** |
| `/product/anavar-10mg-pharmaqo-labs` | `anavar 10mg` | `pharmaqo anavar 10mg`, `oxandrolone 10mg` | Category #5 | **High** |
| `/product/anavar-50mg-pharmaqo-labs` | `anavar 50mg` | `pharmaqo anavar 50mg`, `oxandrolone 50mg` | Category #5 | **High** |
| `/product/superbolan-400-pharmaqo-labs` | `superbolan 400` | `pharmaqo superbolan 400` | #1 (`supreme steroids to`) | **Medium** |

### E. Editorial / Blog Pages

| Target URL | Primary Keyword | Secondary Keywords | Current Rank | Priority |
|---|---|---|---|---|
| `/blog/primobolan-vs-masteron-which-one-is-better-for-cutting-goals` | `primobolan vs masteron` | `masteron vs primo`, `primobolan or masteron for cutting` | #19 & #24 (210–260/mo) | **High** |

---

## 3. Catalogue & Content Gaps Identified

1. **Rohm Labs (`rohm steroids` #2, `rhom labs` #4, `r.o.h.m labs` #11, `rohm anavar` #6, `rohm labs` #13):**
   - Combined search volume > 1,300/mo with near-zero Keyword Difficulty (KD 0–10).
   - **Gap:** Rohm Labs is not currently stocked in `reference-full-catalogue.json`. If Rohm Labs products are added to EU inventory, create `/brand/rohm-labs` immediately.
2. **Deus Medical Tirzepatide (`deus medical` #13 on `.co.uk`):**
   - `.eu` stocks Hemi Pharma and Intex Pharma Tirzepatide, plus other Deus Medical SKUs. Adding Deus Medical Tirzepatide (or cross-linking `/brand/deus-medical` and `/category/peptides`) closes this gap.
3. **Product Name Data Bug:**
   - `/product/dianabol-10mg-pharmaqo-labs` currently has the scraped name `"Dianabol & Anabolic Steroids Glossary"` in `reference-full-catalogue.json`. Overriding its SEO title to `Dianabol 10mg – Pharmaqo Labs | Supreme Steroids EU` protects CTR immediately, and the underlying JSON name should be cleaned up on the next catalogue refresh.
