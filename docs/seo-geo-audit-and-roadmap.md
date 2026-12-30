# SEO + GEO Complete Audit & 30/60/90-Day Roadmap — Supreme Steroids EU

**Domain:** `https://supremesteroids.eu`
**Audit Date:** 2026-12-30
**Stack:** Express + Inertia.js + React 19 + Tailwind CSS v4 (SSR HTML meta/schema injection in `server.ts`, deployed via `Dockerfile.vercel`).

---

## 1. Area Scores & Pass/Fail Matrix

| Area | Score | Status | Key Evidence |
|---|---|---|---|
| **Crawling & Indexing** | **95/100** | Pass | Dynamic `/sitemap.xml` + `/sitemap-products.xml`, `/robots.txt` with AI search bot rules, `noindex,follow` on faceted/paginated listings, `noindex,nofollow` on utility/checkout/API/invoice routes, 301 `/category/sarms-uk` → `/category/sarms-eu` |
| **On-Page SEO & Keyword Map** | **92/100** | Pass | Keyword-mapped overrides for Homepage, `/shop`, `/wholesale`, `/deals`, 20 categories, 7 brands, 16 hero products, and top blog guide (`docs/seo-keyword-url-strategy.md` + `docs/keyword_map.csv`) |
| **Structured Data (JSON-LD)** | **94/100** | Pass | Connected `@id` graph (`#organization`, `#website`, `#product`), `Product` + dynamic `OfferShippingDetails`, `BreadcrumbList`, `FAQPage`, `Article`, `CollectionPage` |
| **GEO / AI Search Readiness** | **90/100** | Pass | Server-rendered `<title>`, `<meta>`, `AnswerCapsule` blocks, explicit `OAI-SearchBot`/`PerplexityBot`/`Claude-SearchBot`/`Bingbot` allow rules, live `/llms.txt` route, 25-prompt citation baseline (`docs/ai-citation-baseline.csv`) |
| **Performance & UX** | **91/100** | Pass | Zero-library CSS-first compositor-only animations (`motion.css`), lazy-loaded `LiveSocialProof`, preloaded hero logo, Web App Manifest (`/site.webmanifest`) |

---

## 2. Owner Action List (Outside Code)
1. **Google Search Console:** Verify `supremesteroids.eu` (DNS TXT) and submit `https://supremesteroids.eu/sitemap.xml` and `https://supremesteroids.eu/sitemap-products.xml`.
2. **Bing Webmaster Tools:** Verify `supremesteroids.eu` and submit `/sitemap.xml` (feeds Bing, Microsoft Copilot, and several AI search engines).
3. **GA4 AI Referral Segment:** Create a custom channel group matching referrals from `chatgpt.com`, `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`, and `claude.ai`.
4. **Resend DNS Verification:** Add SPF, DKIM, and DMARC records for `supremesteroids.eu` (or `mail.supremesteroids.eu`) in your registrar.
5. **Catalog Gap Closure:** Consider adding **Rohm Labs** SKUs (1,300+ monthly searches, KD 0–10) and fixing the scraped name on `/product/dianabol-10mg-pharmaqo-labs`.

---

## 3. 30 / 60 / 90-Day SEO + GEO Roadmap
- **Days 1–30:** Submit sitemaps to GSC & Bing; run initial 25-prompt AI citation check in `docs/ai-citation-baseline.csv`; monitor index coverage to confirm zero parameterized/cart URLs enter the index; publish January Payday promo (`2027-01-25`).
- **Days 31–60:** Expand unique 150–250 word editorial guides on top 10 category pages (`Anavar`, `Dianabol`, `Winstrol`, `Testosterone Enanthate`, `Sustanon`, `Peptides`, `PCT`); publish 2 comparison guides (e.g. `Testosterone Enanthate vs Cypionate`, `Anavar vs Winstrol for Cutting`).
- **Days 61–90:** Re-run `docs/ai-citation-baseline.csv` across all 6 AI engines and compare mention/citation rates; audit GSC striking-distance queries (positions 4–15) and refine internal links + H2s; launch Spring Cutting Prep seasonal campaign (`2027-03-01`).
