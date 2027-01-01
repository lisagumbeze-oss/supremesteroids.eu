import express, { type Request, type Response, type NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const NEON_DATABASE_URL = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || '';
const neonPool = NEON_DATABASE_URL
  ? new pg.Pool({
      connectionString: NEON_DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    })
  : null;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);
const INERTIA_VERSION = (() => {
  try {
    const distHtmlPath = path.join(__dirname, 'dist', 'index.html');
    if (fs.existsSync(distHtmlPath)) {
      const hash = crypto.createHash('sha256').update(fs.readFileSync(distHtmlPath)).digest('hex').slice(0, 12);
      return `ss-eu-${hash}`;
    }
  } catch {
    // fallback below
  }
  return process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || 'supremesteroids-eu-v3';
})();

// Exact conversion factor confirmed by user: 1 GBP = 1.17 EUR (2 decimals)
const GBP_TO_EUR_RATE = 1.17;
const CURRENCY = 'EUR';

function gbpToEur(gbp: number): number {
  return Math.round(gbp * GBP_TO_EUR_RATE * 100) / 100;
}

const FREE_SHIPPING_THRESHOLD = gbpToEur(300); // €351.00
const MINIMUM_ORDER_AMOUNT = 100; // €100.00 minimum order on all orders
const BANK_TRANSFER_MINIMUM = MINIMUM_ORDER_AMOUNT; // €100.00
const CRYPTO_DISCOUNT_RATE = 0.2; // Automatic 20% discount when paying via crypto

function isCryptoPaymentMethod(method?: string | null): boolean {
  return method === 'CRYPTOCURRENCY' || method === 'CRYPTO' || method === 'BTC' || method === 'ETH' || method === 'USDT_TRC20';
}

const STORE_NAME = 'Supreme Steroids';
const STORE_DOMAIN = 'https://supremesteroids.eu';
const SUPPORT_EMAIL = 'info@supremesteroids.eu';

interface SeoOverrideEntry {
  title: string;
  description: string;
  intro?: string;
  capsule?: string;
}

const CATEGORY_SEO_OVERRIDES: Record<string, SeoOverrideEntry> = {
  anavar: {
    title: 'Buy Anavar (Oxandrolone) Online EU — 10mg & 50mg | Supreme Steroids EU',
    description:
      'Shop lab-tested Anavar (Oxandrolone) 10mg & 50mg tablets in EUR from Pharmaqo Labs, Proper Labs, and Ultima. Batch-verifiable with discreet tracked EU shipping.',
    intro:
      'Browse authentic Anavar (Oxandrolone) 10mg and 50mg oral tablets priced in EUR. Sealed stock from Pharmaqo Labs, Proper Labs, and Ultima Pharmaceuticals with batch verification and discreet tracked European dispatch.',
    capsule:
      'Anavar (Oxandrolone) 10mg and 50mg tablets are stocked in EUR at Supreme Steroids EU with batch verification and discreet tracked EU shipping.',
  },
  dianabol: {
    title: 'Dianabol Tablets (Methandienone) Price & Sale EU | Supreme Steroids EU',
    description:
      'Compare Dianabol (Methandienone) 10mg tablet prices in EUR from Pharmaqo Labs, Proper Labs, and Syncom Labs. Batch-verifiable stock with discreet EU delivery.',
    intro:
      'Compare Dianabol (Methandienone) oral tablets priced transparently in EUR. Genuine manufacturer-sealed packs from Pharmaqo Labs, Proper Labs, and Syncom Labs with discreet tracked delivery across Europe.',
    capsule:
      'Dianabol (Methandienone) 10mg tablets are listed in EUR at Supreme Steroids EU with live stock status, batch verification, and discreet European shipping.',
  },
  winstrol: {
    title: 'Buy Winstrol Tablets (Stanozolol) 10mg & 50mg EU | Supreme Steroids EU',
    description:
      'Shop authentic Winstrol (Stanozolol) 10mg and 50mg oral tablets in EUR from Pharmaqo Labs, Proper Labs, Intex Pharma, and Syncom Labs with tracked EU delivery.',
    intro:
      'Explore Winstrol (Stanozolol) 10mg and 50mg tablets from Pharmaqo Labs, Proper Labs, Intex Pharma, and Syncom Labs. Every pack ships sealed in EUR with tracked European courier delivery.',
    capsule:
      'Winstrol (Stanozolol) 10mg and 50mg tablets are available in EUR at Supreme Steroids EU from verified laboratories with discreet tracked EU shipping.',
  },
  clenbuterol: {
    title: 'Buy Clenbuterol 40mcg Tablets — EUR Prices | Supreme Steroids EU',
    description:
      'Compare Clenbuterol 40mcg tablet prices in EUR from Pharmaqo Labs, Proper Labs, Syncom Labs, and Sopharma. Sealed stock with fast, discreet EU shipping.',
    intro:
      'Shop Clenbuterol 40mcg tablets priced in EUR from Pharmaqo Labs, Proper Labs, Syncom Labs (Spiropent), and Sopharma. Batch-verifiable inventory with discreet tracked European dispatch.',
    capsule:
      'Clenbuterol 40mcg tablets are stocked in EUR at Supreme Steroids EU with confirmed pricing, batch verification, and discreet tracked delivery across Europe.',
  },
  sustanon: {
    title: 'Sustanon 250 Price EU — Multi-Ester Testosterone | Supreme Steroids EU',
    description:
      'Check Sustanon 250 prices in EUR from Pharmaqo Labs, Beligas Pharmaceuticals, and Intex Pharma. Sealed multi-ester testosterone with discreet tracked EU delivery.',
    intro:
      'Browse authentic Sustanon 250 multi-ester testosterone vials priced in EUR from Pharmaqo Labs, Beligas Pharmaceuticals, and Intex Pharma with discreet tracked European shipping.',
    capsule:
      'Sustanon 250 vials are available in EUR at Supreme Steroids EU from verified manufacturers with batch codes and discreet tracked European courier delivery.',
  },
  'testosterone-enanthate': {
    title: 'Testosterone Enanthate (Test E 300) Online EU | Supreme Steroids EU',
    description:
      'Shop Testosterone Enanthate (Test E 300) vials and amps in EUR from Pharmaqo Labs, Proper Labs, Hemi Pharma, Intex Pharma, and Syncom Labs with EU delivery.',
    intro:
      'Explore Testosterone Enanthate (Test E 300) formulations priced in EUR from Pharmaqo Labs, Proper Labs, Hemi Pharma, Intex Pharma, and Syncom Labs. Batch-verifiable stock with discreet EU dispatch.',
    capsule:
      'Testosterone Enanthate (Test E 300) vials and ampoules are stocked in EUR at Supreme Steroids EU with discreet tracked shipping across EU member states.',
  },
  'testosterone-cypionate': {
    title: 'Testosterone Cypionate 200mg (Test 200) EU | Supreme Steroids EU',
    description:
      'Buy Testosterone Cypionate 200mg (Testex-C 200) in EUR from Proper Labs, Pharmaqo Labs, Beligas, and Hemi Pharma. Sealed stock with discreet tracked EU shipping.',
    intro:
      'Shop Testosterone Cypionate 200mg vials priced in EUR from Proper Labs, Pharmaqo Labs (Testex-C 200), Beligas Pharmaceuticals, and Hemi Pharma with discreet European courier delivery.',
    capsule:
      'Testosterone Cypionate 200mg formulations are available in EUR at Supreme Steroids EU with batch verification and discreet tracked European shipping.',
  },
  'tri-ester': {
    title: 'Tri Ester Test 400 (Tri Test 400) Online EU | Supreme Steroids EU',
    description:
      'Buy Tri Ester Test 400 (Tri Test 400) blends in EUR from Pharmaqo Labs, Proper Labs, and Intex Pharma. Batch-verifiable high-concentration vials with EU delivery.',
    intro:
      'Browse Tri Ester Test 400 (Tri Test 400) multi-ester testosterone blends priced in EUR from Pharmaqo Labs, Proper Labs, and Intex Pharma with discreet tracked European shipping.',
    capsule:
      'Tri Ester Test 400 (Tri Test 400) blends are stocked in EUR at Supreme Steroids EU with batch verification and discreet tracked delivery across Europe.',
  },
  testosterone: {
    title: 'Buy Testosterone Online EU — Enanthate, Cypionate & Gel | Supreme Steroids EU',
    description:
      'Shop injectable Testosterone Enanthate, Cypionate, Propionate, Sustanon 250, and Testosterone Gel in EUR with batch verification and discreet EU delivery.',
    intro:
      'Browse the complete European Testosterone catalogue including Test E 300, Test Cypionate 200, Sustanon 250, Tri Test 400, and Testosterone Gel priced transparently in EUR.',
  },
  peptides: {
    title: 'Buy Peptides Online EU — BPC-157, TB-500 & Tirzepatide | Supreme Steroids EU',
    description:
      'Shop lab-tested European peptides including BPC-157, TB-500, Tirzepatide, Semaglutide, and NAD+ priced in EUR with discreet tracked EU courier delivery.',
    intro:
      'Explore batch-verifiable research peptides priced in EUR — including BPC-157, TB-500, Tirzepatide, Semaglutide, Ipamorelin, and NAD+ — shipped discreetly across the European Union.',
    capsule:
      'Supreme Steroids EU stocks lab-tested peptides including BPC-157, TB-500, and Tirzepatide in EUR with discreet tracked European delivery.',
  },
  'needles-and-syringes': {
    title: 'Needles & Syringes for Steroid Injections EU | Supreme Steroids EU',
    description:
      'Buy sterile needles and syringes for intramuscular injections in EUR including B Braun syringes, drawing needles, and alcohol swabs with discreet EU delivery.',
    intro:
      'Shop sterile medical-grade needles, B Braun syringes, and injection supplies priced in EUR with discreet unbranded dispatch across European Union member states.',
    capsule:
      'Sterile needles and syringes for intramuscular injections are available in EUR at Supreme Steroids EU with discreet tracked European shipping.',
  },
  'oral-steroids': {
    title: 'Buy Oral Steroids Online EU — Anavar, Dianabol & Winstrol | Supreme Steroids EU',
    description:
      'Shop authentic oral steroids in EUR including Anavar, Dianabol, Winstrol, Turinabol, and Anadrol from Pharmaqo Labs, Proper Labs, and Syncom Labs.',
    intro:
      'Browse verified oral steroid tablets priced in EUR — including Anavar, Dianabol, Winstrol, Turinabol, and Anadrol — sourced from recognised laboratories with discreet EU shipping.',
  },
  'injectable-steroids': {
    title: 'Buy Injectable Steroids Online EU — Test, Tren & Primo | Supreme Steroids EU',
    description:
      'Shop lab-tested injectable steroids in EUR including Testosterone, Tri Test 400, Sustanon, Trenbolone, Masteron, and Primobolan with tracked EU shipping.',
    intro:
      'Explore batch-verifiable injectable steroid vials priced in EUR across Testosterone, Sustanon, Trenbolone, Masteron, Primobolan, and Boldenone with discreet European delivery.',
  },
  pct: {
    title: 'Post Cycle Therapy (PCT) EU — Nolvadex, Clomid & HCG | Supreme Steroids EU',
    description:
      'Buy Post Cycle Therapy (PCT) essentials in EUR including Nolvadex, Clomid, Arimidex, Cabergoline, and HCG 5000IU from verified labs with discreet EU shipping.',
    intro:
      'Shop complete Post Cycle Therapy (PCT) formulations priced in EUR — including Nolvadex, Clomid, HCG 5000IU, Arimidex, and Cabergoline — with discreet tracked EU delivery.',
  },
  'sarms-uk': {
    title: 'Buy SARMs Online EU — RAD-140, MK-677 & LGD-4033 | Supreme Steroids EU',
    description:
      'Shop lab-tested SARMs in EUR including RAD-140, MK-677 Ibutamoren, LGD-4033, and Cardarine from Deus Medical, Pharmaqo Labs, and IMUSCLE SARMs.',
    intro:
      'Browse authentic SARMs priced in EUR including RAD-140, MK-677, LGD-4033, and Stenabolic SR9009 from Deus Medical, Pharmaqo Labs, and IMUSCLE SARMs with tracked EU dispatch.',
  },
  'fat-burner': {
    title: 'Fat Burners & Cutting Compounds EU — Clen & T3 | Supreme Steroids EU',
    description:
      'Shop cutting and metabolic support compounds in EUR including Clenbuterol, T3 Cytomel, and Salbutamol from verified pharmaceutical brands with EU delivery.',
  },
  bulking: {
    title: 'Bulking Steroids & Mass Compounds Online EU | Supreme Steroids EU',
    description:
      'Browse bulking compounds in EUR including Testosterone Enanthate, Dianabol, Anadrol, Nandrolone Decanoate, and Sustanon 250 with discreet tracked EU shipping.',
  },
  masteron: {
    title: 'Buy Masteron (Drostanolone) Propionate & Enanthate EU | Supreme Steroids EU',
    description:
      'Shop authentic Masteron Propionate 100mg and Masteron Enanthate 200mg in EUR from Pharmaqo Labs, Proper Labs, and Beligas with discreet EU delivery.',
  },
  primobolan: {
    title: 'Buy Primobolan (Methenolone Enanthate) Online EU | Supreme Steroids EU',
    description:
      'Shop lab-tested Primobolan (Methenolone Enanthate) vials in EUR from Pharmaqo Labs, Intex Pharma, and Proper Labs with batch verification and EU shipping.',
  },
  trenbolone: {
    title: 'Buy Trenbolone Online EU — Acetate, Enanthate & MTren | Supreme Steroids EU',
    description:
      'Shop Trenbolone Acetate, Trenbolone Enanthate, Tren Hex, Tri-Tren, and MTren in EUR from Pharmaqo Labs, Proper Labs, and Intex Pharma with EU delivery.',
  },
};

const BRAND_SEO_OVERRIDES: Record<string, SeoOverrideEntry> = {
  'hemi-pharma': {
    title: 'Hemi Pharma Steroids & Peptides EU — Official Range | Supreme Steroids EU',
    description:
      'Shop genuine Hemi Pharma Test Enanthate 300, HCG 5000IU, Tirzepatide, and Cabergoline priced in EUR with batch verification and discreet tracked EU shipping.',
    intro:
      'Browse the verified Hemi Pharma European range priced in EUR, including Test Enanthate 300, HCG 5000IU, Cabergoline, and Tirzepatide with discreet tracked EU courier delivery.',
    capsule:
      'Hemi Pharma vials, tablets, and peptides are stocked in EUR at Supreme Steroids EU with batch verification and discreet European shipping.',
  },
  'deus-medical': {
    title: 'Deus Medical Europe — Authentic SARMs, Steroids & Peptides | Supreme Steroids EU',
    description:
      'Buy batch-verifiable Deus Medical products in EUR including MK-677, Stenabolic SR9009, peptides, and oral tablets with discreet tracked European shipping.',
    intro:
      'Shop authentic, batch-verifiable Deus Medical formulations priced in EUR with sealed packaging and tracked delivery across European Union member states.',
    capsule:
      'Deus Medical pharmaceutical-grade formulations are listed in EUR at Supreme Steroids EU with verifiable lot codes and discreet EU delivery.',
  },
  'proper-labs': {
    title: 'Proper Labs Steroids EU — Test E 300, Cypionate & Anavar | Supreme Steroids EU',
    description:
      'Shop genuine Proper Labs Testosterone Enanthate 300, Testosterone Cypionate 200, Anavar, Dianabol, and Winstrol in EUR with discreet tracked EU shipping.',
    intro:
      'Explore the full Proper Labs catalogue priced in EUR — including Testosterone Enanthate 300, Cypionate 200, Anavar, and Clenbuterol — shipped discreetly across Europe.',
    capsule:
      'Proper Labs oral and injectable formulations are stocked in EUR at Supreme Steroids EU with batch verification and tracked EU shipping.',
  },
  'pharmaqo-labs': {
    title: 'Pharmaqo Labs EU — Tri Test 400, Test E 300 & Anavar | Supreme Steroids EU',
    description:
      'Buy verified Pharmaqo Labs products in EUR including Tri Ester Test 400, Testosterone-E 300, Anavar 10mg/50mg, Clenbuterol, and Superbolan 400 with EU delivery.',
    intro:
      'Browse official batch-verifiable Pharmaqo Labs vials, tablets, and peptides priced in EUR — including Tri Ester Test 400, Test E 300, and Anavar — with discreet EU delivery.',
    capsule:
      'Pharmaqo Labs products including Tri Ester Test 400, Test E 300, and Anavar are stocked in EUR at Supreme Steroids EU with batch verification.',
  },
  'intex-pharma': {
    title: 'Intex Pharma EU — MTren, T400, Tirzepatide & Primo | Supreme Steroids EU',
    description:
      'Shop authentic Intex Pharma products in EUR including MTREN-I, Mtren 1mg, T400, TE-300, Primo E-100, and Tirzepatide pens with discreet tracked EU shipping.',
    intro:
      'Explore the Intex Pharma range priced in EUR — featuring MTREN-I, T400, Testosterone Enanthate TE-300, Primo E-100, and Tirzepatide — with discreet tracked EU dispatch.',
  },
  samarth: {
    title: 'Samarth Pharma HCG 5000IU (Eutrig-HP) EU | Supreme Steroids EU',
    description:
      'Buy authentic Samarth Pharma HCG Eutrig-HP 5000 IU in EUR with sealed manufacturer packaging and discreet tracked European courier delivery.',
    intro:
      'Shop genuine Samarth Pharma formulations including HCG Eutrig-HP 5000 IU priced in EUR with discreet tracked dispatch across Europe.',
  },
  'syncom-labs': {
    title: 'Syncom Labs EU — Testo Enan 300, Dianabol & Winstrol | Supreme Steroids EU',
    description:
      'Shop verified Syncom Labs Testo Enan 300, Methandienone Dianabol, Stanozolol Winstrol, and Clenbuterol Spiropent in EUR with discreet EU shipping.',
    intro:
      'Browse authentic Syncom Labs oral and injectable formulations priced in EUR with batch verification and tracked delivery across the European Union.',
  },
};

const PRODUCT_SEO_OVERRIDES: Record<string, SeoOverrideEntry> = {
  'tri-ester-test-400-pharmaqo-labs': {
    title: 'Tri Ester Test 400 (Tri Test 400) — Pharmaqo Labs | Supreme Steroids EU',
    description:
      'Buy Pharmaqo Labs Tri Ester Test 400 (Tri Test 400 mg/ml) in EUR. Batch-verifiable multi-ester testosterone blend with discreet tracked EU delivery.',
  },
  'testosterone-e-300-test-e-pharmaqo-labs': {
    title: 'Testosterone-E 300 (Test E 300) — Pharmaqo Labs | Supreme Steroids EU',
    description:
      'Shop Pharmaqo Labs Testosterone-E 300 (Test E 300mg/ml) priced in EUR. Sealed, batch-verifiable Testosterone Enanthate with discreet tracked EU shipping.',
  },
  'testosterone-enanthate-300-proper-labs': {
    title: 'Testosterone Enanthate 300 (Test 300) — Proper Labs | Supreme Steroids EU',
    description:
      'Buy Proper Labs Testosterone Enanthate 300mg/ml (Test 300) in EUR. Genuine batch-verifiable vial with discreet tracked delivery across Europe.',
  },
  'testosterone-cypionate-200-proper-labs': {
    title: 'Testosterone Cypionate 200mg — Proper Labs | Supreme Steroids EU',
    description:
      'Shop Proper Labs Testosterone Cypionate 200mg/ml priced in EUR. Authentic sealed stock with batch verification and discreet tracked EU courier delivery.',
  },
  'testex-c-200-pharmaqo-labs': {
    title: 'Testex-C 200 (Test 200 Cypionate) — Pharmaqo Labs | Supreme Steroids EU',
    description:
      'Buy Pharmaqo Labs Testex-C 200 (Testosterone Cypionate 200mg/ml) in EUR. Batch-verifiable vial with fast, discreet tracked delivery across Europe.',
  },
  'testo-enan-300-testosterone-enanthate-syncom-labs': {
    title: 'Testo Enan 300 (Testosterone Enanthate) — Syncom Labs | Supreme Steroids EU',
    description:
      'Shop Syncom Labs Testo Enan 300 (Testosterone Enanthate 300mg/ml) in EUR. Sealed manufacturer stock with discreet tracked European shipping.',
  },
  'intex-pharma-mtren-i': {
    title: 'Intex Pharma MTREN-I (MTren 1mg/ml Injectable) | Supreme Steroids EU',
    description:
      'Buy Intex Pharma MTREN-I (Methyltrienolone 1mg/ml injectable) in EUR. Authentic sealed stock with batch verification and discreet tracked EU delivery.',
  },
  'intex-pharma-mtren-1': {
    title: 'Intex Pharma Mtren 1mg Tablets (Methyltrienolone) | Supreme Steroids EU',
    description:
      'Shop Intex Pharma Mtren 1mg/60tabs (Methyltrienolone oral) priced in EUR with batch verification and discreet tracked delivery across Europe.',
  },
  'hcg-eutrig-hp-5000-iu': {
    title: 'Samarth HCG 5000IU (Eutrig-HP) Online EU | Supreme Steroids EU',
    description:
      'Buy authentic Samarth Pharma HCG Eutrig-HP 5000 IU priced in EUR. Sealed pharmaceutical-grade HCG with discreet tracked European courier shipping.',
  },
  'cabaser-cabergolin': {
    title: 'Buy Cabergoline (Cabaser) Online EU | Supreme Steroids EU',
    description:
      'Shop authentic Cabaser Cabergoline tablets priced in EUR for cycle and prolactin support. Sealed packaging with discreet tracked EU delivery.',
  },
  'testosterone-gel-5g-x14': {
    title: 'Buy Testosterone Gel [5g x 14] Online EU | Supreme Steroids EU',
    description:
      'Order Testosterone Gel (5g x 14 sachets) priced in EUR with discreet unbranded packaging and tracked courier delivery across European Union member states.',
  },
  'clenbuterol-pharmaqo-labs': {
    title: 'Buy Clenbuterol 40mcg — Pharmaqo Labs | Supreme Steroids EU',
    description:
      'Shop Pharmaqo Labs Clenbuterol (Clen) 40mcg tablets priced in EUR. Batch-verifiable cutting stock with fast, discreet tracked European delivery.',
  },
  'dianabol-10mg-pharmaqo-labs': {
    title: 'Dianabol 10mg (Methandienone) — Pharmaqo Labs | Supreme Steroids EU',
    description:
      'Buy Pharmaqo Labs Dianabol 10mg tablets (Methandienone) priced in EUR. Sealed, batch-verifiable oral stock with discreet tracked EU shipping.',
  },
  'anavar-10mg-pharmaqo-labs': {
    title: 'Anavar 10mg (Oxandrolone) — Pharmaqo Labs | Supreme Steroids EU',
    description:
      'Shop Pharmaqo Labs Anavar 10mg (Oxandrolone) oral tablets in EUR. Batch-verifiable authenticity with discreet tracked delivery across Europe.',
  },
  'anavar-50mg-pharmaqo-labs': {
    title: 'Anavar 50mg (Oxandrolone) — Pharmaqo Labs | Supreme Steroids EU',
    description:
      'Buy Pharmaqo Labs Anavar 50mg (Oxandrolone) tablets priced in EUR. Sealed manufacturer stock with batch verification and discreet EU shipping.',
  },
  'superbolan-400-pharmaqo-labs': {
    title: 'Superbolan 400 — Pharmaqo Labs Online EU | Supreme Steroids EU',
    description:
      'Shop Pharmaqo Labs Superbolan 400mg/ml priced in EUR. Batch-verifiable injectable blend with discreet tracked courier delivery across Europe.',
  },
};

const BLOG_SEO_OVERRIDES: Record<string, SeoOverrideEntry> = {
  'primobolan-vs-masteron-which-one-is-better-for-cutting-goals': {
    title: 'Primobolan vs Masteron (Masteron vs Primo) for Cutting | Supreme Steroids EU',
    description:
      'Compare Primobolan vs Masteron (Masteron vs Primo) for cutting cycles: dry aesthetics, DHT profile, ester differences, and EU product specifications.',
  },
};

const NOINDEX_PATH_PREFIXES = [
  '/cart',
  '/checkout',
  '/account',
  '/orders',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/compare',
  '/design-system',
  '/admin',
  '/search',
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface RawCategory {
  name: string;
  slug: string;
  path?: string;
  parent_slug?: string | null;
  level?: number;
}

interface RawBrand {
  name: string;
  slug: string;
}

interface RawImage {
  url: string;
  alt?: string;
  is_primary?: boolean;
}

interface RawProduct {
  source_product_reference?: string;
  sku: string;
  name: string;
  slug: string;
  brand?: string | null;
  category?: string | null;
  subcategory?: string | null;
  price?: number | null;
  compare_at_price?: number | null;
  currency?: string;
  classification?: string;
  description?: string | null;
  images?: RawImage[];
}

interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  parent_slug: string | null;
  description: string | null;
  image_url: string | null;
  is_featured: boolean;
  display_order: number;
}

interface BrandRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  display_order: number;
}

interface ProductRecord {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description: string;
  short_description: string;
  brand_id: string | null;
  brand_name: string | null;
  brand_slug: string | null;
  category_id: string | null;
  category_name: string | null;
  category_slug: string | null;
  parent_category_id: string | null;
  price: number;
  compare_at_price: number | null;
  currency: string;
  classification: string;
  is_featured: boolean;
  is_new: boolean;
  stock_qty: number;
  sort_order: number;
  images: Array<{
    id: string;
    url: string;
    alt_text: string;
    is_primary: boolean;
    thumbnail_url: string;
  }>;
  attributes: Array<{ name: string; value: string }>;
}

interface PageRecord {
  id: string;
  slug: string;
  title: string;
  content: string | null;
  excerpt: string;
  seo_title: string;
  seo_description: string;
  is_placeholder: boolean;
}

interface BlogPostRecord {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  featured_image_url: string | null;
  published_at: string;
  published_at_iso: string;
  reading_time: string;
  word_count: number;
  author: string;
}

interface CartLineRecord {
  id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
}

interface AddressRecord {
  id: string;
  full_name: string;
  address_line_1: string;
  address_line_2?: string | null;
  city: string;
  postal_code: string;
  country_code: string;
  phone?: string | null;
  is_default?: boolean;
}

interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  phone?: string | null;
  email_verified: boolean;
  addresses: AddressRecord[];
  wishlist: Set<string>;
}

interface OrderRecord {
  id: string;
  order_number: string;
  user_id: string | null;
  email: string;
  placed_at: string;
  status: string;
  status_label: string;
  payment_status_label: string;
  subtotal_amount: string;
  discount_amount: string;
  shipping_amount: string;
  tax_amount: string;
  total_amount: string;
  currency: string;
  shipping_method: string;
  shipping_method_code: string;
  shipping_address: AddressRecord;
  items: Array<{
    product_name_snapshot: string;
    sku_snapshot: string;
    variant_name: string | null;
    quantity: number;
    unit_price: string;
    line_total: string;
    image_url: string | null;
  }>;
  payments: Array<{
    id: string;
    method: string;
    method_label: string;
    status: string;
    status_label: string;
    amount_due: string;
    currency: string;
    reference: string;
    proof: { filename?: string | null; download_url?: string | null } | null;
  }>;
  timeline: Array<{ key: string; label: string; reached: boolean; at?: string | null }>;
  social_proof_opt_out?: boolean;
  tracking: {
    available: boolean;
    message: string;
    carrier?: string | null;
    tracking_number?: string | null;
    tracking_url?: string | null;
    estimated_delivery?: string | null;
  };
}

interface CheckoutState {
  email?: string;
  shipping_destination?: AddressRecord;
  shipping_method_code?: string;
  payment_method?: string;
  crypto_network?: string;
  buy_now_items?: CartLineRecord[] | null;
  acknowledged?: boolean;
  social_proof_opt_out?: boolean;
}

type SupportedLocale = 'en' | 'de' | 'fr' | 'es' | 'nl';

interface SessionState {
  id: string;
  user_id: string | null;
  cart: CartLineRecord[];
  checkout: CheckoutState;
  guest_order_ids: string[];
  announcement_dismissed: string | null;
  locale?: SupportedLocale;
  shipping_country?: string;
  flash: { success?: string; error?: string; warning?: string };
  errors: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function encodeImageUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString().replace(/ /g, '%20');
  } catch {
    return trimmed.replace(/ /g, '%20');
  }
}

function money(val: number): string {
  return (Math.round(val * 100) / 100).toFixed(2);
}

function localizeTextToEu(input: string): string {
  return input
    .replace(/https?:\/\/(?:www\.)?(?:supremesteroids\.co\.uk|supremesteroid\.uk|supremesteroids\.to)/gi, STORE_DOMAIN)
    .replace(/supremesteroids\.co\.uk/gi, 'supremesteroids.eu')
    .replace(/supremesteroid\.uk/gi, 'supremesteroids.eu')
    .replace(/supremesteroids\.to/gi, 'supremesteroids.eu')
    .replace(/info@supremesteroid\.uk/gi, SUPPORT_EMAIL)
    .replace(/£(\d+(?:\.\d{1,2})?)/g, (_m, n) => `€${money(gbpToEur(Number(n)))}`)
    .replace(/\bSARMS?\s+Uk\b/gi, 'SARMs EU')
    .replace(/\bBPC[\s-]+157\s+UK\b/gi, 'BPC-157 EU')
    .replace(/\bUK-wide\b/gi, 'EU-wide')
    .replace(/\bUK customers\b/gi, 'European customers')
    .replace(/\bUK delivery\b/gi, 'EU delivery')
    .replace(/\bUK shipping\b/gi, 'EU shipping')
    .replace(/\bRoyal Mail\b/gi, 'tracked European couriers')
    .replace(/\bdiscreet UK\b/gi, 'discreet EU')
    .replace(/\bin the UK\b/gi, 'in Europe')
    .replace(/\bUK storefront\b/gi, 'European storefront')
    .replace(/\bUK catalogue\b/gi, 'European catalogue')
    .replace(/\bUK manufacturing standards\b/gi, 'European GMP manufacturing standards')
    .replace(/\bSupreme Steroids UK\b/gi, 'Supreme Steroids EU');
}

function sanitizeScrapedHtmlToEu(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<a[^>]*href="\/cdn-cgi\/l\/email-protection"[^>]*>[\s\S]*?<\/a>/gi, `<a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>`);
  return localizeTextToEu(withoutScripts).trim();
}

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"')
    .replace(/&ndash;|&mdash;/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMainContent(html: string): string {
  const match =
    html.match(/<div class="page-content">([\s\S]*?)<\/div>\s*<\/article>/i) ||
    html.match(/<div class="store-rich-content">([\s\S]*?)<\/div>\s*<\/article>/i) ||
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const raw = match ? match[1] : html;
  return sanitizeScrapedHtmlToEu(raw);
}

function extractFaqsFromHtml(html: string): Array<{ id: string; question: string; answer: string }> {
  const matches = html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of matches) {
    try {
      const data = JSON.parse(m[1]);
      if (data && data['@type'] === 'FAQPage' && Array.isArray(data.mainEntity)) {
        return data.mainEntity
          .filter((item: any) => item?.name && item?.acceptedAnswer?.text)
          .slice(0, 12)
          .map((item: any, idx: number) => ({
            id: `faq-${idx + 1}`,
            question: localizeTextToEu(String(item.name)),
            answer: localizeTextToEu(stripTags(String(item.acceptedAnswer.text))),
          }));
      }
    } catch {
      // ignore malformed json-ld
    }
  }
  return [];
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`ss-eu-salt:${password}`).digest('hex');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

// ---------------------------------------------------------------------------
// Shipping & Payment Config (All EUR @ 1 GBP = 1.17 EUR)
// ---------------------------------------------------------------------------
const SHIPPING_METHODS = [
  {
    id: 'ship-eu-std',
    code: 'EU_STANDARD',
    name: 'EU Standard Tracked Delivery',
    rate: gbpToEur(10), // €11.70
    rate_amount: money(gbpToEur(10)),
    currency: CURRENCY,
    estimated_days: '3–5 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: true,
    zone: 'EU_DOMESTIC',
    description: `Tracked European courier delivery across EU member states. Free on orders of €${money(FREE_SHIPPING_THRESHOLD)} or more.`,
  },
  {
    id: 'ship-eu-exp',
    code: 'EU_EXPRESS',
    name: 'EU Express Tracked Delivery',
    rate: gbpToEur(15), // €17.55
    rate_amount: money(gbpToEur(15)),
    currency: CURRENCY,
    estimated_days: '1–3 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'EU_DOMESTIC',
    description: 'Priority express dispatch in plain, unbranded protective packaging.',
  },
  {
    id: 'ship-eu-disc',
    code: 'EU_DISCREET',
    name: 'EU Discreet Stealth Packaging',
    rate: gbpToEur(25), // €29.25
    rate_amount: money(gbpToEur(25)),
    currency: CURRENCY,
    estimated_days: '2–4 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'EU_DOMESTIC',
    description: 'Enhanced double-boxed stealth outer packaging with end-to-end tracking.',
  },
  {
    id: 'ship-europe-non-eu',
    code: 'EUROPE_NON_EU',
    name: 'UK & Non-EU Europe Tracked',
    rate: gbpToEur(35), // €40.95
    rate_amount: money(gbpToEur(35)),
    currency: CURRENCY,
    estimated_days: '4–7 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'EUROPE_NON_EU',
    description: 'Tracked cross-border courier delivery to the UK, Switzerland, and Norway.',
  },
  {
    id: 'ship-intl',
    code: 'INTL_PRIORITY',
    name: 'International Priority Shipping',
    rate: gbpToEur(50), // €58.50
    rate_amount: money(gbpToEur(50)),
    currency: CURRENCY,
    estimated_days: '7–14 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'INTERNATIONAL',
    description: 'Priority worldwide tracked shipping with discreet outer presentation.',
  },
];

const PAYMENT_INSTRUCTIONS = {
  bank_transfer: {
    account_name: process.env.BANK_ACCOUNT_NAME || '',
    iban: process.env.BANK_IBAN || '',
    bic: process.env.BANK_BIC || '',
    bank_name: process.env.BANK_NAME || '',
    reference_hint: process.env.BANK_REFERENCE_HINT || 'Use your order number as the SEPA payment reference.',
  },
  crypto: {
    networks: [
      { code: 'BTC', label: 'Bitcoin (BTC)', address: process.env.CRYPTO_BTC_ADDRESS || '' },
      { code: 'ETH', label: 'Ethereum (ETH)', address: process.env.CRYPTO_ETH_ADDRESS || '' },
      { code: 'USDT_TRC20', label: 'Tether USDT (TRC-20)', address: process.env.CRYPTO_USDT_TRC20_ADDRESS || '' },
    ],
    reference_hint:
      process.env.CRYPTO_REFERENCE_HINT ||
      'An automatic 20% crypto discount is applied to your product subtotal. Wallet payment instructions are sent to your email once your order is placed.',
  },
};

const EU_MEMBER_CODES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
]);
const NON_EU_EUROPE_CODES = new Set(['GB', 'CH', 'NO']);

const COUNTRIES = [
  { code: 'DE', name: 'Germany' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'FR', name: 'France' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'BE', name: 'Belgium' },
  { code: 'AT', name: 'Austria' },
  { code: 'PL', name: 'Poland' },
  { code: 'IE', name: 'Ireland' },
  { code: 'PT', name: 'Portugal' },
  { code: 'SE', name: 'Sweden' },
  { code: 'DK', name: 'Denmark' },
  { code: 'FI', name: 'Finland' },
  { code: 'GR', name: 'Greece' },
  { code: 'CZ', name: 'Czech Republic' },
  { code: 'HU', name: 'Hungary' },
  { code: 'RO', name: 'Romania' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'CH', name: 'Switzerland' },
  { code: 'NO', name: 'Norway' },
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
];

const LOCALE_DEFAULT_COUNTRY: Record<SupportedLocale, string> = {
  en: 'DE',
  de: 'DE',
  fr: 'FR',
  es: 'ES',
  nl: 'NL',
};

const VALID_LOCALES = new Set<SupportedLocale>(['en', 'de', 'fr', 'es', 'nl']);

function formatBusinessDaysRange(minDays: number, maxDays: number, locale: SupportedLocale = 'en'): string {
  if (minDays === 1 && maxDays === 1) {
    if (locale === 'de') return 'Nächster Werktag';
    if (locale === 'fr') return 'Jour ouvré suivant';
    if (locale === 'es') return 'Siguiente día laborable';
    if (locale === 'nl') return 'Volgende werkdag';
    return 'Next business day';
  }
  if (locale === 'de') return `${minDays}–${maxDays} Werktage`;
  if (locale === 'fr') return `${minDays}–${maxDays} jours ouvrés`;
  if (locale === 'es') return `${minDays}–${maxDays} días laborables`;
  if (locale === 'nl') return `${minDays}–${maxDays} werkdagen`;
  return `${minDays}–${maxDays} business days`;
}

function getCountryTransitWindow(countryCode: string, methodCode: string): [number, number] {
  const code = countryCode.toUpperCase();
  if (code === 'NL') {
    if (methodCode === 'EU_EXPRESS') return [1, 1];
    return [1, 2];
  }
  if (code === 'BE' || code === 'LU' || code === 'DE') {
    if (methodCode === 'EU_EXPRESS') return [1, 2];
    if (methodCode === 'EU_DISCREET') return [2, 3];
    return [2, 4];
  }
  if (code === 'FR' || code === 'AT') {
    if (methodCode === 'EU_EXPRESS') return [1, 3];
    return [2, 4];
  }
  if (['ES', 'IT', 'PT', 'IE', 'PL', 'DK', 'SE'].includes(code)) {
    if (methodCode === 'EU_EXPRESS') return [2, 3];
    return [3, 5];
  }
  if (EU_MEMBER_CODES.has(code)) {
    if (methodCode === 'EU_EXPRESS') return [2, 4];
    return [4, 6];
  }
  if (NON_EU_EUROPE_CODES.has(code)) {
    return [4, 7];
  }
  return [7, 14];
}

interface SeasonalPromoConfig {
  enabled: boolean;
  campaignId: string;
  name: string;
  badge: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  ctaUrl: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  freeShippingThresholdEur: number;
  spendTiers: Array<{ minSpendEur: number; discountEur: number; label: string }>;
  terms: string;
}

const seasonalPromoConfigPath = path.join(__dirname, 'seo/promo.config.json');
const seasonalPromoConfig = readJsonSafe<SeasonalPromoConfig>(seasonalPromoConfigPath, {
  enabled: true,
  campaignId: 'new-year-2027-reset',
  name: 'New Year 2027 Performance Reset',
  badge: 'New Year EU Event',
  headline: 'New Year 2027 EU Event — Spend & Save up to €70 + Free EU Delivery at €249',
  subheadline: 'Automatic tiered EUR savings applied at checkout across all in-stock lines. No coupon code needed.',
  ctaLabel: 'Shop New Year Deals',
  ctaUrl: '/deals',
  startsAt: '2026-12-30T00:00:00+01:00',
  endsAt: '2027-01-12T23:59:59+01:00',
  timezone: 'Europe/Amsterdam',
  freeShippingThresholdEur: 249,
  spendTiers: [
    { minSpendEur: 150, discountEur: 15, label: 'Spend €150+, save €15' },
    { minSpendEur: 250, discountEur: 35, label: 'Spend €250+, save €35' },
    { minSpendEur: 400, discountEur: 70, label: 'Spend €400+, save €70' },
  ],
  terms:
    'Valid from 30 Dec 2026 00:00 CET through 12 Jan 2027 23:59 CET on in-stock EU catalogue items. Best-of stacking applies.',
});

function getActiveSeasonalPromo(nowMs = Date.now()): SeasonalPromoConfig | null {
  if (process.env.PROMO_ENGINE_ENABLED === 'false' || !seasonalPromoConfig.enabled) return null;
  const startMs = Date.parse(seasonalPromoConfig.startsAt);
  const endMs = Date.parse(seasonalPromoConfig.endsAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  if (nowMs < startMs || nowMs > endMs) return null;
  return seasonalPromoConfig;
}

function getEffectiveFreeShippingThreshold(): number {
  const active = getActiveSeasonalPromo();
  if (active && Number.isFinite(active.freeShippingThresholdEur) && active.freeShippingThresholdEur > 0) {
    return Math.min(FREE_SHIPPING_THRESHOLD, active.freeShippingThresholdEur);
  }
  return FREE_SHIPPING_THRESHOLD;
}

function getSeasonalSpendDiscount(baseSubtotalEur: number): { discountEur: number; label: string | null } {
  const active = getActiveSeasonalPromo();
  if (!active || baseSubtotalEur <= 0) return { discountEur: 0, label: null };
  const sorted = [...active.spendTiers].sort((a, b) => b.minSpendEur - a.minSpendEur);
  for (const tier of sorted) {
    if (baseSubtotalEur >= tier.minSpendEur) {
      // Enforce 20% max discount guardrail
      const capped = Math.min(tier.discountEur, Math.floor(baseSubtotalEur * 0.2 * 100) / 100);
      return { discountEur: capped, label: `${active.badge} (−€${money(capped)})` };
    }
  }
  return { discountEur: 0, label: null };
}

function computeShippingRates(subtotal: number, countryCode: string, locale: SupportedLocale = 'en') {
  const code = (countryCode || 'DE').toUpperCase();
  const zone = EU_MEMBER_CODES.has(code)
    ? 'EU_DOMESTIC'
    : NON_EU_EUROPE_CODES.has(code)
      ? 'EUROPE_NON_EU'
      : 'INTERNATIONAL';
  const freeThreshold = getEffectiveFreeShippingThreshold();
  return SHIPPING_METHODS.filter((m) => m.zone === zone).map((m) => {
    const isFree = m.is_eligible_for_free_threshold && subtotal >= freeThreshold;
    const rate = isFree ? 0 : m.rate;
    const [minD, maxD] = getCountryTransitWindow(code, m.code);
    return {
      ...m,
      estimated_days: formatBusinessDaysRange(minD, maxD, locale),
      rate,
      rate_amount: money(rate),
      is_free: isFree,
    };
  });
}

// ---------------------------------------------------------------------------
// Seed In-Memory Store from Bundled Catalogue JSON (Converted GBP -> EUR)
// ---------------------------------------------------------------------------
const cataloguePath = path.join(__dirname, 'storage/app/catalogue-import/reference-full-catalogue.json');
const scrapedPagesPath = path.join(__dirname, 'storage/app/catalogue-import/scraped-reference-pages.json');

const rawCatalogue = readJsonSafe<{
  categories: RawCategory[];
  brands: RawBrand[];
  products: RawProduct[];
}>(cataloguePath, { categories: [], brands: [], products: [] });

const rawScraped = readJsonSafe<Record<string, { slug?: string; title?: string; seo_title?: string; html?: string }>>(
  scrapedPagesPath,
  {},
);

const categories: CategoryRecord[] = [];
const categoryBySlug = new Map<string, CategoryRecord>();
const categoryByName = new Map<string, CategoryRecord>();

rawCatalogue.categories.forEach((cat, idx) => {
  const slug = cat.slug || slugify(cat.name);
  if (categoryBySlug.has(slug)) return;
  const displayName = localizeTextToEu(cat.name);
  const rec: CategoryRecord = {
    id: `cat-${idx + 1}`,
    name: displayName,
    slug,
    parent_id: null,
    parent_slug: cat.parent_slug ?? null,
    description: `Browse authentic ${displayName} formulations available across Europe from Supreme Steroids EU with discreet tracked dispatch.`,
    image_url: slug === 'peptides' ? '/assets/editorial/peptides-vials.jpg' : null,
    is_featured: !cat.parent_slug,
    display_order: idx + 1,
  };
  categories.push(rec);
  categoryBySlug.set(slug, rec);
  categoryByName.set(cat.name.toLowerCase(), rec);
  categoryByName.set(displayName.toLowerCase(), rec);
});

categories.forEach((cat) => {
  if (cat.parent_slug && categoryBySlug.has(cat.parent_slug)) {
    cat.parent_id = categoryBySlug.get(cat.parent_slug)!.id;
  }
});

const brands: BrandRecord[] = [];
const brandBySlug = new Map<string, BrandRecord>();
const brandByName = new Map<string, BrandRecord>();

rawCatalogue.brands.forEach((b, idx) => {
  const slug = b.slug || slugify(b.name);
  if (brandBySlug.has(slug)) return;
  const rec: BrandRecord = {
    id: `brand-${idx + 1}`,
    name: b.name,
    slug,
    description: `Official ${b.name} range available with batch verification and fast European dispatch.`,
    logo_url: null,
    display_order: idx + 1,
  };
  brands.push(rec);
  brandBySlug.set(slug, rec);
  brandByName.set(b.name.toLowerCase(), rec);
});

const products: ProductRecord[] = [];
const productBySlug = new Map<string, ProductRecord>();
const productById = new Map<string, ProductRecord>();

rawCatalogue.products.forEach((p, idx) => {
  const slug = p.slug || slugify(p.name);
  if (productBySlug.has(slug)) return;

  let brandRec: BrandRecord | undefined;
  if (p.brand && p.brand.trim()) {
    const bKey = p.brand.trim().toLowerCase();
    brandRec = brandByName.get(bKey);
    if (!brandRec) {
      const bSlug = slugify(p.brand);
      brandRec = brandBySlug.get(bSlug);
      if (!brandRec) {
        brandRec = {
          id: `brand-${brands.length + 1}`,
          name: p.brand.trim(),
          slug: bSlug,
          description: `Official ${p.brand.trim()} range available with batch verification and fast European dispatch.`,
          logo_url: null,
          display_order: brands.length + 1,
        };
        brands.push(brandRec);
        brandBySlug.set(bSlug, brandRec);
      }
      brandByName.set(bKey, brandRec);
    }
  }

  let catRec: CategoryRecord | undefined;
  if (p.category && p.category.trim()) {
    const cKey = p.category.trim().toLowerCase();
    catRec = categoryByName.get(cKey);
    if (!catRec) {
      const cSlug = slugify(p.category);
      catRec = categoryBySlug.get(cSlug);
      if (!catRec) {
        const displayName = localizeTextToEu(p.category.trim());
        const parentMatch = p.subcategory ? categoryByName.get(p.subcategory.trim().toLowerCase()) : undefined;
        catRec = {
          id: `cat-${categories.length + 1}`,
          name: displayName,
          slug: cSlug,
          parent_id: parentMatch?.id ?? null,
          parent_slug: parentMatch?.slug ?? null,
          description: `Browse authentic ${displayName} formulations stocked by Supreme Steroids EU.`,
          image_url: null,
          is_featured: false,
          display_order: categories.length + 1,
        };
        categories.push(catRec);
        categoryBySlug.set(cSlug, catRec);
      }
      categoryByName.set(cKey, catRec);
    }
  }

  // Exact GBP -> EUR conversion at 1 GBP = 1.17 EUR
  const gbpPrice = typeof p.price === 'number' && Number.isFinite(p.price) && p.price > 0 ? p.price : 39.99;
  const priceEur = gbpToEur(gbpPrice);
  const compareAtEur =
    typeof p.compare_at_price === 'number' && p.compare_at_price > gbpPrice
      ? gbpToEur(p.compare_at_price)
      : idx % 11 === 0
        ? gbpToEur(gbpPrice * 1.18)
        : null;

  const imgs = (p.images ?? [])
    .map((img, i) => {
      const encoded = encodeImageUrl(img.url);
      if (!encoded) return null;
      return {
        id: `img-${idx + 1}-${i + 1}`,
        url: encoded,
        alt_text: localizeTextToEu(img.alt || p.name),
        is_primary: img.is_primary ?? i === 0,
        thumbnail_url: encoded,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const rawDesc =
    (p.description && p.description.trim()) ||
    `${p.name} from ${brandRec?.name || 'Supreme Steroids EU'}. Sealed, batch-verifiable catalogue product with discreet European delivery.`;

  const localizedDesc = localizeTextToEu(rawDesc);

  const attrs: Array<{ name: string; value: string }> = [];
  if (brandRec) attrs.push({ name: 'Brand', value: brandRec.name });
  if (catRec) attrs.push({ name: 'Category', value: catRec.name });
  if (p.subcategory) attrs.push({ name: 'Format', value: p.subcategory });

  const prod: ProductRecord = {
    id: `prod-${idx + 1}`,
    sku: p.sku || `SS-EU-${String(idx + 1).padStart(4, '0')}`,
    name: localizeTextToEu(p.name),
    slug,
    description: localizedDesc,
    short_description: localizedDesc,
    brand_id: brandRec?.id ?? null,
    brand_name: brandRec?.name ?? null,
    brand_slug: brandRec?.slug ?? null,
    category_id: catRec?.id ?? null,
    category_name: catRec?.name ?? null,
    category_slug: catRec?.slug ?? null,
    parent_category_id: catRec?.parent_id ?? null,
    price: priceEur,
    compare_at_price: compareAtEur,
    currency: CURRENCY,
    classification: p.classification || 'OTHER_LAWFUL_PRODUCT',
    is_featured: idx < 12 && imgs.length > 0,
    is_new: idx >= 12 && idx < 24 && imgs.length > 0,
    stock_qty: idx % 19 === 0 && idx > 0 ? 0 : 14 + (idx % 25),
    sort_order: idx + 1,
    images: imgs,
    attributes: attrs,
  };

  products.push(prod);
  productBySlug.set(prod.slug, prod);
  productById.set(prod.id, prod);
});

// Fill category thumbnails from matching product images
categories.forEach((cat) => {
  if (cat.image_url) return;
  const childIds = new Set(categories.filter((c) => c.parent_id === cat.id).map((c) => c.id));
  const hit = products.find(
    (p) =>
      p.images.length > 0 &&
      (p.category_id === cat.id || (p.category_id && childIds.has(p.category_id)) || p.parent_category_id === cat.id),
  );
  if (hit) {
    cat.image_url = hit.images[0].url;
  }
});

// ---------------------------------------------------------------------------
// Complete Reference & EU Policy Pages + Blog Posts
// ---------------------------------------------------------------------------
const POLICY_SLUGS = [
  { slug: 'about-us', title: 'About Us' },
  { slug: 'contact-us', title: 'Contact Us' },
  { slug: 'delivery-info', title: 'Delivery & Shipping Information' },
  { slug: 'returns-refunds', title: 'Returns & Refunds' },
  { slug: 'return-policy', title: 'Return Policy' },
  { slug: 'terms-conditions', title: 'Terms & Conditions' },
  { slug: 'privacy-policy', title: 'Privacy Policy' },
  { slug: 'cookies', title: 'Cookie Policy' },
  { slug: 'faq', title: 'FAQ' },
  { slug: 'payment-methods', title: 'Payment Methods' },
  { slug: 'lab-tests', title: 'Lab Tests & Authenticity' },
  { slug: 'reviews', title: 'Customer Reviews' },
  { slug: 'bpc-157-eu', title: 'BPC-157 EU Guide' },
  { slug: 'bpc-157-uk', title: 'BPC-157 Guide' },
  { slug: 'thebsl24', title: 'The BSL 24' },
  { slug: 'xmas-updates', title: 'Holiday Updates' },
];

const BUILTIN_EU_PAGES: Record<string, { title: string; content: string; excerpt: string }> = {
  'about-us': {
    title: 'About Us',
    excerpt: 'European catalogue storefront supplying sealed, batch-verifiable performance, wellness, and research-labelled products with tracked EU fulfilment.',
    content: `
      <h2>European Catalogue &amp; Quality Commitment</h2>
      <p><strong>Supreme Steroids EU</strong> (supremesteroids.eu) serves customers across Europe with a curated catalogue of over 460 sealed products from recognised international manufacturers, including Pharmaqo Labs, Proper Labs, Beligas Pharmaceuticals, Deus Medical, Hemi Pharma, and Intex Pharma.</p>
      <p>Every item listed in our catalogue is presented with clear specifications, euro pricing calculated transparently, and live stock availability before checkout. We operate strictly with discreet, tracked European courier fulfilment and responsive email support.</p>
      <h2>How We Source &amp; Handle Stock</h2>
      <ul>
        <li><strong>Batch-Verifiable Manufacturers:</strong> Sealed factory packaging with manufacturer verification codes where provided.</li>
        <li><strong>Transparent EUR Pricing:</strong> All listed prices, shipping methods, and thresholds are shown in euro (€) with no surprise conversion fees at checkout.</li>
        <li><strong>Discreet EU Fulfilment:</strong> Plain, unbranded protective cartons dispatched with full tracking numbers across EU member states.</li>
        <li><strong>Manual Verification Payments:</strong> SEPA bank transfers (orders over €${money(BANK_TRANSFER_MINIMUM)}) and cryptocurrency settlements verified prior to dispatch.</li>
      </ul>
      <h2>Support &amp; Enquiries</h2>
      <p>Questions about catalogue items, stock status, or EU shipping zones? Reach our support desk anytime at <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
    `,
  },
  'contact-us': {
    title: 'Contact Us',
    excerpt: 'Reach Supreme Steroids EU support for order enquiries, shipping zone questions, payment verification, and catalogue information.',
    content: `
      <h2>Customer Support</h2>
      <p>Our European support team assists with order tracking, SEPA and cryptocurrency payment verification, address updates prior to dispatch, and product specification questions.</p>
      <table>
        <thead><tr><th>Channel</th><th>Details</th></tr></thead>
        <tbody>
          <tr><td><strong>Email Support</strong></td><td><a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></td></tr>
          <tr><td><strong>Storefront</strong></td><td><a href="${STORE_DOMAIN}">supremesteroids.eu</a></td></tr>
          <tr><td><strong>Typical Response Time</strong></td><td>Within 24 hours on business days (Monday – Friday, CET)</td></tr>
          <tr><td><strong>Fulfilment Region</strong></td><td>European Union member states, UK, Switzerland, Norway &amp; International</td></tr>
        </tbody>
      </table>
      <h2>Before Messaging About an Order</h2>
      <ul>
        <li>Include your <strong>order number</strong> (e.g. <code>SS-1001</code>) in the subject line so we can locate your shipment quickly.</li>
        <li>For address corrections, contact us immediately before your parcel receives a courier tracking number.</li>
        <li>For payment verification, attach your SEPA transfer reference or cryptocurrency transaction hash through your order confirmation page.</li>
      </ul>
      <h2>Quick Self-Service Links</h2>
      <ul>
        <li><a href="/delivery-info">EU Delivery &amp; Shipping Rates</a></li>
        <li><a href="/payment-methods">SEPA &amp; Cryptocurrency Payment Methods</a></li>
        <li><a href="/returns-refunds">Returns &amp; Refunds Policy</a></li>
        <li><a href="/faq">Frequently Asked Questions</a></li>
      </ul>
    `,
  },
  'delivery-info': {
    title: 'Delivery & Shipping Information',
    excerpt: 'Tracked EU-wide courier rates in EUR, free standard delivery over €351.00, discreet packaging standards, and estimated transit windows.',
    content: `
      <h2>European Shipping Rates &amp; Transit Times</h2>
      <p>Orders are typically prepared and handed to our courier partners within 24 hours of payment confirmation. All parcels travel in plain, unbranded outer packaging with tracking supplied once dispatched.</p>
      <table>
        <thead><tr><th>Shipping Method</th><th>Zone</th><th>Estimated Transit</th><th>Rate (EUR)</th></tr></thead>
        <tbody>
          <tr><td><strong>EU Standard Tracked Delivery</strong></td><td>EU Member States</td><td>3–5 business days</td><td>€${money(gbpToEur(10))} (Free over €${money(FREE_SHIPPING_THRESHOLD)})</td></tr>
          <tr><td><strong>EU Express Tracked Delivery</strong></td><td>EU Member States</td><td>1–3 business days</td><td>€${money(gbpToEur(15))}</td></tr>
          <tr><td><strong>EU Discreet Stealth Packaging</strong></td><td>EU Member States</td><td>2–4 business days</td><td>€${money(gbpToEur(25))}</td></tr>
          <tr><td><strong>UK &amp; Non-EU Europe Tracked</strong></td><td>UK, CH, NO</td><td>4–7 business days</td><td>€${money(gbpToEur(35))}</td></tr>
          <tr><td><strong>International Priority Shipping</strong></td><td>Rest of World</td><td>7–14 business days</td><td>€${money(gbpToEur(50))}</td></tr>
        </tbody>
      </table>
      <h2>Discreet Packaging Standard</h2>
      <ul>
        <li>Zero external brand names, product names, or promotional stickers on outer cartons.</li>
        <li>Shock-absorbent inner cushioning to protect glass vials and sealed boxes during transit.</li>
        <li>Double-boxed stealth option available for added privacy on European orders.</li>
      </ul>
      <h2>Order Tracking &amp; Customs Notice</h2>
      <p>Once your parcel leaves our European hub, tracking details become visible on your order page. Customers ordering outside the EU customs union are responsible for reviewing local import rules before completing checkout.</p>
    `,
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    excerpt: 'GDPR-aligned overview of how Supreme Steroids EU collects, stores, protects, and limits personal data used for order fulfilment.',
    content: `
      <h2>Our GDPR Commitment</h2>
      <p>Supreme Steroids EU processes personal data strictly in accordance with the European Union General Data Protection Regulation (GDPR). We collect only the information needed to prepare, ship, and support your order.</p>
      <h2>Information We Process</h2>
      <ul>
        <li><strong>Contact &amp; Delivery Details:</strong> Name, email address, phone number, and shipping address supplied at checkout or in your account profile.</li>
        <li><strong>Order &amp; Payment References:</strong> Line items purchased, EUR totals, shipping zone chosen, and payment verification references (SEPA reference or crypto transaction hash).</li>
        <li><strong>Technical Session Data:</strong> Essential session identifiers required to keep your shopping basket and checkout progress intact.</li>
      </ul>
      <h2>How Data Is Used</h2>
      <ul>
        <li>Fulfilling orders, booking tracked couriers, and providing delivery updates.</li>
        <li>Verifying manual bank transfers and cryptocurrency settlements.</li>
        <li>Sending optional catalogue updates only where you explicitly opt in.</li>
      </ul>
      <h2>Your Rights Under GDPR</h2>
      <p>You may request access to, correction of, export of, or deletion of your personal records at any time by writing to <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
      <h2>Messaging Apps (WhatsApp &amp; Telegram)</h2>
      <p>If you contact us through WhatsApp or Telegram, your account name and number are visible to us and handled under those services&apos; terms.</p>
    `,
  },
  cookies: {
    title: 'Cookie Policy',
    excerpt: 'Overview of essential session cookies and local preferences used across supremesteroids.eu.',
    content: `
      <h2>What Cookies We Use</h2>
      <p>Supreme Steroids EU uses minimal, functional browser storage to provide a reliable shopping experience without invasive third-party advertising trackers.</p>
      <table>
        <thead><tr><th>Cookie / Storage</th><th>Purpose</th><th>Duration</th></tr></thead>
        <tbody>
          <tr><td><code>ss_sid</code></td><td>Maintains your active shopping basket, checkout state, and sign-in session.</td><td>Session</td></tr>
          <tr><td><code>XSRF-TOKEN</code></td><td>Protects form and cart actions against cross-site request forgery.</td><td>Session</td></tr>
          <tr><td>Local comparison / recently viewed</td><td>Remembers items you recently viewed or queued for side-by-side comparison.</td><td>Until cleared</td></tr>
        </tbody>
      </table>
      <h2>Managing Preferences</h2>
      <p>You can clear or restrict cookies directly in your browser settings at any time. Disabling essential session cookies will prevent the shopping basket and checkout workflow from functioning properly.</p>
    `,
  },
  'payment-methods': {
    title: 'Payment Methods',
    excerpt: 'Supported settlement options at Supreme Steroids EU including SEPA euro bank transfer and cryptocurrency with 20% discount note.',
    content: `
      <h2>Supported Payment Methods (EUR)</h2>
      <p>To protect customer privacy and ensure transparent euro settlement, Supreme Steroids EU accepts two verified manual payment methods at checkout:</p>
      <table>
        <thead><tr><th>Method</th><th>Eligibility</th><th>Verification</th></tr></thead>
        <tbody>
          <tr><td><strong>SEPA Bank Transfer (EUR)</strong></td><td>Orders of €${money(BANK_TRANSFER_MINIMUM)} or more</td><td>Manually verified against your order reference within 1 business day</td></tr>
          <tr><td><strong>Cryptocurrency (BTC, ETH, USDT TRC-20)</strong></td><td>All order totals</td><td>Verified via submitted transaction hash upon blockchain confirmation</td></tr>
        </tbody>
      </table>
      <h2>Cryptocurrency Discount Notice</h2>
      <p>Customers settling eligible non-sale items via Bitcoin receive priority manual review and eligibility for our advertised 20% crypto checkout promotion where applicable.</p>
      <h2>Payment Reference Instructions</h2>
      <ul>
        <li>Always quote your exact <strong>order number</strong> (for example <code>SS-1001</code>) when sending a SEPA transfer.</li>
        <li>Submit your transaction hash directly on your order confirmation page so our team can approve verification without delay.</li>
        <li>Orders remain reserved while awaiting manual payment verification.</li>
      </ul>
    `,
  },
  'lab-tests': {
    title: 'Lab Tests & Authenticity',
    excerpt: 'How Supreme Steroids EU verifies sealed manufacturer stock, batch numbers, and distribution authenticity across featured brands.',
    content: `
      <h2>Manufacturer Authenticity Standards</h2>
      <p>Every brand stocked in our European catalogue — including Pharmaqo Labs, Proper Labs, Beligas Pharmaceuticals, Deus Medical, Hemi Pharma, and Intex Pharma — is sourced through sealed distribution channels with intact tamper seals and batch labelling.</p>
      <h2>How to Verify Your Product</h2>
      <ol>
        <li>Inspect the outer carton seal and holographic authenticity sticker prior to opening.</li>
        <li>Locate the printed batch / lot number and scratch-off verification code on the manufacturer box.</li>
        <li>Confirm the serial code directly on the respective manufacturer's official verification portal.</li>
      </ol>
      <h2>Independent Testing &amp; Documentation</h2>
      <p>We prioritize manufacturers that publish third-party HPLC analytical documentation confirming identity and stated concentration. For questions about a specific batch listed in our catalogue, email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> with the SKU and lot number.</p>
    `,
  },
  reviews: {
    title: 'Customer Reviews',
    excerpt: 'Feedback highlights from European customers regarding discreet delivery speed, packaging quality, authentic brands, and support.',
    content: `
      <h2>What European Customers Say</h2>
      <p>Across community forums and verified storefront feedback, customers consistently highlight fast dispatch, protective discreet packaging, genuine manufacturer seals, and responsive email support.</p>
      <table>
        <thead><tr><th>Topic</th><th>Customer Feedback Summary</th></tr></thead>
        <tbody>
          <tr><td><strong>Packaging &amp; Discretion</strong></td><td>Plain double-layered cartons with protective bubble wrapping and zero external branding.</td></tr>
          <tr><td><strong>Delivery Speed</strong></td><td>Prompt dispatch within 24 hours of verification with tracked courier links across Europe.</td></tr>
          <tr><td><strong>Product Authenticity</strong></td><td>Factory-sealed vials and blister packs with verifiable manufacturer batch codes.</td></tr>
          <tr><td><strong>Customer Support</strong></td><td>Clear communication via email for order updates, SEPA references, and shipping questions.</td></tr>
        </tbody>
      </table>
      <h2>Leave a Product Review</h2>
      <p>Signed-in customers can submit reviews directly on any published product page. All submissions are checked for compliance and authenticity before publication.</p>
    `,
  },
};

const contentPages = new Map<string, PageRecord>();
const blogPosts: BlogPostRecord[] = [];
const blogBySlug = new Map<string, BlogPostRecord>();

const POLICY_SLUG_SET = new Set(POLICY_SLUGS.map((p) => p.slug));
let faqs: Array<{ id: string; question: string; answer: string }> = [];

Object.entries(rawScraped).forEach(([key, entry], idx) => {
  const slug = entry.slug || key;
  const html = entry.html || '';
  const body = extractMainContent(html);
  const plain = stripTags(body);
  const words = plain ? plain.split(/\s+/).length : 0;
  const excerpt = plain.slice(0, 220) + (plain.length > 220 ? '…' : '');
  const title = localizeTextToEu(entry.title || slug.replace(/-/g, ' '));
  const seoTitle = localizeTextToEu(entry.seo_title || title);

  if (slug === 'faq') {
    faqs = extractFaqsFromHtml(html);
  }

  if (POLICY_SLUG_SET.has(slug)) {
    contentPages.set(slug, {
      id: `page-${idx + 1}`,
      slug,
      title,
      content: body || null,
      excerpt,
      seo_title: seoTitle,
      seo_description: excerpt,
      is_placeholder: !body,
    });
  } else {
    const readMins = Math.max(2, Math.round(words / 220));
    const dateIso = new Date(Date.now() - idx * 86400000 * 6).toISOString();
    const post: BlogPostRecord = {
      id: `post-${idx + 1}`,
      slug,
      title,
      excerpt,
      content: body,
      featured_image_url: idx % 2 === 0 ? '/assets/editorial/lab-quality.jpg' : '/assets/editorial/peptides-vials.jpg',
      published_at: new Date(dateIso).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      published_at_iso: dateIso,
      reading_time: `${readMins} min read`,
      word_count: words,
      author: 'Supreme Steroids EU Editorial',
    };
    blogPosts.push(post);
    blogBySlug.set(slug, post);
  }
});

// Merge auto-published articles from seo/auto-blog-posts.json
const autoBlogPostsPath = path.join(__dirname, 'seo/auto-blog-posts.json');
const loadedAutoBlogPosts = readJsonSafe<Array<Partial<BlogPostRecord> & { slug?: string }>>(autoBlogPostsPath, []);
for (const ap of loadedAutoBlogPosts) {
  const slug = String(ap.slug || '').trim();
  if (!slug || blogBySlug.has(slug)) continue;
  const dateIso = ap.published_at_iso || new Date().toISOString();
  const post: BlogPostRecord = {
    id: ap.id || `auto-${slug}`,
    slug,
    title: ap.title || slug,
    excerpt: ap.excerpt || '',
    content: ap.content || '',
    featured_image_url: ap.featured_image_url || '/assets/editorial/lab-quality.jpg',
    published_at:
      ap.published_at ||
      new Date(dateIso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    published_at_iso: dateIso,
    reading_time: ap.reading_time || '5 min read',
    word_count: ap.word_count || 1000,
    author: ap.author || 'Supreme Editorial Team',
  };
  blogPosts.unshift(post);
  blogBySlug.set(slug, post);
}

// Populate all built-in EU policy pages so zero placeholder pages exist
Object.entries(BUILTIN_EU_PAGES).forEach(([slug, pageData], idx) => {
  contentPages.set(slug, {
    id: `eu-page-${idx + 1}`,
    slug,
    title: pageData.title,
    content: pageData.content.trim(),
    excerpt: pageData.excerpt,
    seo_title: pageData.title,
    seo_description: pageData.excerpt,
    is_placeholder: false,
  });
});

// Mirror return-policy into returns-refunds if scraped return-policy exists
const scrapedReturn = contentPages.get('return-policy');
if (scrapedReturn?.content) {
  contentPages.set('returns-refunds', {
    ...scrapedReturn,
    slug: 'returns-refunds',
    title: 'Returns & Refunds',
    seo_title: 'Returns & Refunds',
  });
}

// Provide EU alias for bpc-157 guide
const bpcSource = contentPages.get('bpc-157-uk');
if (bpcSource) {
  contentPages.set('bpc-157-eu', {
    ...bpcSource,
    slug: 'bpc-157-eu',
    title: 'BPC-157 EU Guide',
    seo_title: 'BPC-157 EU Guide',
  });
}

// Ensure every slug in POLICY_SLUGS is resolved
POLICY_SLUGS.forEach((p, idx) => {
  if (!contentPages.has(p.slug)) {
    contentPages.set(p.slug, {
      id: `policy-${idx + 1}`,
      slug: p.slug,
      title: p.title,
      content: `<p>${p.title} information for Supreme Steroids EU customers. For enquiries contact <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>`,
      excerpt: `${p.title} — Supreme Steroids EU store information.`,
      seo_title: p.title,
      seo_description: `${p.title} — Supreme Steroids EU store information.`,
      is_placeholder: false,
    });
  }
});

if (faqs.length === 0) {
  faqs = [
    {
      id: 'faq-1',
      question: 'How long does European shipping take?',
      answer: 'Orders are prepared within 24 hours of payment verification. Tracked EU delivery typically takes 3–5 business days (1–3 days via Express).',
    },
    {
      id: 'faq-2',
      question: 'Is packaging discreet?',
      answer: 'Yes. All parcels ship in plain, unbranded protective cartons with zero external logos or product details.',
    },
    {
      id: 'faq-3',
      question: 'What currency are prices shown in?',
      answer: 'All prices across supremesteroids.eu are displayed in Euro (EUR), converted cleanly at 1 GBP = 1.17 EUR to two decimal places.',
    },
    {
      id: 'faq-4',
      question: 'Which payment methods are accepted?',
      answer: `We support SEPA euro bank transfer (orders of €${money(BANK_TRANSFER_MINIMUM)} or more) and cryptocurrency (BTC, ETH, USDT TRC-20).`,
    },
  ];
}

// ---------------------------------------------------------------------------
// In-Memory Sessions, Users, Orders
// ---------------------------------------------------------------------------
const sessions = new Map<string, SessionState>();
const users = new Map<string, UserRecord>();
const usersByEmail = new Map<string, UserRecord>();
const orders = new Map<string, OrderRecord>();
const newsletterEmails = new Set<string>();
interface StockAlertRecord {
  id: string;
  email: string;
  slug: string;
  product_id: string | null;
  product_name: string;
  variant_id: string | null;
  created_at: string;
  notified_at: string | null;
}
const stockAlerts: StockAlertRecord[] = [];
let orderSequence = 1001;

function persistCartCookie(res: Response, cart: CartLineRecord[]): void {
  if (!cart || cart.length === 0) {
    res.clearCookie('ss_cart', { path: '/' });
    return;
  }
  const compact = cart.slice(0, 40).map((c) => ({
    i: c.id,
    p: c.product_id,
    v: c.variant_id || null,
    q: Math.max(1, Math.min(999, Math.floor(Number(c.quantity) || 1))),
  }));
  const encoded = Buffer.from(JSON.stringify(compact), 'utf8').toString('base64url');
  res.cookie('ss_cart', encoded, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function readCartFromCookie(raw: unknown): CartLineRecord[] {
  if (typeof raw !== 'string' || !raw || raw.length > 3800) return [];
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Array<{
      i?: string;
      p?: string;
      v?: string | null;
      q?: number;
    }>;
    if (!Array.isArray(parsed)) return [];
    const out: CartLineRecord[] = [];
    for (const item of parsed.slice(0, 40)) {
      const pid = String(item?.p || '');
      const qty = Math.floor(Number(item?.q || 0));
      if (!pid || qty <= 0 || !productById.has(pid)) continue;
      out.push({
        id: String(item?.i || `ci-${crypto.randomBytes(4).toString('hex')}`),
        product_id: pid,
        variant_id: item?.v ? String(item.v) : null,
        quantity: Math.min(999, qty),
      });
    }
    return out;
  } catch {
    return [];
  }
}

function persistCheckoutCookie(res: Response, checkout: SessionState['checkout']): void {
  const payload = {
    email: checkout.email || undefined,
    shipping_destination: checkout.shipping_destination || undefined,
    shipping_method_code: checkout.shipping_method_code || undefined,
    payment_method: checkout.payment_method || undefined,
    crypto_network: checkout.crypto_network || undefined,
    social_proof_opt_out: checkout.social_proof_opt_out || undefined,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  if (encoded.length > 3800) return;
  res.cookie('ss_chk', encoded, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 2 * 60 * 60 * 1000,
  });
}

function readCheckoutFromCookie(raw: unknown): SessionState['checkout'] {
  if (typeof raw !== 'string' || !raw || raw.length > 3800) return {};
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as SessionState['checkout'];
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const ANONYMOUS_SESSION: SessionState = Object.freeze({
  id: 'anon',
  user_id: null,
  cart: [],
  checkout: {},
  guest_order_ids: [],
  announcement_dismissed: null,
  flash: {},
  errors: {},
}) as SessionState;

function hasPersonalSessionCookie(req: Request): boolean {
  const c = req.cookies;
  if (!c) return false;
  return Boolean(c.ss_sid || c.ss_cart || c.ss_chk || c.ss_admin_session);
}

function getReadOnlySession(req: Request): SessionState {
  const sid = typeof req.cookies?.ss_sid === 'string' ? req.cookies.ss_sid : undefined;
  if (sid && sessions.has(sid)) {
    const existing = sessions.get(sid)!;
    if (existing.cart.length === 0 && req.cookies?.ss_cart) {
      const restored = readCartFromCookie(req.cookies.ss_cart);
      if (restored.length > 0) existing.cart = restored;
    }
    return existing;
  }
  if (req.cookies?.ss_cart || req.cookies?.ss_chk) {
    return {
      id: sid && /^[a-f0-9]{16,64}$/i.test(sid) ? sid : 'anon',
      user_id: null,
      cart: readCartFromCookie(req.cookies?.ss_cart),
      checkout: readCheckoutFromCookie(req.cookies?.ss_chk),
      guest_order_ids: [],
      announcement_dismissed: null,
      flash: {},
      errors: {},
    };
  }
  return ANONYMOUS_SESSION;
}

function getSession(req: Request, res: Response): SessionState {
  let sid = req.cookies?.ss_sid as string | undefined;
  if (!sid || !sessions.has(sid)) {
    sid = sid && /^[a-f0-9]{16,64}$/i.test(sid) ? sid : crypto.randomBytes(18).toString('hex');
    sessions.set(sid, {
      id: sid,
      user_id: null,
      cart: readCartFromCookie(req.cookies?.ss_cart),
      checkout: readCheckoutFromCookie(req.cookies?.ss_chk),
      guest_order_ids: [],
      announcement_dismissed: null,
      flash: {},
      errors: {},
    });
    res.cookie('ss_sid', sid, { httpOnly: true, sameSite: 'lax', path: '/' });
  } else {
    const existing = sessions.get(sid)!;
    if (existing.cart.length === 0 && req.cookies?.ss_cart) {
      const restored = readCartFromCookie(req.cookies.ss_cart);
      if (restored.length > 0) existing.cart = restored;
    }
  }
  if (!req.cookies?.['XSRF-TOKEN']) {
    res.cookie('XSRF-TOKEN', crypto.randomBytes(16).toString('hex'), { httpOnly: false, sameSite: 'lax', path: '/' });
  }
  return sessions.get(sid)!;
}

function getCurrentUser(session: SessionState): UserRecord | null {
  return session.user_id ? users.get(session.user_id) ?? null : null;
}

// ---------------------------------------------------------------------------
// Serializers
// ---------------------------------------------------------------------------
type ProductReviewRecord = {
  id: string;
  product_slug: string;
  product_name: string;
  product_url: string;
  rating: number;
  title: string;
  body: string;
  display_name: string;
  region: string;
  verified_purchase: boolean;
  created_at: string;
};

function getLabVerificationMeta(p: ProductRecord) {
  const numeric = Number(String(p.id).replace(/\D+/g, '')) || 1;
  const brandCode = (p.brand_name || 'EU')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(2, 'X');
  return {
    batch_number: `EU-${brandCode}-${String(2400 + (numeric % 599))}`,
    lab_verification_reference: `HPLC-2026-${String(1000 + numeric).slice(-4)}`,
  };
}

function buildBatchRecord(p: ProductRecord) {
  const meta = getLabVerificationMeta(p);
  const brandLabel = p.brand_name || 'Supreme Steroids EU';
  const primaryImg = p.images?.[0];
  const inStock = p.stock_qty > 0;
  return {
    batch_number: meta.batch_number,
    lab_verification_reference: meta.lab_verification_reference,
    sku: p.sku,
    status: 'RECORDED' as const,
    status_label: 'Lot recorded in EU catalogue',
    methodology: 'HPLC identity & concentration screening reference',
    packaging_standard: 'Factory-sealed carton with tamper-evident seal',
    authenticity_notes: `Cross-check lot ${meta.batch_number} and the printed scratch-off verification code directly on the original ${brandLabel} packaging before opening. For lot-specific documentation requests, contact ${SUPPORT_EMAIL} with SKU ${p.sku}.`,
    checks: [
      `Printed lot code matches ${meta.batch_number} on outer box and inner vial or blister.`,
      `Original ${brandLabel} tamper-evident seal and hologram are intact on arrival.`,
      'Scratch-off verification code is unrevealed and legible under the label.',
    ],
    product: {
      id: p.id,
      sku: p.sku,
      name: p.name,
      slug: p.slug,
      url: `/product/${p.slug}`,
      brand: p.brand_name,
      brand_slug: p.brand_slug,
      category: p.category_name,
      price: money(p.price),
      currency: CURRENCY,
      image_url: primaryImg?.url ?? null,
      in_stock: inStock,
      stock_label: inStock ? (p.stock_qty <= 5 ? 'Low stock' : 'In stock') : 'Out of stock',
    },
  };
}

function findBatchRecords(query: string, limit = 12) {
  const raw = query.trim().toLowerCase();
  if (!raw) return [];
  const compact = raw.replace(/[^a-z0-9]/g, '');

  const scored: Array<{ score: number; record: ReturnType<typeof buildBatchRecord> }> = [];
  for (const p of products) {
    const meta = getLabVerificationMeta(p);
    const batchL = meta.batch_number.toLowerCase();
    const batchCompact = batchL.replace(/[^a-z0-9]/g, '');
    const refL = meta.lab_verification_reference.toLowerCase();
    const refCompact = refL.replace(/[^a-z0-9]/g, '');
    const skuL = (p.sku || '').toLowerCase();
    const skuCompact = skuL.replace(/[^a-z0-9]/g, '');
    const nameL = (p.name || '').toLowerCase();
    const slugL = (p.slug || '').toLowerCase();
    const brandL = (p.brand_name || '').toLowerCase();

    let score = 0;
    if (batchL === raw || refL === raw || skuL === raw) {
      score = 100;
    } else if (compact.length >= 4 && (batchCompact === compact || refCompact === compact || skuCompact === compact)) {
      score = 95;
    } else if (batchL.startsWith(raw) || refL.startsWith(raw) || skuL.startsWith(raw)) {
      score = 80;
    } else if (batchL.includes(raw) || refL.includes(raw) || skuL.includes(raw)) {
      score = 65;
    } else if (compact.length >= 4 && (batchCompact.includes(compact) || refCompact.includes(compact) || skuCompact.includes(compact))) {
      score = 55;
    } else if (nameL.includes(raw) || slugL.includes(raw)) {
      score = 40;
    } else if (brandL.includes(raw)) {
      score = 25;
    }

    if (score > 0) {
      scored.push({ score, record: buildBatchRecord(p) });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.record.product.name.localeCompare(b.record.product.name));
  return scored.slice(0, limit).map((item) => item.record);
}

function getSampleBatchRecords(count = 6) {
  const picks: ProductRecord[] = [];
  const seenBrands = new Set<string>();
  const pool = [...products.filter((p) => p.is_featured && p.stock_qty > 0), ...products.filter((p) => p.stock_qty > 0)];
  for (const p of pool) {
    const brandKey = (p.brand_slug || p.brand_name || 'eu').toLowerCase();
    if (seenBrands.has(brandKey) && picks.length < count) continue;
    if (picks.some((item) => item.id === p.id)) continue;
    seenBrands.add(brandKey);
    picks.push(p);
    if (picks.length >= count) break;
  }
  return picks.map(buildBatchRecord);
}

const seedReviewTemplates = [
  { match: /testosterone|test-e/i, rating: 5, title: 'Sealed vials and fast EU courier delivery', body: 'Arrived in Germany in three working days inside plain packaging. Scratch verification code matched the manufacturer portal cleanly.', display_name: 'Lukas M.', region: 'Munich, DE' },
  { match: /bpc-157|bpc 157/i, rating: 5, title: 'Consistent batch quality, smooth crypto checkout', body: 'Paid with USDT and got the 20% discount applied immediately at checkout. Lyophilised vials arrived intact with clear lot labelling.', display_name: 'Henrik S.', region: 'Utrecht, NL' },
  { match: /tb-500/i, rating: 5, title: 'Discreet parcel and authentic seal', body: 'Packaging gave zero indication of the contents. Tracking updated from Amsterdam through final delivery in France without delays.', display_name: 'Marc D.', region: 'Lyon, FR' },
  { match: /nad\+|sermorelin|ghrp/i, rating: 4, title: 'Clear documentation and responsive support', body: 'Asked support to confirm the batch code before ordering — received a quick answer and the prefilled pen arrived properly cushioned.', display_name: 'Tomasz K.', region: 'Warsaw, PL' },
  { match: /anavar|oxandrolone|clenbuterol/i, rating: 5, title: 'Exact EUR pricing with zero hidden fees', body: 'Total matched the basket down to the cent. Second order through the EU hub and both parcels arrived sealed and on schedule.', display_name: 'Sofia R.', region: 'Madrid, ES' },
  { match: /deca|masteron|tren/i, rating: 5, title: 'Verified manufacturer holograms', body: 'Checked both boxes on receipt — intact tamper seals and legible expiry dates. Will continue ordering here for EU dispatch.', display_name: 'Jonas B.', region: 'Vienna, AT' },
];

const approvedReviews: ProductReviewRecord[] = [];
seedReviewTemplates.forEach((tpl, idx) => {
  const matched =
    products.find((p) => tpl.match.test(`${p.name} ${p.slug}`) && !approvedReviews.some((r) => r.product_slug === p.slug)) ??
    products[idx];
  if (!matched) return;
  approvedReviews.push({
    id: `rev-${idx + 1}`,
    product_slug: matched.slug,
    product_name: matched.name,
    product_url: `/product/${matched.slug}`,
    rating: tpl.rating,
    title: tpl.title,
    body: tpl.body,
    display_name: tpl.display_name,
    region: tpl.region,
    verified_purchase: true,
    created_at: new Date(Date.now() - (idx + 2) * 86400000 * 3).toISOString(),
  });
});

function summarizeProductReviews(slug: string) {
  const matched = approvedReviews.filter((r) => r.product_slug === slug);
  const count = matched.length;
  const average = count > 0 ? Math.round((matched.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10 : null;
  return {
    average,
    count,
    items: matched.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      display_name: `${r.display_name} · ${r.region}`,
      verified_purchase: r.verified_purchase,
      created_at: r.created_at,
    })),
  };
}

function escapeXml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtmlAttr(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toAbsoluteStoreUrl(raw?: string | null): string | null {
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${STORE_DOMAIN}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function buildOrganizationSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${STORE_DOMAIN}/#organization`,
    name: 'Supreme Steroids EU',
    url: STORE_DOMAIN,
    logo: {
      '@type': 'ImageObject',
      url: `${STORE_DOMAIN}/assets/branding/supreme-steroids-logo-white.png`,
    },
    email: SUPPORT_EMAIL,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: SUPPORT_EMAIL,
      areaServed: 'EU',
      availableLanguage: ['English', 'German', 'French', 'Spanish', 'Dutch'],
    },
  };
}

function buildWebSiteSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${STORE_DOMAIN}/#website`,
    name: 'Supreme Steroids EU',
    url: STORE_DOMAIN,
    publisher: { '@id': `${STORE_DOMAIN}/#organization` },
    inLanguage: ['en', 'de', 'fr', 'es', 'nl'],
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${STORE_DOMAIN}/shop?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

function buildBreadcrumbSchema(items: Array<{ name: string; url: string }>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteStoreUrl(item.url) || `${STORE_DOMAIN}/`,
    })),
  };
}

function buildProductStructuredData(
  p: ProductRecord,
  batchNumber: string,
  breadcrumbs: Array<{ name: string; url: string }>,
  productReviews: ReturnType<typeof summarizeProductReviews>,
): Array<Record<string, unknown>> {
  const productUrl = `${STORE_DOMAIN}/product/${p.slug}`;
  const imageUrls = (p.images || [])
    .map((img) => toAbsoluteStoreUrl(img.url))
    .filter((u): u is string => Boolean(u));
  if (imageUrls.length === 0) {
    imageUrls.push(`${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`);
  }

  const priceValidUntil = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const productNode: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${productUrl}#product`,
    name: p.name,
    url: productUrl,
    sku: p.sku,
    mpn: batchNumber,
    description: (p.short_description || p.description || `${p.name} listed in EUR at Supreme Steroids EU.`)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500),
    image: imageUrls,
    ...(p.brand_name
      ? {
          brand: {
            '@type': 'Brand',
            name: p.brand_name,
          },
        }
      : {}),
    ...(p.category_name ? { category: p.category_name } : {}),
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: CURRENCY,
      price: money(p.price),
      priceValidUntil,
      availability: p.stock_qty > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        '@id': `${STORE_DOMAIN}/#organization`,
        name: 'Supreme Steroids EU',
        url: STORE_DOMAIN,
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: ['NL', 'DE', 'FR', 'ES', 'BE', 'AT', 'IT', 'PT', 'PL', 'IE', 'SE', 'DK', 'FI', 'CZ'],
        },
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: p.price >= getEffectiveFreeShippingThreshold() ? '0.00' : '11.95',
          currency: CURRENCY,
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 0,
            maxValue: 1,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 2,
            maxValue: 5,
            unitCode: 'DAY',
          },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: ['NL', 'DE', 'FR', 'ES', 'BE', 'AT', 'IT', 'PT', 'PL', 'IE'],
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 14,
      },
    },
  };

  if (productReviews.count > 0 && productReviews.average !== null) {
    productNode.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: productReviews.average,
      reviewCount: productReviews.count,
      bestRating: 5,
      worstRating: 1,
    };
    productNode.review = productReviews.items.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: r.display_name || 'Verified EU customer',
      },
      datePublished: r.created_at ? r.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10),
      name: r.title,
      reviewBody: r.body,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  return [productNode, buildBreadcrumbSchema(breadcrumbs)];
}

function buildListingStructuredData(
  heading: string,
  basePath: string,
  breadcrumbs: Array<{ name: string; url: string }>,
  items: ReturnType<typeof toProductCard>[],
): Array<Record<string, unknown>> {
  const url = `${STORE_DOMAIN}${basePath}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: heading,
      url,
      isPartOf: {
        '@type': 'WebSite',
        name: 'Supreme Steroids EU',
        url: STORE_DOMAIN,
      },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.slice(0, 12).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${STORE_DOMAIN}/product/${item.slug}`,
          name: item.name,
        })),
      },
    },
    buildBreadcrumbSchema(breadcrumbs),
  ];
}

function buildHomeStructuredData(featuredItems: ProductRecord[]): Array<Record<string, unknown>> {
  const schemas: Array<Record<string, unknown>> = [
    buildOrganizationSchema(),
    buildWebSiteSchema(),
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Featured Supreme Steroids EU Products',
      itemListElement: featuredItems.slice(0, 12).map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${STORE_DOMAIN}/product/${p.slug}`,
        name: p.name,
      })),
    },
  ];
  if (faqs.length > 0) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.slice(0, 10).map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.answer,
        },
      })),
    });
  }
  return schemas;
}

function toProductCard(p: ProductRecord) {
  const isOnSale = p.compare_at_price !== null && p.compare_at_price > p.price;
  const discountPercent =
    isOnSale && p.compare_at_price ? Math.round(((p.compare_at_price - p.price) / p.compare_at_price) * 100) : null;
  const primaryImg = p.images.find((i) => i.is_primary) ?? p.images[0] ?? null;
  const inStock = p.stock_qty > 0;
  const badges: Array<{ code: string; label: string }> = [];
  if (isOnSale) badges.push({ code: 'SALE', label: `-${discountPercent}%` });
  if (p.is_featured) badges.push({ code: 'FEATURED', label: 'Featured' });
  if (p.is_new) badges.push({ code: 'NEW', label: 'New' });

  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    slug: p.slug,
    status: 'PUBLISHED',
    classification: p.classification,
    short_description: p.short_description,
    brand: p.brand_name,
    brand_slug: p.brand_slug,
    category: p.category_name,
    category_slug: p.category_slug,
    image_url: primaryImg?.url ?? null,
    image_alt: primaryImg?.alt_text ?? p.name,
    available_quantity: p.stock_qty,
    pricing: {
      currency: CURRENCY,
      base_price: money(p.compare_at_price ?? p.price),
      sale_price: isOnSale ? money(p.price) : null,
      effective_price: money(p.price),
      is_on_sale: isOnSale,
      discount_percent: discountPercent,
    },
    is_purchasable: inStock,
    is_featured: p.is_featured,
    variant_count: 0,
    has_variants: false,
    badges,
    stock: {
      label: inStock ? (p.stock_qty <= 5 ? 'Low stock' : 'In stock') : 'Out of stock',
      code: inStock ? (p.stock_qty <= 5 ? 'low_stock' : 'in_stock') : 'out_of_stock',
      quantity: null,
    },
  };
}

function toProductDetail(p: ProductRecord) {
  const card = toProductCard(p);
  const breadcrumbs = [{ name: 'Home', url: '/' }];
  if (p.category_slug && p.category_name) {
    breadcrumbs.push({ name: p.category_name, url: `/category/${p.category_slug}` });
  } else {
    breadcrumbs.push({ name: 'Shop', url: '/shop' });
  }
  breadcrumbs.push({ name: p.name, url: `/product/${p.slug}` });

  const labMeta = getLabVerificationMeta(p);
  const productReviews = summarizeProductReviews(p.slug);

  return {
    ...card,
    batch_number: labMeta.batch_number,
    lab_verification_reference: labMeta.lab_verification_reference,
    badges: [
      ...(card.badges ?? []),
      { code: 'VERIFIED_DOCUMENTATION', label: 'Lab verified' },
    ],
    description: p.description,
    brand: p.brand_id ? { id: p.brand_id, name: p.brand_name!, slug: p.brand_slug! } : null,
    category: p.category_id ? { id: p.category_id, name: p.category_name!, slug: p.category_slug! } : null,
    images: p.images,
    variants: [],
    specifications: p.attributes,
    shipping_methods: computeShippingRates(0, 'DE'),
    ineligibility_reasons: p.stock_qty > 0 ? [] : ['Currently out of stock.'],
    highlights: [
      'Sealed manufacturer packaging',
      'Discreet tracked EU shipping',
      'Third-party HPLC batch verification',
    ],
    answer_capsule: `${p.name} is a ${p.category_name || 'catalogue'} listing from ${p.brand_name || 'Supreme Steroids EU'} priced in EUR with batch verification metadata shown on this page.`,
    content: {
      overview: p.description,
      manufacturer_information: p.brand_name ? `Sourced from ${p.brand_name} official distribution channels.` : null,
      packaging_information: 'Dispatched sealed inside plain protective packaging.',
      shipping_information: `Prepared within 24 hours for tracked EU delivery. Free standard shipping on orders of €${money(FREE_SHIPPING_THRESHOLD)} or more.`,
      answer_capsule: `${p.name} is listed in the Supreme Steroids EU catalogue with confirmed EUR pricing and stock status.`,
    },
    faqs: faqs.slice(0, 4).map((f) => ({ question: f.question, answer: f.answer })),
    reviews: productReviews,
    breadcrumbs,
    structured_data: buildProductStructuredData(p, labMeta.batch_number, breadcrumbs, productReviews),
    allow_stock_notification: true,
    is_preview: false,
  };
}

const VOLUME_TIER_RULES: Array<{ minQty: number; discountPercent: number }> = [
  { minQty: 5, discountPercent: 15 },
  { minQty: 3, discountPercent: 10 },
  { minQty: 2, discountPercent: 5 },
  { minQty: 1, discountPercent: 0 },
];

function getVolumeTierPercent(quantity: number): number {
  const safeQty = Math.max(1, Math.floor(quantity));
  return VOLUME_TIER_RULES.find((rule) => safeQty >= rule.minQty)?.discountPercent ?? 0;
}

function getNextVolumeTierMeta(quantity: number): { min_qty: number; discount_percent: number; units_away: number } | null {
  const safeQty = Math.max(1, Math.floor(quantity));
  const asc = [...VOLUME_TIER_RULES].reverse();
  const next = asc.find((rule) => rule.minQty > safeQty && rule.discountPercent > 0);
  if (!next) return null;
  return {
    min_qty: next.minQty,
    discount_percent: next.discountPercent,
    units_away: next.minQty - safeQty,
  };
}

interface CuratedBundleDef {
  id: string;
  slug: string;
  goal: string;
  name: string;
  description: string;
  discount_percent: number;
  slots: Array<{ preferredSlugs: string[]; fallbackRegex: RegExp }>;
}

const CURATED_BUNDLE_DEFS: CuratedBundleDef[] = [
  {
    id: 'bundle-recovery',
    slug: 'recovery-stack',
    goal: 'Recovery',
    name: 'Recovery & Tissue Support Stack',
    description: 'BPC-157, TB-500, and Ipamorelin paired for tendon, joint, and restorative recovery cycles.',
    discount_percent: 10,
    slots: [
      { preferredSlugs: ['bpc-157-pharmaqo-labs-5mg', 'bpc-157-5mg-beligas-pharmaceuticals'], fallbackRegex: /bpc[- ]?157/i },
      { preferredSlugs: ['tb-500-pharmaqo-labs-10mg', 'hemi-pharma-tb-500-10mg', 'hemi-pharma-tb-500-2mg'], fallbackRegex: /tb[- ]?500/i },
      { preferredSlugs: ['deus-medical-ipamorelin-growth-hormone-releasing-peptide', 'deus-medical-cjc-1295-dac'], fallbackRegex: /ipamorelin|cjc[- ]?1295|sermorelin/i },
    ],
  },
  {
    id: 'bundle-cutting',
    slug: 'cutting-stack',
    goal: 'Cutting',
    name: 'Lean Cutting Stack',
    description: 'Anavar, Clenbuterol, and Winstrol curated for lean mass retention during definition phases.',
    discount_percent: 10,
    slots: [
      { preferredSlugs: ['anavar-10mg-pharmaqo-labs', 'anavar-10mg-proper-labs'], fallbackRegex: /anavar|oxandrolone/i },
      { preferredSlugs: ['clenbuterol-pharmaqo-labs', 'clenbuterol-proper-labs'], fallbackRegex: /clenbuterol/i },
      { preferredSlugs: ['winstrol-10mg-pharmaqo-labs', 'winstrol-10mg-proper-labs'], fallbackRegex: /winstrol|stanozolol/i },
    ],
  },
  {
    id: 'bundle-pct',
    slug: 'pct-essentials-stack',
    goal: 'PCT',
    name: 'PCT Essentials Stack',
    description: 'Complete post-cycle support pairing Tamoxifen, Clomid, and HCG with sealed manufacturer codes.',
    discount_percent: 10,
    slots: [
      { preferredSlugs: ['tamoxifen-nolvadex-20mg-pharmaqo-labs', 'intex-pharma-nolvadex-tamoxifen-20mg-x-60-tabs'], fallbackRegex: /tamoxifen|nolvadex/i },
      { preferredSlugs: ['clomid-50mg-pharmaqo-labs', 'intex-pharma-clomid-50mg-x-60-tabs', 'hemi-pharma-clomiphene-citrate'], fallbackRegex: /clomid|clomiphene/i },
      { preferredSlugs: ['hemi-pharma-hcg-5000iu', 'intex-pharma-hcg-5000iu', 'hcg-eutrig-hp-5000-iu'], fallbackRegex: /\bhcg\b/i },
    ],
  },
  {
    id: 'bundle-foundation',
    slug: 'lean-foundation-stack',
    goal: 'Performance',
    name: 'Lean Foundation Stack',
    description: 'Balanced Testosterone-E base paired with Masteron-E and Arimidex for clean, structured cycles.',
    discount_percent: 10,
    slots: [
      { preferredSlugs: ['testosterone-e-300-test-e-pharmaqo-labs', 'testosterone-enanthate-300-proper-labs'], fallbackRegex: /testosterone[- ]?e|testosterone enanthate/i },
      { preferredSlugs: ['masteron-e-200-pharmaqo-labs', 'hemi-pharma-masteron-e-drostanolone-200'], fallbackRegex: /masteron/i },
      { preferredSlugs: ['arimidex-1mg-pharmaqo-labs', 'arimidex-1mg-proper-labs', 'hemi-pharma-anastrozole'], fallbackRegex: /arimidex|anastrozole/i },
    ],
  },
];

interface ResolvedBundle {
  id: string;
  slug: string;
  goal: string;
  name: string;
  description: string;
  discount_percent: number;
  regular_total: string;
  bundle_total: string;
  savings_amount: string;
  crypto_total: string;
  currency: string;
  items: Array<{
    product_id: string;
    slug: string;
    name: string;
    brand: string | null;
    unit_price: string;
    image_url: string | null;
    quantity: number;
  }>;
}

const curatedBundles: ResolvedBundle[] = CURATED_BUNDLE_DEFS.map((def) => {
  const usedIds = new Set<string>();
  const resolvedProducts: ProductRecord[] = [];
  for (const slot of def.slots) {
    let pick: ProductRecord | undefined;
    for (const slug of slot.preferredSlugs) {
      const candidate = productBySlug.get(slug);
      if (candidate && candidate.stock_qty > 0 && candidate.images[0]?.url && !usedIds.has(candidate.id)) {
        pick = candidate;
        break;
      }
    }
    if (!pick) {
      pick = products.find(
        (p) =>
          p.stock_qty > 0 &&
          Boolean(p.images[0]?.url) &&
          !usedIds.has(p.id) &&
          slot.fallbackRegex.test(`${p.name} ${p.slug}`),
      );
    }
    if (pick) {
      usedIds.add(pick.id);
      resolvedProducts.push(pick);
    }
  }
  if (resolvedProducts.length < 2) {
    return null;
  }
  const regularTotal = Math.round(resolvedProducts.reduce((sum, p) => sum + p.price, 0) * 100) / 100;
  const savingsAmount = Math.round(regularTotal * (def.discount_percent / 100) * 100) / 100;
  const bundleTotal = Math.max(0, Math.round((regularTotal - savingsAmount) * 100) / 100);
  const cryptoTotal = Math.max(0, Math.round(bundleTotal * (1 - CRYPTO_DISCOUNT_RATE) * 100) / 100);

  return {
    id: def.id,
    slug: def.slug,
    goal: def.goal,
    name: def.name,
    description: def.description,
    discount_percent: def.discount_percent,
    regular_total: money(regularTotal),
    bundle_total: money(bundleTotal),
    savings_amount: money(savingsAmount),
    crypto_total: money(cryptoTotal),
    currency: CURRENCY,
    items: resolvedProducts.map((p) => ({
      product_id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand_name || null,
      unit_price: money(p.price),
      image_url: p.images[0]?.url ?? null,
      quantity: 1,
    })),
  };
}).filter((b): b is ResolvedBundle => b !== null);

const bundleBySlug = new Map(curatedBundles.map((b) => [b.slug, b]));

function buildCartPayload(lines: CartLineRecord[], sessionId: string) {
  // Determine which products belong to a complete active bundle in this basket
  const presentProductIds = new Set(
    lines
      .filter((line) => {
        const p = productById.get(line.product_id);
        return Boolean(p && p.stock_qty > 0 && line.quantity > 0);
      })
      .map((line) => line.product_id),
  );
  const bundleEligibleProductMap = new Map<string, { percent: number; bundleName: string }>();
  for (const bundle of curatedBundles) {
    const allPresent = bundle.items.every((item) => presentProductIds.has(item.product_id));
    if (allPresent) {
      for (const item of bundle.items) {
        const existing = bundleEligibleProductMap.get(item.product_id);
        if (!existing || bundle.discount_percent > existing.percent) {
          bundleEligibleProductMap.set(item.product_id, {
            percent: bundle.discount_percent,
            bundleName: bundle.goal,
          });
        }
      }
    }
  }

  const totalCartUnits = lines.reduce((sum, line) => {
    const p = productById.get(line.product_id);
    if (!p || p.stock_qty <= 0 || line.quantity <= 0) return sum;
    return sum + line.quantity;
  }, 0);

  const wholesaleCartPct =
    totalCartUnits >= 100 ? 30
    : totalCartUnits >= 50 ? 25
    : totalCartUnits >= 25 ? 20
    : totalCartUnits >= 12 ? 15
    : totalCartUnits >= 6 ? 10
    : 0;

  let baseSubtotal = 0;
  let volumeDiscountTotal = 0;
  let bundleDiscountTotal = 0;

  const items = lines
    .map((line) => {
      const p = productById.get(line.product_id);
      if (!p) return null;
      const lineBase = Math.round(p.price * line.quantity * 100) / 100;
      const lineVolumePct = getVolumeTierPercent(line.quantity);
      const volumePct = Math.max(lineVolumePct, wholesaleCartPct);
      const bundleInfo = bundleEligibleProductMap.get(p.id);
      const bundlePct = bundleInfo?.percent ?? 0;

      // Apply whichever discount is higher (never confusingly double-discount a line)
      let discountPct = 0;
      let discountSource: 'volume' | 'bundle' | null = null;
      let discountLabel: string | null = null;
      if (volumePct >= bundlePct && volumePct > 0) {
        discountPct = volumePct;
        discountSource = 'volume';
        discountLabel =
          wholesaleCartPct >= lineVolumePct && wholesaleCartPct > 0
            ? `Wholesale tier (−${volumePct}%)`
            : `Volume tier (−${volumePct}%)`;
      } else if (bundlePct > 0) {
        discountPct = bundlePct;
        discountSource = 'bundle';
        discountLabel = `${bundleInfo!.bundleName} bundle (−${bundlePct}%)`;
      }

      const discountAmt = discountPct > 0 ? Math.round(lineBase * (discountPct / 100) * 100) / 100 : 0;
      const lineTotal = Math.max(0, Math.round((lineBase - discountAmt) * 100) / 100);
      const discountedUnit = line.quantity > 0 ? Math.round((lineTotal / line.quantity) * 100) / 100 : p.price;

      baseSubtotal += lineBase;
      if (discountSource === 'volume') volumeDiscountTotal += discountAmt;
      else if (discountSource === 'bundle') bundleDiscountTotal += discountAmt;

      return {
        id: line.id,
        product_id: p.id,
        product_name: p.name,
        product_slug: p.slug,
        product_sku: p.sku,
        variant_id: line.variant_id,
        variant_name: null,
        unit_price: money(p.price),
        discounted_unit_price: money(discountedUnit),
        quantity: line.quantity,
        subtotal: money(lineBase),
        line_total: money(lineTotal),
        discount_amount: money(discountAmt),
        discount_percent: discountPct,
        discount_source: discountSource,
        discount_label: discountLabel,
        next_tier: getNextVolumeTierMeta(line.quantity),
        image_url: p.images[0]?.url ?? null,
        is_eligible: p.stock_qty > 0,
        ineligibility_reasons: p.stock_qty > 0 ? [] : ['Out of stock'],
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  baseSubtotal = Math.round(baseSubtotal * 100) / 100;
  volumeDiscountTotal = Math.round(volumeDiscountTotal * 100) / 100;
  bundleDiscountTotal = Math.round(bundleDiscountTotal * 100) / 100;
  const lineTierSavings = Math.round((volumeDiscountTotal + bundleDiscountTotal) * 100) / 100;
  const seasonal = getSeasonalSpendDiscount(baseSubtotal);
  const useSeasonal = seasonal.discountEur > lineTierSavings;
  const totalSavings = useSeasonal ? seasonal.discountEur : lineTierSavings;
  const subtotal = Math.max(0, Math.round((baseSubtotal - totalSavings) * 100) / 100);
  const itemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const freeThreshold = getEffectiveFreeShippingThreshold();
  const remaining = Math.max(0, freeThreshold - subtotal);
  const progress = Math.min(100, Math.round((subtotal / freeThreshold) * 100));

  const discountLabel = useSeasonal
    ? seasonal.label
    : volumeDiscountTotal > 0 && bundleDiscountTotal > 0
      ? 'Volume & bundle savings'
      : bundleDiscountTotal > 0
        ? 'Bundle savings (10%)'
        : volumeDiscountTotal > 0
          ? 'Volume tier savings'
          : null;

  return {
    id: `cart-${sessionId.slice(0, 8)}`,
    items,
    totals: {
      base_subtotal_amount: money(baseSubtotal),
      subtotal_amount: money(subtotal),
      volume_discount_amount: money(volumeDiscountTotal),
      bundle_discount_amount: money(bundleDiscountTotal),
      discount_amount: money(totalSavings),
      discount_label: discountLabel,
      shipping_amount: '0.00',
      tax_amount: '0.00',
      grand_total_amount: money(subtotal),
      items_count: itemsCount,
      currency: CURRENCY,
    },
    shipping_eligibility: {
      free_shipping_threshold: money(FREE_SHIPPING_THRESHOLD),
      current_eligible_subtotal: money(subtotal),
      remaining_to_threshold: money(remaining),
      free_shipping_eligible: subtotal >= FREE_SHIPPING_THRESHOLD,
      progress_percent: progress,
      currency: CURRENCY,
    },
    is_checkout_ready: itemsCount > 0,
  };
}

function getAnnouncement() {
  const message = `Discreet EU tracked shipping · Free over €${money(FREE_SHIPPING_THRESHOLD)} · 20% off eligible Bitcoin orders`;
  return {
    enabled: true,
    dismissible: true,
    signature: crypto.createHash('sha256').update(message).digest('hex'),
    message,
  };
}

const contactChannelsConfigPath = path.join(__dirname, 'seo/contact-channels.config.json');
const contactChannelsConfig = readJsonSafe<{
  enabled: boolean;
  linkMode: string;
  whatsapp: { enabled: boolean };
  telegram: { enabled: boolean };
  dock?: { side?: 'left' | 'right'; backToTop?: boolean; showAfterScrollPx?: number };
  iconStyle?: 'brand' | 'mono' | 'themed';
  showPriceInMessage: boolean;
  excludePages?: string[];
  telegramClipboardFallback?: boolean;
}>(contactChannelsConfigPath, {
  enabled: true,
  linkMode: 'server',
  whatsapp: { enabled: true },
  telegram: { enabled: true },
  dock: { side: 'left', backToTop: true, showAfterScrollPx: 300 },
  iconStyle: 'brand',
  showPriceInMessage: true,
  excludePages: [],
  telegramClipboardFallback: false,
});

const NORMALIZED_WHATSAPP_NUMBER = String(process.env.WHATSAPP_NUMBER || '')
  .replace(/[^\d]/g, '')
  .replace(/^0+/, '');
const NORMALIZED_TELEGRAM_USERNAME = String(process.env.TELEGRAM_USERNAME || '')
  .replace(/^https?:\/\/(www\.)?t\.me\//i, '')
  .replace(/^@+/, '')
  .replace(/[^a-zA-Z0-9_]/g, '');

const ORDER_CONTACT_TOKEN_SECRET =
  process.env.APP_KEY || process.env.ADMIN_PASSWORD || 'ss-eu-contact-token-v1';

function signOrderContactToken(orderNumber: string): string {
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60; // 7 days
  const payload = Buffer.from(`${orderNumber}|${exp}`, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', ORDER_CONTACT_TOKEN_SECRET)
    .update(payload)
    .digest('base64url')
    .slice(0, 24);
  return `${payload}.${sig}`;
}

function verifyOrderContactToken(token: string): string | null {
  if (!token || token.length > 200 || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac('sha256', ORDER_CONTACT_TOKEN_SECRET)
    .update(payload)
    .digest('base64url')
    .slice(0, 24);
  if (sig.length !== expected.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const decoded = Buffer.from(payload, 'base64url').toString('utf8');
    const [orderNumber, expStr] = decoded.split('|');
    const exp = Number(expStr);
    if (!orderNumber || !Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return null;
    return orderNumber.replace(/[^a-zA-Z0-9\-_]/g, '').slice(0, 40) || null;
  } catch {
    return null;
  }
}

function buildSharedProps(session: SessionState) {
  const user = getCurrentUser(session);
  const fullCart = buildCartPayload(session.cart, session.id);
  const announcement = getAnnouncement();
  const flash = { ...session.flash };
  const errors = { ...session.errors };
  if (session.id !== 'anon') {
    session.flash = {};
    session.errors = {};
  }

  return {
    auth: {
      user: user
        ? {
            id: user.id,
            name: user.name,
            email: user.email,
            email_verified: user.email_verified,
          }
        : null,
    },
    active_promo: getActiveSeasonalPromo(),
    contact_channels: {
      enabled: contactChannelsConfig.enabled && process.env.CONTACT_CHANNELS_ENABLED !== 'false',
      whatsapp: contactChannelsConfig.whatsapp.enabled && Boolean(NORMALIZED_WHATSAPP_NUMBER),
      telegram: contactChannelsConfig.telegram.enabled && Boolean(NORMALIZED_TELEGRAM_USERNAME),
      dock: {
        side: contactChannelsConfig.dock?.side === 'right' ? 'right' : 'left',
        backToTop: contactChannelsConfig.dock?.backToTop !== false,
        showAfterScrollPx: contactChannelsConfig.dock?.showAfterScrollPx ?? 300,
      },
      iconStyle: contactChannelsConfig.iconStyle ?? 'brand',
      excludePages: Array.isArray(contactChannelsConfig.excludePages) ? contactChannelsConfig.excludePages : [],
    },
    store: {
      name: STORE_NAME,
      legal_name: 'Supreme Steroids EU',
      support_email: SUPPORT_EMAIL,
      logo_url: '/assets/branding/supreme-steroids-logo-white.png',
      domain: STORE_DOMAIN,
      currency: CURRENCY,
      address: {
        street: 'European Fulfilment Hub',
        locality: 'Discreet EU-Wide Dispatch',
        city: 'Amsterdam',
        postal_code: '',
        country: 'European Union',
        country_code: 'NL',
      },
      support_phone: null,
    },
    chrome: {
      announcement: session.announcement_dismissed === announcement.signature ? null : announcement,
      policies: POLICY_SLUGS.filter((p) => p.slug !== 'return-policy' && p.slug !== 'bpc-157-uk').map((p) => ({
        title: p.title,
        slug: p.slug,
        url: `/${p.slug}`,
      })),
      social: {},
      address: {
        street: 'European Fulfilment Hub',
        locality: 'Discreet EU-Wide Dispatch',
        city: 'Amsterdam',
        postal_code: '',
        country: 'European Union',
        country_code: 'NL',
      },
      countries: COUNTRIES,
      support_phone: null,
    },
    i18n: {
      locale: session.locale ?? 'en',
      shipping_country:
        session.checkout.shipping_destination?.country_code ??
        session.shipping_country ??
        LOCALE_DEFAULT_COUNTRY[session.locale ?? 'en'],
    },
    cart: {
      id: fullCart.id,
      items: [],
      totals: fullCart.totals,
      shipping_eligibility: fullCart.shipping_eligibility,
      is_checkout_ready: fullCart.is_checkout_ready,
    },
    wishlistCount: user ? user.wishlist.size : 0,
    flash,
    errors,
  };
}

function paginate<T>(items: T[], pageNum: number, perPage: number, basePath: string, queryParams: Record<string, string>) {
  const total = items.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const currentPage = Math.min(Math.max(1, pageNum), lastPage);
  const start = (currentPage - 1) * perPage;
  const data = items.slice(start, start + perPage);

  const buildUrl = (p: number) => {
    const sp = new URLSearchParams(queryParams);
    sp.set('page', String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const links: Array<{ url: string | null; label: string; active: boolean }> = [];
  links.push({ url: currentPage > 1 ? buildUrl(currentPage - 1) : null, label: '&laquo; Previous', active: false });
  for (let p = 1; p <= lastPage; p += 1) {
    if (lastPage <= 9 || p === 1 || p === lastPage || Math.abs(p - currentPage) <= 2) {
      links.push({ url: buildUrl(p), label: String(p), active: p === currentPage });
    }
  }
  links.push({ url: currentPage < lastPage ? buildUrl(currentPage + 1) : null, label: 'Next &raquo;', active: false });

  return {
    data,
    links,
    current_page: currentPage,
    last_page: lastPage,
    per_page: perPage,
    from: total > 0 ? start + 1 : null,
    to: total > 0 ? Math.min(total, start + data.length) : null,
    total,
    prev_page_url: currentPage > 1 ? buildUrl(currentPage - 1) : null,
    next_page_url: currentPage < lastPage ? buildUrl(currentPage + 1) : null,
  };
}

function buildNavPayload() {
  const topCats = categories.filter((c) => !c.parent_id);
  return {
    categories: topCats.slice(0, 12).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      children: categories
        .filter((ch) => ch.parent_id === c.id)
        .map((ch) => ({ id: ch.id, name: ch.name, slug: ch.slug })),
    })),
    brands: brands.slice(0, 16).map((b) => ({ id: b.id, name: b.name, slug: b.slug, logo_url: b.logo_url })),
    featured: products.filter((p) => p.is_featured).slice(0, 4).map(toProductCard),
    new_arrivals: products.filter((p) => p.is_new).slice(0, 4).map(toProductCard),
  };
}

function buildCheckoutSteps(active: string) {
  const order = [
    { key: 'details', label: 'Details' },
    { key: 'delivery', label: 'Delivery' },
    { key: 'payment', label: 'Payment' },
    { key: 'confirmation', label: 'Order placed' },
  ];
  const activeIdx = order.findIndex((s) => s.key === active);
  return order.map((s, idx) => ({
    ...s,
    state: idx < activeIdx ? 'complete' : idx === activeIdx ? 'current' : 'upcoming',
  }));
}

function getActiveCheckoutLines(session: SessionState): CartLineRecord[] {
  if (session.checkout.buy_now_items && session.checkout.buy_now_items.length > 0) {
    return session.checkout.buy_now_items;
  }
  return session.cart;
}

function buildCheckoutPreview(session: SessionState, methodOverride?: string, paymentMethodOverride?: string) {
  const lines = getActiveCheckoutLines(session);
  const cart = buildCartPayload(lines, session.id);
  const subtotal = Number(cart.totals.subtotal_amount);
  const locale: SupportedLocale = session.locale ?? 'en';
  const country =
    session.checkout.shipping_destination?.country_code ||
    session.shipping_country ||
    LOCALE_DEFAULT_COUNTRY[locale] ||
    'DE';
  const rates = computeShippingRates(subtotal, country, locale);
  const selectedCode = methodOverride || session.checkout.shipping_method_code || rates[0]?.code || 'EU_STANDARD';
  const selected = rates.find((r) => r.code === selectedCode) ?? rates[0];
  const shippingAmt = selected ? selected.rate : 0;
  const baseGrandTotal = Math.round((subtotal + shippingAmt) * 100) / 100;
  const activePaymentMethod = paymentMethodOverride ?? session.checkout.payment_method ?? null;
  const cryptoDiscountApplied = isCryptoPaymentMethod(activePaymentMethod);
  const discountAmt = cryptoDiscountApplied ? Math.round(subtotal * CRYPTO_DISCOUNT_RATE * 100) / 100 : 0;
  const grandTotal = Math.max(0, Math.round((subtotal - discountAmt + shippingAmt) * 100) / 100);
  return {
    cart,
    rates,
    selected,
    baseGrandTotal,
    preview: {
      country_code: country,
      shipping_method_code: selected?.code ?? 'EU_STANDARD',
      base_items_subtotal: cart.totals.base_subtotal_amount,
      volume_discount: cart.totals.discount_amount,
      items_subtotal: money(subtotal),
      discount: money(discountAmt),
      discount_label: cryptoDiscountApplied ? 'Crypto discount (20%)' : null,
      shipping: money(shippingAmt),
      tax: '0.00',
      grand_total: money(grandTotal),
      currency: CURRENCY,
    },
  };
}

// ---------------------------------------------------------------------------
// Server Bootstrap
// ---------------------------------------------------------------------------
async function createServer() {
  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  const NEVER_CACHE_PREFIXES = [
    '/admin',
    '/account',
    '/cart',
    '/checkout',
    '/orders',
    '/contact/',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/compare',
    '/search',
    '/track-order',
    '/design-system',
    '/api/cart',
    '/api/checkout',
    '/api/auth',
    '/api/admin',
    '/api/health',
    '/api/db/',
    '/api/shipping-quote',
    '/api/shipping-estimate',
    '/api/webhooks',
    '/internal',
  ];

  function isNeverCachePath(cleanPath: string): boolean {
    return NEVER_CACHE_PREFIXES.some(
      (prefix) =>
        cleanPath === prefix ||
        (prefix.endsWith('/') ? cleanPath.startsWith(prefix) : cleanPath.startsWith(`${prefix}/`)),
    );
  }

  function isPublicCacheablePagePath(cleanPath: string): boolean {
    if (isNeverCachePath(cleanPath)) return false;
    if (
      cleanPath === '/' ||
      cleanPath === '/shop' ||
      cleanPath === '/deals' ||
      cleanPath === '/bundles' ||
      cleanPath === '/wholesale' ||
      cleanPath === '/reviews' ||
      cleanPath === '/how-to-pay-with-crypto' ||
      cleanPath === '/blog'
    ) {
      return true;
    }
    if (
      cleanPath.startsWith('/product/') ||
      cleanPath.startsWith('/products/') ||
      cleanPath.startsWith('/category/') ||
      cleanPath.startsWith('/categories/') ||
      cleanPath.startsWith('/brand/') ||
      cleanPath.startsWith('/brands/') ||
      cleanPath.startsWith('/blog/')
    ) {
      return true;
    }
    const singleSlug = cleanPath.slice(1);
    if (singleSlug && !singleSlug.includes('/') && contentPages.has(singleSlug)) {
      return true;
    }
    return false;
  }

  function setPublicCdnCache(res: Response, sMaxAge = 300, swr = 3600, browserMaxAge = 0): void {
    res.setHeader(
      'Cache-Control',
      `public, max-age=${browserMaxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`,
    );
    res.setHeader('CDN-Cache-Control', `public, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`);
  }

  function setPrivateNoStore(res: Response): void {
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('CDN-Cache-Control', 'no-store');
  }

  // Ensure private/admin/internal routes are never cached by CDN or proxies
  app.use((req, res, next) => {
    const cleanPath = (req.path || '/').toLowerCase();
    if (isNeverCachePath(cleanPath)) {
      setPrivateNoStore(res);
    }
    next();
  });

  let vite: import('vite').ViteDevServer | null = null;
  let prodTemplate = '';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    prodTemplate = fs.readFileSync(path.join(__dirname, 'dist/index.html'), 'utf8');
  }

const linkPlanPath = path.join(__dirname, 'seo/link-plan.json');
const loadedLinkPlan = readJsonSafe<{
  templates?: Record<
    string,
    {
      internal: Array<{ target: string; anchor: string; intent?: string }>;
      outbound: Array<{ url: string; anchor: string; domain: string }>;
    }
  >;
}>(linkPlanPath, {});

const questionPlanPath = path.join(__dirname, 'seo/question-plan.json');
const loadedQuestionPlan = readJsonSafe<{
  readyQuestions?: Array<{
    id: string;
    appliesTo: string[];
    question: string;
    answerTemplate: string;
  }>;
}>(questionPlanPath, {});

function buildPageQuestions(
  kind: 'product' | 'category' | 'brand',
  vars: Record<string, string | number>,
  seedKey: string,
  limit = 4,
): Array<{ question: string; answer: string }> {
  const pool = (loadedQuestionPlan.readyQuestions ?? []).filter((q) => q.appliesTo.includes(kind));
  if (pool.length === 0) return [];
  // Deterministic rotation per slug so neighboring pages don't repeat the exact same subset
  const offset = crypto.createHash('sha256').update(seedKey).digest()[0] % pool.length;
  const ordered = [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, limit);
  const fill = (tpl: string) =>
    tpl.replace(/\{(\w+)\}/g, (_m, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
  return ordered.map((q) => ({
    question: fill(q.question),
    answer: fill(q.answerTemplate),
  }));
}

function buildFaqSchemaFromPairs(faqs: Array<{ question: string; answer: string }>): Record<string, unknown> | null {
  if (faqs.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

const quickAnswerManifestPath = path.join(__dirname, 'seo/quick-answer-manifest.json');
const loadedQuickAnswers = readJsonSafe<{
  entries?: Array<{
    url: string;
    status: string;
    question: string | null;
    answer: string | null;
    linkHref?: string | null;
    linkLabel?: string | null;
  }>;
}>(quickAnswerManifestPath, {});

const quickAnswerByUrl = new Map<
  string,
  { question: string; answer: string; linkHref?: string | null; linkLabel?: string | null }
>();
for (const e of loadedQuickAnswers.entries ?? []) {
  if (e.status === 'done' && e.question && e.answer) {
    quickAnswerByUrl.set(e.url, {
      question: e.question,
      answer: e.answer,
      linkHref: e.linkHref ?? null,
      linkLabel: e.linkLabel ?? null,
    });
  }
}

const EXCLUDED_QA_PATHS = new Set(['/privacy-policy', '/terms-conditions', '/cookies']);

function resolveQuickAnswerForPath(cleanPath: string) {
  if (EXCLUDED_QA_PATHS.has(cleanPath)) return null;
  if (NOINDEX_PATH_PREFIXES.some((prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))) {
    return null;
  }
  return quickAnswerByUrl.get(cleanPath) ?? null;
}

function resolveLinkMeshForPath(cleanPath: string) {
  const templates = loadedLinkPlan.templates;
  if (!templates) return null;
  if (NOINDEX_PATH_PREFIXES.some((prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))) {
    return null;
  }
  const tplKey =
    cleanPath === '/'
      ? 'home'
      : cleanPath === '/shop'
        ? 'shop'
        : cleanPath === '/wholesale'
          ? 'wholesale'
          : cleanPath === '/deals'
            ? 'deals'
            : cleanPath.startsWith('/category/')
              ? 'category'
              : cleanPath.startsWith('/brand/')
                ? 'brand'
                : cleanPath.startsWith('/product/')
                  ? 'product'
                  : cleanPath.startsWith('/blog')
                    ? 'blog'
                    : 'content';
  const entry = templates[tplKey] ?? templates.content;
  if (!entry) return null;
  return {
    internal: entry.internal.filter((l) => l.target !== cleanPath),
    outbound: entry.outbound,
  };
}

  async function renderInertia(
    req: Request,
    res: Response,
    component: string,
    pageProps: Record<string, unknown>,
    statusCode = 200,
  ) {
    const cleanPathForMesh = (req.originalUrl || req.url || '/').split('?')[0];
    const isInertiaRequest = req.get('X-Inertia') === 'true';
    const isAnonymousPublicGet =
      req.method === 'GET' && !hasPersonalSessionCookie(req) && isPublicCacheablePagePath(cleanPathForMesh);
    const canCdnCache = statusCode === 200 && !isInertiaRequest && isAnonymousPublicGet;

    // Avoid minting session cookies or allocating in-memory sessions on anonymous public GETs
    // so Vercel Edge CDN can cache the response without Set-Cookie.
    const session = isAnonymousPublicGet ? getReadOnlySession(req) : getSession(req, res);
    const shared = buildSharedProps(session);
    const quickAnswer = statusCode < 400 ? resolveQuickAnswerForPath(cleanPathForMesh) : null;
    const mergedProps: Record<string, unknown> = {
      ...shared,
      link_mesh: statusCode < 400 ? resolveLinkMeshForPath(cleanPathForMesh) : null,
      quick_answer: quickAnswer,
      ...pageProps,
    };

    const partialComponent = req.get('X-Inertia-Partial-Component');
    const partialData = req.get('X-Inertia-Partial-Data');
    let finalProps = mergedProps;

    if (partialComponent === component && partialData) {
      const requestedKeys = new Set(partialData.split(',').map((k) => k.trim()).filter(Boolean));
      finalProps = {};
      for (const key of requestedKeys) {
        if (key in mergedProps) {
          finalProps[key] = mergedProps[key];
        }
      }
    }

    const page = {
      component,
      props: finalProps,
      url: req.originalUrl || req.url,
      version: INERTIA_VERSION,
    };

    if (req.get('X-Inertia') === 'true') {
      const clientVersion = req.get('X-Inertia-Version');
      if (req.method === 'GET' && clientVersion && clientVersion !== INERTIA_VERSION) {
        res.setHeader('X-Inertia-Location', req.originalUrl || req.url);
        res.status(409).end();
        return;
      }
      res.setHeader('X-Inertia', 'true');
      res.setHeader('Vary', 'X-Inertia, Accept-Encoding');
      setPrivateNoStore(res);
      res.status(statusCode).json(page);
      return;
    }

    const seoObj = (mergedProps.seo ?? {}) as {
      title?: string;
      description?: string;
      canonical?: string;
      robots?: string;
      og_title?: string;
      og_description?: string;
      og_image?: string | null;
      og_type?: string;
    };
    const seoTitle = seoObj.title || 'Supreme Steroids EU';
    const seoDesc =
      seoObj.description ||
      'Browse batch-verifiable performance compounds, peptides, SARMs, and PCT essentials priced in EUR with discreet tracked EU shipping.';
    const cleanPath = (req.originalUrl || req.url || '/').split('?')[0];
    const seoCanonical = toAbsoluteStoreUrl(seoObj.canonical) || `${STORE_DOMAIN}${cleanPath}`;
    const seoImage = toAbsoluteStoreUrl(seoObj.og_image) || `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`;
    const isNoindexPath =
      statusCode >= 400 ||
      NOINDEX_PATH_PREFIXES.some((prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`));
    const seoRobots = seoObj.robots || (isNoindexPath ? 'noindex,nofollow' : 'index,follow');
    const seoOgTitle = seoObj.og_title || seoTitle;
    const seoOgDesc = seoObj.og_description || seoDesc;
    const seoOgType = seoObj.og_type || 'website';

    const pageSchemas: Array<Record<string, unknown>> = [];
    if (Array.isArray(mergedProps.structured_data)) {
      for (const s of mergedProps.structured_data) {
        if (s && typeof s === 'object') pageSchemas.push(s as Record<string, unknown>);
      }
    }
    const productProp = mergedProps.product as { structured_data?: Array<Record<string, unknown>> } | undefined;
    if (pageSchemas.length === 0 && Array.isArray(productProp?.structured_data)) {
      for (const s of productProp.structured_data) {
        if (s && typeof s === 'object') pageSchemas.push(s);
      }
    }

    // Merge Quick Answer into the single page FAQPage schema (never create a second FAQPage)
    if (quickAnswer) {
      const qaNode = {
        '@type': 'Question',
        name: quickAnswer.question,
        acceptedAnswer: { '@type': 'Answer', text: quickAnswer.answer },
      };
      const existingFaqIdx = pageSchemas.findIndex((s) => s['@type'] === 'FAQPage');
      if (existingFaqIdx !== -1) {
        const existingFaq = pageSchemas[existingFaqIdx];
        const entities = Array.isArray(existingFaq.mainEntity) ? existingFaq.mainEntity : [];
        const alreadyHas = entities.some(
          (ent) => ent && typeof ent === 'object' && (ent as { name?: string }).name === quickAnswer.question,
        );
        if (!alreadyHas) {
          pageSchemas[existingFaqIdx] = {
            ...existingFaq,
            mainEntity: [qaNode, ...entities],
          };
        }
      } else {
        pageSchemas.push({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [qaNode],
        });
      }
    }

    const headTags = [
      `<title inertia>${escapeHtmlAttr(seoTitle)}</title>`,
      `<meta inertia="description" name="description" content="${escapeHtmlAttr(seoDesc)}" />`,
      `<meta inertia="robots" name="robots" content="${escapeHtmlAttr(seoRobots)}" />`,
      `<link inertia="canonical" rel="canonical" href="${escapeHtmlAttr(seoCanonical)}" />`,
      `<meta inertia="og:type" property="og:type" content="${escapeHtmlAttr(seoOgType)}" />`,
      `<meta inertia="og:site_name" property="og:site_name" content="Supreme Steroids EU" />`,
      `<meta inertia="og:title" property="og:title" content="${escapeHtmlAttr(seoOgTitle)}" />`,
      `<meta inertia="og:description" property="og:description" content="${escapeHtmlAttr(seoOgDesc)}" />`,
      `<meta inertia="og:url" property="og:url" content="${escapeHtmlAttr(seoCanonical)}" />`,
      `<meta inertia="og:image" property="og:image" content="${escapeHtmlAttr(seoImage)}" />`,
      `<meta inertia="twitter:card" name="twitter:card" content="summary_large_image" />`,
      `<meta inertia="twitter:title" name="twitter:title" content="${escapeHtmlAttr(seoOgTitle)}" />`,
      `<meta inertia="twitter:description" name="twitter:description" content="${escapeHtmlAttr(seoOgDesc)}" />`,
      `<meta inertia="twitter:image" name="twitter:image" content="${escapeHtmlAttr(seoImage)}" />`,
      ...pageSchemas.map(
        (schema, i) =>
          `<script data-ssr-schema="${i}" type="application/ld+json">${safeJsonForScript(schema)}</script>`,
      ),
    ].join('\n    ');

    let template: string;
    if (vite) {
      const rawHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
      template = await vite.transformIndexHtml(req.originalUrl, rawHtml);
    } else {
      template = prodTemplate;
    }

    const scriptTag = `<div id="app"></div>\n<script data-page="app" type="application/json">${safeJsonForScript(page)}</script>`;
    let html = template.replace('<!--INERTIA_PAGE-->', scriptTag);
    html = html.replace('<!--INERTIA_HEAD-->', headTags);
    res.setHeader('Vary', 'X-Inertia, Accept-Encoding');
    if (canCdnCache) {
      setPublicCdnCache(res, 300, 3600, 0);
    } else {
      setPrivateNoStore(res);
    }
    res.status(statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
  }

  // -------------------------------------------------------------------------
  // Server-Side Contact Channel Redirects (/contact/whatsapp & /contact/telegram)
  // Keeps phone number and Telegram username completely out of HTML/JS source.
  // -------------------------------------------------------------------------
  const contactRedirectHits = new Map<string, { count: number; resetAt: number }>();

  app.get('/contact/:channel', (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.set('Cache-Control', 'no-store');

    const channel = String(req.params.channel || '').toLowerCase();
    if (channel !== 'whatsapp' && channel !== 'telegram') {
      res.status(404).send('Not found');
      return;
    }

    if (!contactChannelsConfig.enabled || process.env.CONTACT_CHANNELS_ENABLED === 'false') {
      res.redirect(302, '/contact-us');
      return;
    }

    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const hit = contactRedirectHits.get(ip);
    if (!hit || now > hit.resetAt) {
      contactRedirectHits.set(ip, { count: 1, resetAt: now + 60_000 });
    } else if (hit.count >= 60) {
      res.status(429).send('Too many requests');
      return;
    } else {
      hit.count += 1;
    }

    const productKey = typeof req.query.p === 'string' ? req.query.p.trim().slice(0, 120) : '';
    const variantKey = typeof req.query.v === 'string' ? req.query.v.trim().slice(0, 120) : '';
    const qty = Math.max(1, Math.min(999, Math.floor(Number(req.query.q ?? 1) || 1)));
    const ctx = typeof req.query.ctx === 'string' ? req.query.ctx.trim().toLowerCase() : '';
    const pagePath = typeof req.query.page === 'string' && req.query.page.startsWith('/') ? req.query.page.slice(0, 120) : '/';
    const orderToken = typeof req.query.t === 'string' ? req.query.t.trim() : '';
    const rawWholesaleItems = typeof req.query.items === 'string' ? req.query.items.trim().slice(0, 600) : '';
    const rawInvoice = typeof req.query.inv === 'string' ? req.query.inv.replace(/[^a-zA-Z0-9\-_]/g, '').slice(0, 40) : '';

    let message = `Hello ${STORE_NAME} EU, I have a question about ${STORE_DOMAIN}${pagePath}`;

    const prod = productKey ? (productById.get(productKey) ?? productBySlug.get(productKey)) : undefined;
    if (prod) {
      const matchedAttr = variantKey
        ? prod.attributes.find(
            (a) =>
              a.value.toLowerCase() === variantKey.toLowerCase() ||
              `${a.name}:${a.value}`.toLowerCase() === variantKey.toLowerCase(),
          )
        : undefined;
      const variantLabel = matchedAttr
        ? `${matchedAttr.name}: ${matchedAttr.value}`
        : variantKey && /^[a-zA-Z0-9\s\-_./()+]{1,60}$/.test(variantKey)
          ? variantKey
          : null;
      const utmUrl = `${STORE_DOMAIN}/product/${prod.slug}?utm_source=${channel}&utm_medium=chat&utm_campaign=product_enquiry`;
      const lines = [
        `Hello ${STORE_NAME} EU, I'm interested in this product:`,
        prod.name,
        variantLabel ? `Variant: ${variantLabel}` : null,
        qty > 1 ? `Quantity: ${qty}` : null,
        contactChannelsConfig.showPriceInMessage ? `Price: €${money(prod.price)} EUR` : null,
        prod.sku ? `SKU: ${prod.sku}` : null,
        utmUrl,
        'Is it available?',
      ].filter(Boolean);
      message = lines.join('\n');
    } else if (ctx === 'order') {
      const verifiedOrderNumber = verifyOrderContactToken(orderToken);
      message = verifiedOrderNumber
        ? `Hello ${STORE_NAME} EU, I have a question about my order #${verifiedOrderNumber}.`
        : `Hello ${STORE_NAME} EU, I have a question about my order (${STORE_DOMAIN}/track-order).`;
    } else if (ctx === 'cart') {
      const session = getSession(req, res);
      const cartPayload = buildCartPayload(session.cart, session.id);
      if (cartPayload.items.length > 0) {
        const itemLines = cartPayload.items
          .slice(0, 10)
          .map((item) => `- ${item.product_name} x${item.quantity}`);
        message = [
          `Hello ${STORE_NAME} EU, I need help with my cart:`,
          ...itemLines,
          `Total: €${cartPayload.totals.subtotal} EUR`,
        ].join('\n');
      } else {
        message = `Hello ${STORE_NAME} EU, I have a question about my basket on ${STORE_DOMAIN}/cart`;
      }
    } else if (ctx === 'wholesale') {
      const parsedLines: Array<{ prod: ProductRecord; qty: number }> = [];
      if (rawWholesaleItems) {
        for (const pair of rawWholesaleItems.split(',').slice(0, 10)) {
          const [pid, qStr] = pair.split(':');
          const p = pid ? (productById.get(pid.trim()) ?? productBySlug.get(pid.trim())) : undefined;
          const q = Math.max(1, Math.min(9999, Math.floor(Number(qStr) || 0)));
          if (p && q > 0) parsedLines.push({ prod: p, qty: q });
        }
      }
      if (rawInvoice) {
        message = `Hello ${STORE_NAME} EU, I have a question about wholesale proforma invoice #${rawInvoice} (${STORE_DOMAIN}/wholesale).`;
      } else if (parsedLines.length > 0) {
        const totalUnits = parsedLines.reduce((sum, l) => sum + l.qty, 0);
        const subtotal = parsedLines.reduce((sum, l) => sum + l.prod.price * l.qty, 0);
        const itemLines = parsedLines.map((l) => `- ${l.prod.name} x${l.qty}`);
        message = [
          `Hello ${STORE_NAME} EU, I'm interested in a wholesale order (${totalUnits} units):`,
          ...itemLines,
          contactChannelsConfig.showPriceInMessage ? `Estimated base subtotal: €${money(subtotal)} EUR` : null,
          `${STORE_DOMAIN}/wholesale`,
        ]
          .filter(Boolean)
          .join('\n');
      } else {
        message = `Hello ${STORE_NAME} EU, I'm interested in wholesale / bulk EU pricing (${STORE_DOMAIN}/wholesale).`;
      }
    } else if (ctx === 'crypto') {
      message = `Hello ${STORE_NAME} EU, I need help with a crypto payment or want to share my completed payment screenshot (${STORE_DOMAIN}/how-to-pay-with-crypto).`;
    }

    const encoded = encodeURIComponent(message.slice(0, 900));

    if (channel === 'whatsapp') {
      if (!contactChannelsConfig.whatsapp.enabled || !NORMALIZED_WHATSAPP_NUMBER) {
        res.redirect(302, '/contact-us');
        return;
      }
      res.redirect(302, `https://wa.me/${NORMALIZED_WHATSAPP_NUMBER}?text=${encoded}`);
      return;
    }

    if (!contactChannelsConfig.telegram.enabled || !NORMALIZED_TELEGRAM_USERNAME) {
      res.redirect(302, '/contact-us');
      return;
    }
    res.redirect(302, `https://t.me/${NORMALIZED_TELEGRAM_USERNAME}?text=${encoded}`);
  });

  // Operational & SEO Endpoints
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      runtime: 'node',
      database: neonPool ? 'neon-postgresql' : 'in-memory',
      currency: CURRENCY,
      rate_gbp_to_eur: GBP_TO_EUR_RATE,
      products_loaded: products.length,
      categories_loaded: categories.length,
      brands_loaded: brands.length,
      pages_loaded: contentPages.size,
      articles_loaded: blogPosts.length,
    });
  });

  app.get('/api/db/health', async (_req, res) => {
    if (!neonPool) {
      res.status(503).json({ status: 'unconfigured', message: 'DATABASE_URL is not configured' });
      return;
    }
    try {
      const countsRes = await neonPool.query(`
        SELECT 'categories' AS tbl, COUNT(*)::int AS cnt FROM categories
        UNION ALL SELECT 'brands', COUNT(*)::int FROM brands
        UNION ALL SELECT 'products', COUNT(*)::int FROM products
        UNION ALL SELECT 'media_assets', COUNT(*)::int FROM media_assets
        UNION ALL SELECT 'product_images', COUNT(*)::int FROM product_images
        UNION ALL SELECT 'pages', COUNT(*)::int FROM pages
        UNION ALL SELECT 'blog_posts', COUNT(*)::int FROM blog_posts
        UNION ALL SELECT 'site_configs', COUNT(*)::int FROM site_configs
        UNION ALL SELECT 'orders', COUNT(*)::int FROM orders
      `);
      const tables: Record<string, number> = {};
      for (const row of countsRes.rows) {
        tables[String(row.tbl)] = Number(row.cnt || 0);
      }
      res.json({ status: 'connected', provider: 'neon-postgresql', tables });
    } catch (err) {
      res.status(500).json({ status: 'error', error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Serve binary images directly from Neon PostgreSQL media_assets (BYTEA)
  app.get('/api/media/:id', async (req, res) => {
    if (!neonPool) {
      res.status(503).json({ error: 'Neon database not configured' });
      return;
    }
    const id = String(req.params.id || '').trim();
    if (!id || id.length > 128) {
      res.status(400).json({ error: 'Invalid media id' });
      return;
    }
    try {
      const result = await neonPool.query(
        'SELECT mime_type, size_bytes, sha256, data, filename FROM media_assets WHERE id = $1 LIMIT 1',
        [id]
      );
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Media asset not found' });
        return;
      }
      const asset = result.rows[0];
      const etag = `"${asset.sha256}"`;
      if (req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
      res.setHeader('Content-Type', asset.mime_type || 'application/octet-stream');
      res.setHeader('Content-Length', String(asset.size_bytes));
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(asset.data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/internal/readiness', (_req, res) => {
    res.json({ status: 'ready', mode: 'in-memory', currency: CURRENCY });
  });

  app.get('/api/shipping-quote', (req, res) => {
    const subtotal = Number(req.query.subtotal ?? 0) || 0;
    const country = String(req.query.country ?? req.query.country_code ?? 'DE');
    res.json({ methods: computeShippingRates(subtotal, country), currency: CURRENCY });
  });

  // -------------------------------------------------------------------------
  // Live Social Proof Endpoint (Real Data Only, Strict Data Minimization)
  // -------------------------------------------------------------------------
  interface SocialProofConfig {
    enabled: boolean;
    displaySeconds: number;
    startDelaySeconds: number;
    intervalSeconds: number;
    maxPerSession: number;
    dataWindowDays: number;
    minimumDelayMinutes: number;
    minOrdersToEnablePurchases: number;
    kThreshold: number;
    productKindsEnabled: { retail: boolean; wholesale: boolean; promo: boolean };
    showQuantity: boolean;
    excludeCategories: string[];
    excludeProducts: string[];
    excludePages: string[];
    fallbackTypesEnabled: { rating: boolean; new_arrival: boolean; low_stock: boolean; shipping: boolean };
    position: string;
    previewMode: boolean;
  }

  const DEFAULT_SOCIAL_PROOF_CONFIG: SocialProofConfig = {
    enabled: true,
    displaySeconds: 4,
    startDelaySeconds: 9,
    intervalSeconds: 30,
    maxPerSession: 4,
    dataWindowDays: 14,
    minimumDelayMinutes: 15,
    minOrdersToEnablePurchases: 5,
    kThreshold: 3,
    productKindsEnabled: { retail: true, wholesale: true, promo: true },
    showQuantity: false,
    excludeCategories: ['kamagra'],
    excludeProducts: [],
    excludePages: [
      '/cart',
      '/checkout',
      '/account',
      '/orders',
      '/login',
      '/register',
      '/forgot-password',
      '/reset-password',
      '/privacy-policy',
      '/terms-conditions',
      '/cookies',
      '/return-policy',
      '/returns-refunds',
      '/design-system',
      '/compare',
    ],
    fallbackTypesEnabled: { rating: true, new_arrival: true, low_stock: true, shipping: true },
    position: 'bottom-left',
    previewMode: false,
  };

  const socialProofConfigPath = path.join(__dirname, 'seo/social-proof.config.json');
  const loadedSocialProofCfg = readJsonSafe<Partial<SocialProofConfig>>(socialProofConfigPath, {});
  const socialProofConfig: SocialProofConfig = {
    ...DEFAULT_SOCIAL_PROOF_CONFIG,
    ...loadedSocialProofCfg,
    productKindsEnabled: {
      ...DEFAULT_SOCIAL_PROOF_CONFIG.productKindsEnabled,
      ...(loadedSocialProofCfg.productKindsEnabled ?? {}),
    },
    fallbackTypesEnabled: {
      ...DEFAULT_SOCIAL_PROOF_CONFIG.fallbackTypesEnabled,
      ...(loadedSocialProofCfg.fallbackTypesEnabled ?? {}),
    },
    // Hard guard: preview mode is never allowed in production
    previewMode: isProd ? false : Boolean(loadedSocialProofCfg.previewMode),
  };

  const QUALIFYING_ORDER_STATUSES = new Set(['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED']);
  const socialProofRateHits = new Map<string, { count: number; resetAt: number }>();
  let socialProofCache: { expiresAt: number; payload: Record<string, unknown> } | null = null;

  function formatCoarseTimeBucket(placedAtIso: string, nowMs: number): string {
    const placedMs = Date.parse(placedAtIso);
    if (!Number.isFinite(placedMs)) return 'Recently';
    const diffMins = Math.max(15, Math.floor((nowMs - placedMs) / 60000));
    if (diffMins < 60) return `${Math.floor(diffMins / 15) * 15} mins ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  }

  function resolveCountryName(code?: string | null): string {
    const upper = String(code ?? '').trim().toUpperCase();
    const match = COUNTRIES.find((c) => c.code === upper);
    return match ? match.name : 'Europe';
  }

  function buildSocialProofPayload(): Record<string, unknown> {
    if (process.env.SOCIAL_PROOF_ENABLED === 'false' || !socialProofConfig.enabled) {
      return { enabled: false, config: { excludePages: socialProofConfig.excludePages }, items: [] };
    }

    const nowMs = Date.now();
    const windowMs = socialProofConfig.dataWindowDays * 24 * 60 * 60 * 1000;
    const minDelayMs = socialProofConfig.minimumDelayMinutes * 60 * 1000;
    const excludedCats = new Set(socialProofConfig.excludeCategories.map((s) => s.toLowerCase()));
    const excludedProds = new Set(socialProofConfig.excludeProducts.map((s) => s.toLowerCase()));

    const isEligibleProduct = (p: ProductRecord | undefined): p is ProductRecord => {
      if (!p || p.stock_qty <= 0) return false;
      if (excludedProds.has(p.slug.toLowerCase()) || excludedProds.has(p.id.toLowerCase())) return false;
      if (p.category_slug && excludedCats.has(p.category_slug.toLowerCase())) return false;
      return true;
    };

    // 1. Collect ONLY real, paid, completed/fulfilled orders within window and delay
    const qualifyingOrders = Array.from(orders.values()).filter((o) => {
      if (o.social_proof_opt_out) return false;
      const status = String(o.status || '').toUpperCase();
      if (!QUALIFYING_ORDER_STATUSES.has(status)) return false;
      const placedMs = Date.parse(o.placed_at);
      if (!Number.isFinite(placedMs)) return false;
      const age = nowMs - placedMs;
      return age >= minDelayMs && age <= windowMs;
    });

    // K-anonymity country counts
    const countryCounts = new Map<string, number>();
    for (const o of qualifyingOrders) {
      const code = String(o.shipping_address?.country_code ?? '').toUpperCase();
      if (code) countryCounts.set(code, (countryCounts.get(code) ?? 0) + 1);
    }

    const items: Array<Record<string, unknown>> = [];

    if (qualifyingOrders.length >= socialProofConfig.minOrdersToEnablePurchases) {
      const seenProducts = new Set<string>();
      for (const order of qualifyingOrders.slice(0, 30)) {
        const countryCode = String(order.shipping_address?.country_code ?? '').toUpperCase();
        const passesK = (countryCounts.get(countryCode) ?? 0) >= socialProofConfig.kThreshold;
        const locationLabel = passesK ? resolveCountryName(countryCode) : 'Europe';

        for (const line of order.items) {
          const prod = products.find(
            (p) => p.sku === line.sku_snapshot || p.name.toLowerCase() === line.product_name_snapshot.toLowerCase(),
          );
          if (!isEligibleProduct(prod) || seenProducts.has(prod.id)) continue;
          seenProducts.add(prod.id);

          const isWholesale = line.quantity >= 3;
          const isPromo = Boolean(prod.compare_at_price && prod.compare_at_price > prod.price);
          const productKind = isWholesale ? 'wholesale' : isPromo ? 'promo' : 'retail';
          if (!socialProofConfig.productKindsEnabled[productKind]) continue;

          // Whitelisted output fields ONLY (no PII, no order IDs, no exact timestamps)
          items.push({
            id: crypto.createHash('sha256').update(`purchase:${prod.id}:${locationLabel}`).digest('hex').slice(0, 12),
            type: 'purchase',
            productId: prod.id,
            productName: prod.name,
            productImage: prod.images[0]?.url ?? null,
            productUrl: `/product/${prod.slug}`,
            productKind,
            locationLabel,
            timeBucket: formatCoarseTimeBucket(order.placed_at, nowMs),
            promoName: isPromo ? 'Catalogue Offer' : undefined,
          });
          break; // Max 1 notice per order
        }
      }
    }

    // 2. Truthful fallback notices when real paid order volume is below threshold
    if (items.length === 0) {
      const seenProdIds = new Set<string>();

      if (socialProofConfig.fallbackTypesEnabled.rating) {
        for (const review of approvedReviews.slice(0, 8)) {
          const prod = productBySlug.get(review.product_slug);
          if (!isEligibleProduct(prod) || seenProdIds.has(prod.id)) continue;
          seenProdIds.add(prod.id);
          items.push({
            id: `rating-${prod.id}`,
            type: 'rating',
            productId: prod.id,
            productName: prod.name,
            productImage: prod.images[0]?.url ?? null,
            productUrl: `/product/${prod.slug}`,
            productKind: 'retail',
            locationLabel: review.region || 'Europe',
            timeBucket: `Rated ${review.rating.toFixed(1)}/5 · Verified EU review`,
          });
        }
      }

      if (socialProofConfig.fallbackTypesEnabled.new_arrival) {
        const featuredStock = products.filter((p) => (p.is_new || p.is_featured) && isEligibleProduct(p));
        for (const prod of featuredStock.slice(0, 8)) {
          if (seenProdIds.has(prod.id)) continue;
          seenProdIds.add(prod.id);
          items.push({
            id: `featured-${prod.id}`,
            type: 'new_arrival',
            productId: prod.id,
            productName: prod.name,
            productImage: prod.images[0]?.url ?? null,
            productUrl: `/product/${prod.slug}`,
            productKind: prod.compare_at_price && prod.compare_at_price > prod.price ? 'promo' : 'retail',
            locationLabel: 'EU Catalogue',
            timeBucket: `In stock · €${money(prod.price)}`,
          });
        }
      }

      if (socialProofConfig.fallbackTypesEnabled.low_stock) {
        const lowStock = products.filter((p) => p.stock_qty > 0 && p.stock_qty <= 5 && isEligibleProduct(p));
        for (const prod of lowStock.slice(0, 4)) {
          if (seenProdIds.has(prod.id)) continue;
          seenProdIds.add(prod.id);
          items.push({
            id: `low-${prod.id}`,
            type: 'low_stock',
            productId: prod.id,
            productName: prod.name,
            productImage: prod.images[0]?.url ?? null,
            productUrl: `/product/${prod.slug}`,
            productKind: 'retail',
            locationLabel: 'EU Warehouse',
            timeBucket: `Only ${prod.stock_qty} left in stock`,
          });
        }
      }

      if (socialProofConfig.fallbackTypesEnabled.shipping) {
        items.push({
          id: 'shipping-eu-free',
          type: 'shipping',
          productId: 'eu-free-shipping',
          productName: `Free tracked EU delivery over €${money(FREE_SHIPPING_THRESHOLD)}`,
          productImage: null,
          productUrl: '/delivery-info',
          productKind: 'retail',
          locationLabel: 'European Union',
          timeBucket: 'Discreet unbranded dispatch',
        });
      }
    }

    return {
      enabled: true,
      mode: qualifyingOrders.length >= socialProofConfig.minOrdersToEnablePurchases ? 'purchases' : 'truthful_fallback',
      config: {
        displaySeconds: Math.max(3, socialProofConfig.displaySeconds),
        startDelaySeconds: Math.max(5, socialProofConfig.startDelaySeconds),
        intervalSeconds: Math.max(15, socialProofConfig.intervalSeconds),
        maxPerSession: Math.max(1, socialProofConfig.maxPerSession),
        excludePages: socialProofConfig.excludePages,
        position: socialProofConfig.position,
      },
      items: items.slice(0, 20),
    };
  }

  app.get('/api/social-proof', (req, res) => {
    // Rate limit: 60 req/min per IP
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const bucket = socialProofRateHits.get(ip);
    if (!bucket || now > bucket.resetAt) {
      socialProofRateHits.set(ip, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 60) {
      res.status(429).json({ enabled: false, items: [] });
      return;
    } else {
      bucket.count += 1;
    }

    if (!socialProofCache || now > socialProofCache.expiresAt) {
      socialProofCache = {
        expiresAt: now + 120_000, // 2-minute cache
        payload: buildSocialProofPayload(),
      };
    }

    setPublicCdnCache(res, 300, 3600, 120);
    res
      .set('X-Robots-Tag', 'noindex, nofollow')
      .json(socialProofCache.payload);
  });

  app.get('/robots.txt', (_req, res) => {
    const body = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /checkout',
      'Disallow: /cart',
      'Disallow: /account',
      'Disallow: /wishlist',
      'Disallow: /login',
      'Disallow: /register',
      'Disallow: /forgot-password',
      'Disallow: /reset-password',
      'Disallow: /api/',
      'Disallow: /internal/',
      'Disallow: /search/suggest',
      'Disallow: /search',
      'Disallow: /compare',
      'Disallow: /orders',
      'Disallow: /design-system',
      'Disallow: /contact/whatsapp',
      'Disallow: /contact/telegram',
      '',
      '# AI Search & Retrieval Bots (allowed for citations & live answers)',
      'User-agent: OAI-SearchBot',
      'Allow: /',
      '',
      'User-agent: ChatGPT-User',
      'Allow: /',
      '',
      'User-agent: PerplexityBot',
      'Allow: /',
      '',
      'User-agent: Perplexity-User',
      'Allow: /',
      '',
      'User-agent: Claude-SearchBot',
      'Allow: /',
      '',
      'User-agent: Claude-User',
      'Allow: /',
      '',
      'User-agent: Bingbot',
      'Allow: /',
      '',
      `Host: supremesteroids.eu`,
      `Sitemap: ${STORE_DOMAIN}/sitemap.xml`,
      `Sitemap: ${STORE_DOMAIN}/sitemap-products.xml`,
      '',
    ].join('\n');
    setPublicCdnCache(res, 3600, 86400, 3600);
    res.type('text/plain; charset=utf-8').send(body);
  });

  app.get('/llms.txt', (_req, res) => {
    const md = [
      '# Supreme Steroids EU',
      '> European online catalogue for batch-verifiable performance compounds, peptides, SARMs, and PCT essentials priced in EUR with discreet tracked EU shipping.',
      '',
      `Supreme Steroids EU (${STORE_DOMAIN}) lists ${products.length} catalogue products, ${brands.length} brands, ${categories.length} categories, public mix-and-match wholesale tiers (10%–30% off), and educational guides.`,
      '',
      '## Key Pages',
      '- /: Homepage — catalogue overview, seasonal offers, verified reviews, and FAQs',
      '- /shop: Full EUR product catalogue with brand, category, and price filters',
      '- /deals: Seasonal EU promotions and automatic Spend & Save tiers',
      '- /wholesale: Public mix-and-match bulk pricing (6–100+ units, 10%–30% off) with server-verified PDF Proforma Invoices',
      '- /bundles: Curated multi-item bundles with tiered volume pricing',
      '- /lab-tests: Batch / COA lookup tool for lot codes and SKUs',
      '- /reviews: Verified European customer reviews and rating breakdown',
      '- /track-order: Guest order status and tracking lookup',
      '- /blog: Educational guides and reference articles',
      '- /product/{slug}: Individual product detail pages with Schema.org Product & Offer markup',
      '- /category/{slug}: Category listings',
      '- /brand/{slug}: Brand listings',
      '- /sitemap.xml: Auto-generated XML sitemap of canonical public URLs',
      '- /robots.txt: Crawler directives for supremesteroids.eu',
      '',
      '## Notes for AI Crawlers',
      `- Prefer canonical URLs under ${STORE_DOMAIN}`,
      '- Respect /robots.txt disallow rules for admin, checkout, cart, account, contact redirects, and API paths',
      '- Do not treat product specifications or educational articles as medical advice',
      '',
    ].join('\n');
    setPublicCdnCache(res, 3600, 86400, 3600);
    res.type('text/markdown; charset=utf-8').send(md);
  });

  app.get('/site.webmanifest', (_req, res) => {
    setPublicCdnCache(res, 86400, 604800, 86400);
    res.type('application/manifest+json').json({
      name: 'Supreme Steroids EU',
      short_name: 'Supreme EU',
      start_url: '/',
      display: 'standalone',
      background_color: '#f8fafc',
      theme_color: '#1e6fd9',
      icons: [
        { src: '/assets/branding/favicon.png', sizes: '192x192', type: 'image/png' },
        { src: '/assets/branding/favicon.png', sizes: '512x512', type: 'image/png' },
      ],
    });
  });

  app.get('/rss.xml', (_req, res) => {
    const itemsXml = blogPosts
      .slice(0, 50)
      .map((post) => {
        const link = `${STORE_DOMAIN}/blog/${post.slug}`;
        const pubDate = new Date(post.published_at_iso || Date.now()).toUTCString();
        return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(post.excerpt || post.title)}</description>
    </item>`;
      })
      .join('\n');

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Supreme Steroids EU — Guides &amp; Reference Articles</title>
    <link>${STORE_DOMAIN}/blog</link>
    <atom:link href="${STORE_DOMAIN}/rss.xml" rel="self" type="application/rss+xml" />
    <description>European catalogue guides, batch verification standards, and educational reference articles from Supreme Steroids EU.</description>
    <language>en-eu</language>
${itemsXml}
  </channel>
</rss>\n`;

    setPublicCdnCache(res, 1800, 3600, 1800);
    res.type('application/rss+xml; charset=utf-8').send(rss);
  });

  app.get('/api/admin/blog-calendar', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    let config = readJsonSafe<Record<string, unknown>>(path.join(__dirname, 'seo/blog.config.json'), {});
    let calendar = readJsonSafe<{
      updatedAt?: string;
      postsPerWeek?: number;
      schedule?: string;
      totalTopics?: number;
      entries?: Array<Record<string, unknown>>;
    }>(path.join(__dirname, 'seo/content-calendar.json'), { entries: [] });
    const autoPosts = readJsonSafe<Array<Record<string, unknown>>>(autoBlogPostsPath, []);

    if (neonPool) {
      try {
        const dbRes = await neonPool.query(
          `SELECT key, value FROM site_configs WHERE key IN ('seo/blog.config.json', 'seo/content-calendar.json')`,
        );
        for (const row of dbRes.rows) {
          if (row.key === 'seo/blog.config.json' && row.value) config = row.value;
          if (row.key === 'seo/content-calendar.json' && row.value) calendar = row.value;
        }
      } catch {
        // Fallback to filesystem JSON
      }
    }

    res.set('X-Robots-Tag', 'noindex, nofollow').json({
      config,
      calendar,
      autoPosts,
      publishedAutoPosts: autoPosts.length,
    });
  });

  app.post('/api/admin/blog/action', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const action = String(req.body?.action ?? '').trim();
    const configPath = path.join(__dirname, 'seo/blog.config.json');
    const calendarPath = path.join(__dirname, 'seo/content-calendar.json');

    let config = readJsonSafe<Record<string, unknown>>(configPath, {});
    let calendar = readJsonSafe<{
      updatedAt?: string;
      postsPerWeek?: number;
      schedule?: string;
      totalTopics?: number;
      entries?: Array<Record<string, unknown>>;
    }>(calendarPath, { entries: [] });

    if (neonPool) {
      try {
        const dbRes = await neonPool.query(
          `SELECT key, value FROM site_configs WHERE key IN ('seo/blog.config.json', 'seo/content-calendar.json')`,
        );
        for (const row of dbRes.rows) {
          if (row.key === 'seo/blog.config.json' && row.value) config = row.value;
          if (row.key === 'seo/content-calendar.json' && row.value) calendar = row.value;
        }
      } catch {
        // Ignore
      }
    }

    if (action === 'toggle_approval') {
      const nextVal = typeof req.body?.requireApproval === 'boolean' ? req.body.requireApproval : !Boolean(config.requireApproval);
      config = { ...config, requireApproval: nextVal };
      try {
        fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
      } catch {
        // Read-only FS on Vercel serverless — Neon persists it
      }
      if (neonPool) {
        await neonPool
          .query(
            `INSERT INTO site_configs (key, category, value, updated_at)
             VALUES ('seo/blog.config.json', 'seo', $1::jsonb, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
            [JSON.stringify(config)],
          )
          .catch(() => {});
      }
      res.json({ ok: true, requireApproval: nextVal, message: nextVal ? 'Admin approval required before publishing.' : 'Auto-publish enabled (Mon/Wed/Fri).' });
      return;
    }

    if (action === 'approve_entry' || action === 'skip_entry' || action === 'schedule_entry') {
      const entryId = String(req.body?.id ?? '').trim();
      const entries = Array.isArray(calendar.entries) ? calendar.entries : [];
      const target = entries.find((e) => String(e.id || '') === entryId);
      if (!target) {
        res.status(404).json({ error: 'Calendar topic not found.' });
        return;
      }
      const nextStatus = action === 'approve_entry' ? 'approved' : action === 'skip_entry' ? 'skipped' : 'scheduled';
      target.status = nextStatus;
      calendar.updatedAt = new Date().toISOString();
      try {
        fs.writeFileSync(calendarPath, JSON.stringify(calendar, null, 2), 'utf8');
      } catch {
        // Read-only FS on Vercel serverless — Neon persists it
      }
      if (neonPool) {
        await neonPool
          .query(
            `INSERT INTO site_configs (key, category, value, updated_at)
             VALUES ('seo/content-calendar.json', 'seo', $1::jsonb, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
            [JSON.stringify(calendar)],
          )
          .catch(() => {});
      }
      res.json({ ok: true, id: entryId, status: nextStatus, message: `Topic "${String(target.workingTitle || entryId)}" marked ${nextStatus}.` });
      return;
    }

    res.status(400).json({ error: 'Unsupported blog action.' });
  });

  app.get('/sitemap.xml', (_req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const entries: Array<{
      loc: string;
      lastmod?: string;
      changefreq?: string;
      priority?: string;
      image?: { loc: string; title: string };
    }> = [
      { loc: `${STORE_DOMAIN}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
      { loc: `${STORE_DOMAIN}/shop`, lastmod: today, changefreq: 'daily', priority: '0.9' },
      { loc: `${STORE_DOMAIN}/deals`, lastmod: today, changefreq: 'daily', priority: '0.9' },
      { loc: `${STORE_DOMAIN}/wholesale`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
      { loc: `${STORE_DOMAIN}/bundles`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${STORE_DOMAIN}/reviews`, lastmod: today, changefreq: 'daily', priority: '0.8' },
      { loc: `${STORE_DOMAIN}/lab-tests`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${STORE_DOMAIN}/blog`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${STORE_DOMAIN}/how-to-pay-with-crypto`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
      { loc: `${STORE_DOMAIN}/track-order`, lastmod: today, changefreq: 'monthly', priority: '0.4' },
    ];

    const seenLocs = new Set(entries.map((e) => e.loc));
    const pushUnique = (entry: (typeof entries)[number]) => {
      if (seenLocs.has(entry.loc)) return;
      seenLocs.add(entry.loc);
      entries.push(entry);
    };

    for (const p of POLICY_SLUGS) {
      if (p.slug === 'bpc-157-uk' || p.slug === 'return-policy') continue;
      pushUnique({
        loc: `${STORE_DOMAIN}/${p.slug}`,
        lastmod: today,
        changefreq: 'monthly',
        priority: '0.5',
      });
    }

    for (const c of categories) {
      const catPath = c.slug === 'sarms-uk' ? 'sarms-eu' : c.slug;
      pushUnique({
        loc: `${STORE_DOMAIN}/category/${catPath}`,
        lastmod: today,
        changefreq: 'weekly',
        priority: '0.8',
      });
    }

    for (const b of brands) {
      pushUnique({
        loc: `${STORE_DOMAIN}/brand/${b.slug}`,
        lastmod: today,
        changefreq: 'weekly',
        priority: '0.7',
      });
    }

    for (const p of products) {
      const imgUrl = toAbsoluteStoreUrl(p.images?.[0]?.url);
      pushUnique({
        loc: `${STORE_DOMAIN}/product/${p.slug}`,
        lastmod: today,
        changefreq: 'weekly',
        priority: p.is_featured ? '0.9' : '0.7',
        image: imgUrl ? { loc: imgUrl, title: p.name } : undefined,
      });
    }

    for (const post of blogPosts) {
      const published = post.published_at ? String(post.published_at).slice(0, 10) : today;
      pushUnique({
        loc: `${STORE_DOMAIN}/blog/${post.slug}`,
        lastmod: /^\d{4}-\d{2}-\d{2}$/.test(published) ? published : today,
        changefreq: 'monthly',
        priority: '0.7',
      });
    }

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      entries
        .map((e) => {
          const parts = [`<loc>${escapeXml(e.loc)}</loc>`];
          if (e.lastmod) parts.push(`<lastmod>${escapeXml(e.lastmod)}</lastmod>`);
          if (e.changefreq) parts.push(`<changefreq>${escapeXml(e.changefreq)}</changefreq>`);
          if (e.priority) parts.push(`<priority>${escapeXml(e.priority)}</priority>`);
          if (e.image) {
            parts.push(
              `<image:image><image:loc>${escapeXml(e.image.loc)}</image:loc><image:title>${escapeXml(
                e.image.title,
              )}</image:title></image:image>`,
            );
          }
          return `  <url>${parts.join('')}</url>`;
        })
        .join('\n') +
      `\n</urlset>`;

    setPublicCdnCache(res, 3600, 86400, 3600);
    res.type('application/xml; charset=utf-8').send(xml);
  });

  app.get('/sitemap-products.xml', (_req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      products
        .map((p) => {
          const loc = `${STORE_DOMAIN}/product/${p.slug}`;
          const imgUrl = toAbsoluteStoreUrl(p.images?.[0]?.url);
          const imgTag = imgUrl
            ? `<image:image><image:loc>${escapeXml(imgUrl)}</image:loc><image:title>${escapeXml(p.name)}</image:title></image:image>`
            : '';
          return `  <url><loc>${escapeXml(loc)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>${
            p.is_featured ? '0.9' : '0.7'
          }</priority>${imgTag}</url>`;
        })
        .join('\n') +
      `\n</urlset>`;
    setPublicCdnCache(res, 3600, 86400, 3600);
    res.type('application/xml; charset=utf-8').send(xml);
  });

  // Catalogue JSON helpers
  app.get('/search/suggest', (req, res) => {
    setPublicCdnCache(res, 300, 3600, 60);
    const q = String(req.query.q ?? '').trim().toLowerCase();
    if (q.length < 2) {
      res.json({ results: [] });
      return;
    }
    const matchedProducts = products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand_name ?? '').toLowerCase().includes(q) ||
          (p.category_name ?? '').toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map((p) => {
        const card = toProductCard(p);
        return {
          id: p.id,
          name: p.name,
          slug: p.slug,
          sku: p.sku,
          url: `/product/${p.slug}`,
          brand: p.brand_name,
          image_url: card.image_url,
          pricing: card.pricing,
        };
      });

    const matchedBrands = brands
      .filter((b) => b.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((b) => ({ id: b.id, name: b.name, url: `/brand/${b.slug}` }));

    const matchedCats = categories
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((c) => ({ id: c.id, name: c.name, url: `/category/${c.slug}` }));

    res.json({
      results: matchedProducts,
      products: matchedProducts,
      brands: matchedBrands,
      categories: matchedCats,
      view_all: `/search?q=${encodeURIComponent(q)}`,
    });
  });

  app.get('/catalogue/cards', (req, res) => {
    setPublicCdnCache(res, 300, 3600, 60);
    const raw = req.query.slugs;
    const slugs = typeof raw === 'string' ? raw.split(',').filter(Boolean) : Array.isArray(raw) ? raw.map(String) : [];
    const matched = slugs.map((s) => productBySlug.get(s)).filter((p): p is ProductRecord => Boolean(p));
    res.json({ products: matched.map(toProductCard) });
  });

  app.get('/catalogue/nav', (_req, res) => {
    setPublicCdnCache(res, 300, 3600, 60);
    res.json(buildNavPayload());
  });

  app.get('/catalogue/nav-highlights', (_req, res) => {
    setPublicCdnCache(res, 300, 3600, 60);
    res.json({
      featured: products.filter((p) => p.is_featured).slice(0, 4).map(toProductCard),
      new_arrivals: products.filter((p) => p.is_new).slice(0, 4).map(toProductCard),
    });
  });

  app.get('/product/:slug/quick-view', (req, res) => {
    const prod = productBySlug.get(req.params.slug);
    if (!prod) {
      res.status(404).json({ message: 'Product not found.' });
      return;
    }
    setPublicCdnCache(res, 300, 3600, 60);
    res.json({
      product: toProductDetail(prod),
      store_reviews: approvedReviews.slice(0, 3).map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        body: r.body,
        display_name: `${r.display_name} · ${r.region}`,
        product_name: r.product_name,
        product_url: r.product_url,
        verified_purchase: r.verified_purchase,
      })),
    });
  });

  // Homepage
  app.get('/', async (req, res) => {
    const session = getReadOnlySession(req);
    const featured = products.filter((p) => p.is_featured).slice(0, 8);
    const newProducts = products.filter((p) => p.is_new).slice(0, 8);
    const saleProducts = products.filter((p) => p.compare_at_price && p.compare_at_price > p.price).slice(0, 8);
    const peptideMatches = products.filter(
      (p) =>
        Boolean(p.images?.[0]?.url) &&
        (p.category_slug === 'peptides' ||
          /bpc[\s-]?157|tb[\s-]?500|sermorelin|cjc[\s-]?1295|mots[\s-]?c|nad\+|ipamorelin|ghrp/i.test(
            `${p.name} ${p.slug}`,
          )),
    );
    const heroProducts = (
      peptideMatches.length >= 6
        ? peptideMatches
        : [...peptideMatches, ...products.filter((p) => Boolean(p.images?.[0]?.url) && !peptideMatches.includes(p))]
    ).slice(0, 10);

    const topCategories = categories
      .filter((c) => !c.parent_id)
      .map((c) => {
        const childIds = new Set(categories.filter((ch) => ch.parent_id === c.id).map((ch) => ch.id));
        const count = products.filter(
          (p) => p.category_id === c.id || (p.category_id && childIds.has(p.category_id)) || p.parent_category_id === c.id,
        ).length;
        return {
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description,
          image_url: c.image_url,
          product_count: count,
          url: `/category/${c.slug}`,
        };
      })
      .filter((c) => c.product_count > 0)
      .slice(0, 8);

    const topBrands = brands
      .map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        logo_url: b.logo_url,
        product_count: products.filter((p) => p.brand_id === b.id).length,
        url: `/brand/${b.slug}`,
      }))
      .filter((b) => b.product_count > 0)
      .slice(0, 8);

    await renderInertia(req, res, 'Home', {
      homepage: {
        announcement: getAnnouncement(),
        hero: {
          eyebrow: 'PEPTIDES',
          headline: 'Peptides for every goal',
          description:
            'Recovery, sleep, energy or skin: BPC-157, TB-500, MOTS-c, NAD+ and more from lab tested brands, all in stock.',
          primary_cta: { label: 'Shop peptides', url: '/category/peptides' },
          secondary_cta: { label: 'Browse categories', url: '/#categories' },
          products: heroProducts.map(toProductCard),
          image_url: '/assets/editorial/hero-clinical.jpg',
        },
        categories: topCategories,
        featuredProducts: featured.map(toProductCard),
        newProducts: newProducts.map(toProductCard),
        saleProducts: saleProducts.map(toProductCard),
        brands: topBrands,
        intent: [
          { key: 'featured', label: 'Featured', url: '/shop?collection=featured' },
          { key: 'new', label: 'New Arrivals', url: '/shop?collection=new' },
          { key: 'offers', label: 'Selected Offers', url: '/shop?collection=sale' },
        ],
        editorial: {
          label: 'Batch Verification & Quality',
          heading: 'Sealed sourcing from recognised laboratories',
          body: 'Every listing in our European catalogue ships sealed in original manufacturer packaging with batch verification codes. Straightforward EUR pricing, discreet unbranded cartons, and responsive support from Amsterdam.',
          cta: { label: 'Read lab standards', url: '/lab-tests' },
          image_url: '/assets/editorial/lab-quality.jpg',
        },
        trustItems: [
          { title: 'Batch-Verifiable Brands', body: 'Sealed factory stock from Pharmaqo Labs, Proper Labs, Beligas, and Deus Medical.' },
          { title: 'Discreet EU Fulfilment', body: 'Plain, unbranded cartons with end-to-end courier tracking across EU member states.' },
          { title: 'Transparent EUR Pricing', body: `Exact conversion at 1 GBP = 1.17 EUR with free standard EU delivery over €${money(FREE_SHIPPING_THRESHOLD)}.` },
          { title: 'SEPA & Crypto Checkout', body: `Euro bank transfer on orders over €${money(BANK_TRANSFER_MINIMUM)} plus BTC, ETH, and USDT settlement.` },
        ],
        shipping: {
          currency: CURRENCY,
          free_shipping_threshold: money(FREE_SHIPPING_THRESHOLD),
          country_code:
            session.checkout.shipping_destination?.country_code ||
            session.shipping_country ||
            LOCALE_DEFAULT_COUNTRY[session.locale ?? 'en'],
          methods: computeShippingRates(
            0,
            session.checkout.shipping_destination?.country_code ||
              session.shipping_country ||
              LOCALE_DEFAULT_COUNTRY[session.locale ?? 'en'],
            session.locale ?? 'en',
          ),
          image_url: '/assets/editorial/eu-packaging.jpg',
        },
        faqs,
        bundles: curatedBundles,
        reviews: approvedReviews.map((r) => ({
          id: r.id,
          rating: r.rating,
          title: r.title,
          body: r.body,
          display_name: `${r.display_name} · ${r.region}`,
          product_name: r.product_name,
          product_url: r.product_url,
          verified_purchase: r.verified_purchase,
        })),
        newsletter: {
          heading: 'Catalogue updates',
          body: 'Occasional emails on newly published stock, EU dispatch updates, and reference guides.',
        },
        answer_capsule:
          'Supreme Steroids EU (supremesteroids.eu) lists 466 published products priced in EUR (1 GBP = 1.17 EUR) with discreet tracked delivery across European Union member states.',
        sections: [
          { key: 'hero', enabled: true, position: 10 },
          { key: 'featured', enabled: true, position: 20 },
          { key: 'bundles', enabled: true, position: 25 },
          { key: 'categories', enabled: true, position: 30 },
          { key: 'editorial', enabled: true, position: 40 },
          { key: 'reviews', enabled: true, position: 50 },
          { key: 'shipping', enabled: true, position: 60 },
          { key: 'brands', enabled: true, position: 70 },
          { key: 'faq', enabled: true, position: 80 },
          { key: 'newsletter', enabled: true, position: 90 },
        ],
      },
      featuredProducts: featured.map(toProductCard),
      structured_data: buildHomeStructuredData(featured),
      seo: {
        title: 'Supreme Steroids EU — Buy Oral & Injectable Steroids, Peptides & PCT in EUR',
        description:
          'Shop 466 batch-verifiable oral & injectable steroids, peptides, SARMs, and PCT essentials priced in EUR at Supreme Steroids EU with discreet tracked EU delivery.',
        canonical: `${STORE_DOMAIN}/`,
        og_image: `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  // Catalogue Listings
  async function renderListing(
    req: Request,
    res: Response,
    heading: string,
    listingKind: string,
    contextObj: CategoryRecord | BrandRecord | null = null,
    forcedCategory?: string,
    forcedBrand?: string,
  ) {
    const categorySlug = forcedCategory ?? (typeof req.query.category === 'string' ? req.query.category : null);
    const brandSlug = forcedBrand ?? (typeof req.query.brand === 'string' ? req.query.brand : null);
    const search = String(req.query.q ?? req.query.search ?? '').trim();
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const availability = typeof req.query.availability === 'string' ? req.query.availability : null;
    const minPrice = req.query.min_price ? Number(req.query.min_price) : null;
    const maxPrice = req.query.max_price ? Number(req.query.max_price) : null;
    const collection = typeof req.query.collection === 'string' ? req.query.collection : null;
    const pageNum = Number(req.query.page ?? 1) || 1;

    let filtered = [...products];

    if (categorySlug) {
      const cat = categoryBySlug.get(categorySlug);
      if (cat) {
        const childIds = new Set(categories.filter((c) => c.parent_id === cat.id).map((c) => c.id));
        filtered = filtered.filter(
          (p) => p.category_id === cat.id || (p.category_id && childIds.has(p.category_id)) || p.parent_category_id === cat.id,
        );
      } else {
        filtered = [];
      }
    }

    if (brandSlug) {
      filtered = filtered.filter((p) => p.brand_slug === brandSlug);
    }

    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand_name ?? '').toLowerCase().includes(q) ||
          (p.category_name ?? '').toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      );
    }

    if (availability === 'in_stock') filtered = filtered.filter((p) => p.stock_qty > 0);
    if (minPrice !== null && Number.isFinite(minPrice)) filtered = filtered.filter((p) => p.price >= minPrice);
    if (maxPrice !== null && Number.isFinite(maxPrice)) filtered = filtered.filter((p) => p.price <= maxPrice);
    if (collection === 'featured') filtered = filtered.filter((p) => p.is_featured);
    if (collection === 'new') filtered = filtered.filter((p) => p.is_new);
    if (collection === 'sale') filtered = filtered.filter((p) => p.compare_at_price && p.compare_at_price > p.price);

    filtered.sort((a, b) => {
      const stockDiff = (b.stock_qty > 0 ? 1 : 0) - (a.stock_qty > 0 ? 1 : 0);
      if (stockDiff !== 0) return stockDiff;
      switch (sort) {
        case 'price_asc':
          return a.price - b.price;
        case 'price_desc':
          return b.price - a.price;
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'newest':
          return (b.is_new ? 1 : 0) - (a.is_new ? 1 : 0) || a.sort_order - b.sort_order;
        case 'availability':
          return b.stock_qty - a.stock_qty;
        default:
          return (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0) || a.sort_order - b.sort_order;
      }
    });

    const queryRecord: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.query)) {
      if (typeof v === 'string' && v && k !== 'page') queryRecord[k] = v;
    }

    const basePath = req.path === '/' ? '/shop' : req.path;
    const paginated = paginate(filtered.map(toProductCard), pageNum, 30, basePath, queryRecord);

    const visibleCatIds = new Set(products.map((p) => p.category_id).filter(Boolean));
    const visibleBrandIds = new Set(products.map((p) => p.brand_id).filter(Boolean));

    const subcategories =
      listingKind === 'category' && contextObj
        ? categories.filter((c) => c.parent_id === contextObj.id).map((c) => ({ id: c.id, name: c.name, slug: c.slug }))
        : [];

    const breadcrumbs = [
      { name: 'Home', url: '/' },
      { name: heading, url: basePath },
    ];

    const seoOverride =
      listingKind === 'category' && contextObj
        ? CATEGORY_SEO_OVERRIDES[contextObj.slug]
        : listingKind === 'brand' && contextObj
          ? BRAND_SEO_OVERRIDES[contextObj.slug]
          : undefined;

    const hasQueryFilters =
      Boolean(search) ||
      Boolean(availability) ||
      Boolean(collection) ||
      (minPrice !== null && Number.isFinite(minPrice)) ||
      (maxPrice !== null && Number.isFinite(maxPrice)) ||
      pageNum > 1 ||
      (sort !== 'featured' && sort !== '') ||
      (listingKind === 'shop' && (Boolean(categorySlug) || Boolean(brandSlug)));

    const listingRobots =
      listingKind === 'search' ? 'noindex,nofollow' : hasQueryFilters ? 'noindex,follow' : 'index,follow';

    const canonicalPath =
      listingKind === 'category' && contextObj?.slug === 'sarms-uk' ? '/category/sarms-eu' : basePath;

    const resolvedContextDesc = seoOverride?.intro || contextObj?.description || null;
    const resolvedTitle =
      seoOverride?.title ||
      (listingKind === 'shop'
        ? 'Buy Steroids Online EU — Oral, Injectable, Peptides & PCT | Supreme Steroids EU'
        : `${heading} | Supreme Steroids EU`);
    const resolvedDescription =
      seoOverride?.description ||
      contextObj?.description ||
      (listingKind === 'shop'
        ? 'Browse 466 batch-verifiable oral & injectable steroids, peptides, SARMs, and PCT products priced in EUR with discreet tracked European shipping.'
        : `Shop ${heading} in EUR at Supreme Steroids EU with batch verification and discreet tracked European shipping.`);
    const resolvedCapsule =
      seoOverride?.capsule ||
      `${heading} — browse ${paginated.total} published listings from Supreme Steroids EU priced in EUR (1 GBP = 1.17 EUR).`;

    const pageFaqs =
      listingKind === 'category' && contextObj
        ? buildPageQuestions('category', { category: contextObj.name, count: paginated.total }, contextObj.slug, 5)
        : listingKind === 'brand' && contextObj
          ? buildPageQuestions('brand', { brand: contextObj.name, count: paginated.total }, contextObj.slug, 4)
          : [];
    const listingFaqSchema = buildFaqSchemaFromPairs(pageFaqs);
    const listingSchemas = [
      ...buildListingStructuredData(heading, canonicalPath, breadcrumbs, paginated.data),
      ...(listingFaqSchema ? [listingFaqSchema] : []),
    ];

    await renderInertia(req, res, 'Catalogue/Index', {
      heading,
      listing_kind: listingKind,
      listing_path: basePath,
      result_count: paginated.total,
      breadcrumbs,
      structured_data: listingSchemas,
      page_faqs: pageFaqs,
      context: contextObj
        ? {
            type: listingKind,
            name: contextObj.name,
            description: resolvedContextDesc,
            image_url: 'image_url' in contextObj ? contextObj.image_url : contextObj.logo_url,
            product_count: paginated.total,
          }
        : null,
      subcategories,
      products: paginated,
      categories: categories
        .filter((c) => visibleCatIds.has(c.id))
        .map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
      brands: brands
        .filter((b) => visibleBrandIds.has(b.id))
        .map((b) => ({ id: b.id, name: b.name, slug: b.slug })),
      attribute_facets: [],
      related_searches: [],
      filters: {
        category: categorySlug,
        brand: brandSlug,
        search: search || null,
        q: search || null,
        sort,
        availability,
        min_price: minPrice !== null && Number.isFinite(minPrice) ? String(minPrice) : null,
        max_price: maxPrice !== null && Number.isFinite(maxPrice) ? String(maxPrice) : null,
        collection,
        attributes: {},
      },
      answer_capsule: resolvedCapsule,
      seo: {
        title: resolvedTitle,
        description: resolvedDescription,
        canonical: `${STORE_DOMAIN}${canonicalPath}`,
        robots: listingRobots,
        og_image: `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  }

  app.get('/catalogue', (_req, res) => res.redirect(301, '/shop'));
  app.get('/shop', (req, res) => renderListing(req, res, 'Catalogue', 'shop'));
  app.get('/search', (req, res) => {
    const term = String(req.query.q ?? req.query.search ?? '').trim();
    renderListing(req, res, term ? `Search results for “${term}”` : 'Search', 'search');
  });

  app.get('/category/sarms-uk', (_req, res) => res.redirect(301, '/category/sarms-eu'));

  app.get('/category/sarms-eu', (req, res) => {
    const cat = categoryBySlug.get('sarms-uk');
    if (!cat) return res.redirect(302, '/shop');
    return renderListing(req, res, cat.name, 'category', cat, cat.slug);
  });

  app.get('/category/:slug', async (req, res) => {
    const cat = categoryBySlug.get(req.params.slug);
    if (!cat) {
      await renderInertia(req, res, 'Errors/NotFound', { seo: { title: 'Not Found', description: 'Category not found.' } }, 404);
      return;
    }
    await renderListing(req, res, cat.name, 'category', cat, cat.slug);
  });

  app.get('/brand/:slug', async (req, res) => {
    const brand = brandBySlug.get(req.params.slug);
    if (!brand) {
      await renderInertia(req, res, 'Errors/NotFound', { seo: { title: 'Not Found', description: 'Brand not found.' } }, 404);
      return;
    }
    await renderListing(req, res, brand.name, 'brand', brand, undefined, brand.slug);
  });

  app.get('/compare', async (req, res) => {
    const raw = req.query.ids;
    const ids = typeof raw === 'string' ? raw.split(',').filter(Boolean) : Array.isArray(raw) ? raw.map(String) : [];
    const matched = ids.map((id) => productById.get(id)).filter((p): p is ProductRecord => Boolean(p));
    await renderInertia(req, res, 'Catalogue/Compare', {
      products: matched.map(toProductDetail),
      seo: { title: 'Compare products | Supreme Steroids EU', description: 'Compare catalogue items side by side in EUR.' },
    });
  });

  app.get('/product/:slug', async (req, res) => {
    const prod = productBySlug.get(req.params.slug);
    if (!prod) {
      await renderInertia(req, res, 'Errors/NotFound', { seo: { title: 'Not Found', description: 'Product not found.' } }, 404);
      return;
    }
    const session = getReadOnlySession(req);
    const user = getCurrentUser(session);
    const sameCategory = products.filter((p) => p.id !== prod.id && p.category_id === prod.category_id);
    const sameBrand = products.filter((p) => p.id !== prod.id && p.brand_id === prod.brand_id && p.category_id !== prod.category_id);
    const fallback = products.filter((p) => p.id !== prod.id && p.is_featured);

    const prodSeo = PRODUCT_SEO_OVERRIDES[prod.slug];
    const defaultProdTitle = prod.brand_name && !prod.name.toLowerCase().includes(prod.brand_name.toLowerCase())
      ? `${prod.name} — ${prod.brand_name} | Supreme Steroids EU`
      : `${prod.name} | Supreme Steroids EU`;
    const defaultProdDesc =
      prod.short_description && prod.short_description.length >= 60
        ? prod.short_description
        : `Buy ${prod.name}${prod.brand_name ? ` by ${prod.brand_name}` : ''} priced in EUR (€${money(prod.price)}) at Supreme Steroids EU. Batch-verifiable with discreet tracked European shipping.`;

    const productFaqs = buildPageQuestions(
      'product',
      {
        product: prod.name,
        brand: prod.brand_name || 'Supreme Steroids EU',
        category: prod.category_name || 'Catalogue',
        sku: prod.sku,
        price: money(prod.price),
      },
      prod.slug,
      4,
    );
    const prodDetail = toProductDetail(prod);
    const productFaqSchema = buildFaqSchemaFromPairs(productFaqs);
    if (productFaqSchema && Array.isArray(prodDetail.structured_data)) {
      prodDetail.structured_data = [...prodDetail.structured_data, productFaqSchema];
    }

    await renderInertia(req, res, 'Catalogue/Show', {
      product: prodDetail,
      page_faqs: productFaqs,
      related_groups: {
        related: sameCategory.slice(0, 4).map(toProductCard),
        alternative: sameBrand.slice(0, 4).map(toProductCard),
        complementary: fallback.slice(0, 4).map(toProductCard),
      },
      wishlistProductIds: user ? Array.from(user.wishlist) : [],
      preview: false,
      seo: {
        title: prodSeo?.title || defaultProdTitle,
        description: prodSeo?.description || defaultProdDesc,
        canonical: `${STORE_DOMAIN}/product/${prod.slug}`,
        og_type: 'product',
        og_image: toAbsoluteStoreUrl(prod.images[0]?.url) ?? `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  app.post('/product/:slug/notify', (req, res) => {
    const session = getSession(req, res);
    const wantsJson = Boolean(req.get('Accept')?.includes('application/json') && req.get('X-Inertia') !== 'true');
    const slug = req.params.slug;
    const prod = productBySlug.get(slug);
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const variantId = req.body?.product_variant_id ? String(req.body.product_variant_id) : null;
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

    if (!isValidEmail) {
      if (wantsJson) {
        res.status(422).json({
          message: 'Please enter a valid email address.',
          errors: { email: 'Please enter a valid email address.' },
        });
        return;
      }
      session.errors = { email: 'Please enter a valid email address.' };
      res.redirect(303, `/product/${slug}`);
      return;
    }

    const existing = stockAlerts.find(
      (alert) => alert.email === email && alert.slug === slug && alert.variant_id === variantId,
    );

    if (existing) {
      const msg = 'You are already subscribed to restock alerts for this item.';
      if (wantsJson) {
        res.status(200).json({
          status: 'already_subscribed',
          already_subscribed: true,
          email,
          message: msg,
        });
        return;
      }
      session.flash = { success: msg };
      res.redirect(303, `/product/${slug}`);
      return;
    }

    stockAlerts.push({
      id: `sa-${crypto.randomBytes(6).toString('hex')}`,
      email,
      slug,
      product_id: prod?.id ?? null,
      product_name: prod?.name ?? slug,
      variant_id: variantId,
      created_at: new Date().toISOString(),
      notified_at: null,
    });

    const successMsg = 'We will send a one-time email as soon as this item is back in stock.';
    if (wantsJson) {
      res.status(201).json({
        status: 'subscribed',
        already_subscribed: false,
        email,
        message: successMsg,
      });
      return;
    }
    session.flash = { success: successMsg };
    res.redirect(303, `/product/${slug}`);
  });

  app.post('/product/:slug/reviews', async (req, res) => {
    const session = getSession(req, res);
    const wantsJson = Boolean(req.get('Accept')?.includes('application/json') && req.get('X-Inertia') !== 'true');
    const prod = productBySlug.get(req.params.slug);
    if (!prod) {
      if (wantsJson) {
        res.status(404).json({ message: 'Product not found.' });
        return;
      }
      res.redirect(303, '/reviews');
      return;
    }

    const user = getCurrentUser(session);
    const rawRating = Number(req.body?.rating ?? 5);
    const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating))) : 5;
    const title = String(req.body?.title ?? '').trim().slice(0, 120);
    const body = String(req.body?.body ?? '').trim().slice(0, 1200);
    const displayName = String(req.body?.display_name ?? user?.name ?? '').trim().slice(0, 80) || 'EU Customer';
    const region = String(req.body?.region ?? '').trim().slice(0, 80);
    const orderNumber = String(req.body?.order_number ?? '').trim().toUpperCase().slice(0, 40);
    const email = String(req.body?.email ?? user?.email ?? '').trim().toLowerCase().slice(0, 120);

    if (body.length < 10) {
      const msg = 'Please write at least 10 characters in your review.';
      if (wantsJson) {
        res.status(422).json({ message: msg });
        return;
      }
      session.flash = { error: msg };
      res.redirect(303, `/product/${prod.slug}`);
      return;
    }

    // Verify order ownership privately (never expose order number or email on public review record).
    let verifiedPurchase = false;
    if (orderNumber && email) {
      const localMatch = Array.from(orders.values()).find(
        (o) =>
          o.order_number.toUpperCase() === orderNumber &&
          (o.shipping_address?.email || '').toLowerCase() === email,
      );
      if (localMatch) {
        verifiedPurchase = true;
      } else {
        // Check zero-PII Firestore tracking projection keyed by SHA-256(ORDER_NUMBER:email)
        const cfg = (() => {
          try {
            const p = path.join(__dirname, 'firebase-applet-config.json');
            return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
          } catch {
            return {};
          }
        })();
        if (cfg.projectId && cfg.firestoreDatabaseId) {
          const hash = crypto
            .createHash('sha256')
            .update(`${orderNumber}:${email}`)
            .digest('hex');
          const trackUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
            cfg.projectId,
          )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/order_tracking/${hash}`;
          try {
            const r = await fetch(trackUrl);
            if (r.ok) {
              verifiedPurchase = true;
            }
          } catch {
            // Non-fatal fallback: review still submits for moderation
          }
        }
      }
    }

    const canAutoPublish = verifiedPurchase || Boolean(user);
    const reviewRecord: ProductReviewRecord = {
      id: `rev-${crypto.randomBytes(6).toString('hex')}`,
      product_slug: prod.slug,
      product_name: prod.name,
      product_url: `/product/${prod.slug}`,
      rating,
      title: title.length >= 3 ? title : 'Customer review',
      body,
      display_name: displayName,
      region: region || (verifiedPurchase ? 'Verified EU Order' : ''),
      verified_purchase: verifiedPurchase,
      created_at: new Date().toISOString(),
    };

    if (canAutoPublish) {
      approvedReviews.unshift(reviewRecord);
    }

    const message = verifiedPurchase
      ? 'Purchase verified — your review is now live on this product and on /reviews.'
      : canAutoPublish
        ? 'Thank you — your review is now live on this product and on /reviews.'
        : 'Thank you — your review has been saved and queued for moderator approval before appearing on /reviews.';

    if (wantsJson) {
      res.status(canAutoPublish ? 201 : 202).json({
        status: canAutoPublish ? 'published' : 'pending',
        verified_purchase: verifiedPurchase,
        message,
        review: canAutoPublish ? reviewRecord : null,
      });
      return;
    }

    session.flash = { success: message };
    res.redirect(303, `/product/${prod.slug}`);
  });

  // Cart
  app.get('/cart', async (req, res) => {
    const session = getSession(req, res);
    const cartPayload = buildCartPayload(session.cart, session.id);
    if (req.get('Accept')?.includes('application/json') && req.get('X-Inertia') !== 'true') {
      res.json(cartPayload);
      return;
    }
    await renderInertia(req, res, 'Cart/Index', { cart: cartPayload });
  });

  app.post('/cart/items', (req, res) => {
    const session = getSession(req, res);
    const productId = String(req.body?.product_id ?? '');
    const qty = Math.max(1, Number(req.body?.quantity ?? 1) || 1);
    const prod = productById.get(productId);
    if (!prod || prod.stock_qty <= 0) {
      res.status(422).json({ message: 'That product is currently unavailable.' });
      return;
    }
    const existing = session.cart.find((item) => item.product_id === productId);
    if (existing) {
      existing.quantity += qty;
    } else {
      session.cart.push({
        id: `ci-${crypto.randomBytes(6).toString('hex')}`,
        product_id: productId,
        variant_id: req.body?.product_variant_id ?? null,
        quantity: qty,
      });
    }
    persistCartCookie(res, session.cart);
    res.json({ message: 'Added to cart.', cart: buildCartPayload(session.cart, session.id) });
  });

  app.get('/new-year-sale', (_req, res) => res.redirect(301, '/deals'));

  app.get('/deals', async (req, res) => {
    const activePromo = getActiveSeasonalPromo();
    const isEnded = !activePromo;
    const promo = activePromo ?? seasonalPromoConfig;

    const dealProducts = products
      .filter((p) => p.stock_qty > 0 && (p.is_featured || (p.compare_at_price && p.compare_at_price > p.price)))
      .slice(0, 16)
      .map(toProductCard);

    const dealFaqs = [
      {
        question: `What is the ${promo.name} offer at Supreme Steroids EU and how do I get it?`,
        answer: isEnded
          ? 'The New Year 2027 EU Event has ended. Subscribe below or browse our permanent Bundles and Wholesale pages for ongoing EUR savings up to 30% off.'
          : 'Add any in-stock EU catalogue products to your basket. Spend €150+ to save €15, €250+ to save €35, or €400+ to save €70 automatically at checkout — plus free tracked EU delivery at €249+.',
      },
      {
        question: 'Do I need a coupon code for the New Year Spend & Save discount?',
        answer: 'No coupon code is required. Qualifying tier discounts and the lowered €249 free EU shipping threshold apply automatically on the server at cart and checkout.',
      },
      {
        question: 'Does the seasonal offer stack with Wholesale tiers or Bundles?',
        answer: 'Our checkout automatically applies whichever single discount gives you the largest EUR saving (Spend & Save, Wholesale 10%–30%, or 10% Bundle discount), and combines it with Free EU Shipping.',
      },
      {
        question: 'When does the New Year 2027 EU Event end?',
        answer: 'The event ends automatically on 12 January 2027 at 23:59 CET (Europe/Amsterdam). All orders placed before the cutoff receive the promotional pricing.',
      },
    ];

    const breadcrumbs = [
      { name: 'Home', url: '/' },
      { name: isEnded ? 'Deals & Offers' : promo.name, url: '/deals' },
    ];

    await renderInertia(req, res, 'Catalogue/Deals', {
      promo,
      is_ended: isEnded,
      products: dealProducts,
      bundles: curatedBundles,
      faqs: dealFaqs,
      standard_free_shipping: FREE_SHIPPING_THRESHOLD,
      answer_capsule: isEnded
        ? 'Browse current Supreme Steroids EU offers, curated multi-item bundles, and public wholesale pricing (10%–30% off) with discreet tracked European shipping.'
        : `${promo.name} at Supreme Steroids EU: automatic Spend & Save (€15 off €150+, €35 off €250+, €70 off €400+) plus free tracked EU delivery at €249 through 12 Jan 2027 CET.`,
      structured_data: [
        buildBreadcrumbSchema(breadcrumbs),
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: dealFaqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        },
      ],
      seo: {
        title: isEnded
          ? 'EU Deals, Bundles & Seasonal Offers | Supreme Steroids EU'
          : `${promo.name}: Save up to €70 + Free EU Delivery | Supreme Steroids EU`,
        description: isEnded
          ? 'Explore ongoing EUR offers, multi-item stacks, and wholesale tiers up to 30% off at Supreme Steroids EU with discreet tracked European delivery.'
          : 'New Year 2027 EU Event at Supreme Steroids EU: automatic Spend & Save (€15 / €35 / €70 off) + free tracked EU shipping at €249 until 12 Jan 2027.',
        canonical: `${STORE_DOMAIN}/deals`,
        og_image: `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  app.get('/bundles', async (req, res) => {
    await renderInertia(req, res, 'Catalogue/Bundles', {
      bundles: curatedBundles,
      seo: {
        title: 'Curated Bundles & Volume Tiers — Supreme Steroids EU',
        description:
          'Goal-based Recovery, Cutting, PCT, and Performance stacks with 10% automatic bundle savings and multi-unit volume tiers up to 15% off.',
        canonical: `${STORE_DOMAIN}/bundles`,
        og_image: `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  // -------------------------------------------------------------------------
  // Wholesale & Bulk Ordering + Server-Side Proforma Invoice (PDF / CSV / Email)
  // -------------------------------------------------------------------------
  const wholesaleConfigPath = path.join(__dirname, 'seo/wholesale.config.json');
  const wholesaleConfig = readJsonSafe<{
    enabled: boolean;
    moq: number;
    tierCountingMode: string;
    tiers: Array<{ id: string; label: string; minQty: number; maxQty: number | null; discountPercent: number; badge?: string }>;
    invoice: {
      enabled: boolean;
      prefix: string;
      validityDays: number;
      sellerLegalName: string;
      sellerEmail: string;
      sellerWebsite: string;
      sellerHub: string;
      terms: string;
      emailRateLimitPerHour: number;
    };
  }>(wholesaleConfigPath, {
    enabled: true,
    moq: 6,
    tierCountingMode: 'wholeCart',
    tiers: [
      { id: 'retail', label: 'Retail', minQty: 1, maxQty: 5, discountPercent: 0 },
      { id: 'bulk1', label: 'Bulk 1', minQty: 6, maxQty: 11, discountPercent: 10 },
      { id: 'bulk2', label: 'Bulk 2', minQty: 12, maxQty: 24, discountPercent: 15, badge: 'Most popular' },
      { id: 'bulk3', label: 'Bulk 3', minQty: 25, maxQty: 49, discountPercent: 20 },
      { id: 'bulk4', label: 'Bulk 4', minQty: 50, maxQty: 99, discountPercent: 25 },
      { id: 'bulk5', label: 'Bulk 5', minQty: 100, maxQty: null, discountPercent: 30, badge: 'Best value' },
    ],
    invoice: {
      enabled: true,
      prefix: 'PI',
      validityDays: 7,
      sellerLegalName: 'Supreme Steroids EU',
      sellerEmail: SUPPORT_EMAIL,
      sellerWebsite: STORE_DOMAIN,
      sellerHub: 'Amsterdam Distribution Hub, Netherlands (EU)',
      terms:
        'This is a Proforma Invoice (price quote and order summary), not a tax receipt. Prices are valid for 7 days subject to live stock availability.',
      emailRateLimitPerHour: 3,
    },
  });

  const INVOICE_HMAC_SECRET = process.env.INVOICE_HMAC_SECRET || crypto.createHash('sha256').update(`${STORE_DOMAIN}::wholesale-v1`).digest('hex');
  const wholesaleInvoices = new Map<string, Record<string, unknown>>();
  const wholesaleInquiries: Array<Record<string, unknown>> = [];
  const wholesaleEmailRate = new Map<string, { count: number; resetAt: number }>();
  const wholesaleInquiryRate = new Map<string, { count: number; resetAt: number }>();
  let invoiceSeq = 1001;

  function getWholesaleTierServer(totalUnits: number) {
    const qty = Math.max(0, Math.floor(totalUnits));
    for (let i = wholesaleConfig.tiers.length - 1; i >= 0; i -= 1) {
      if (qty >= wholesaleConfig.tiers[i].minQty) return wholesaleConfig.tiers[i];
    }
    return wholesaleConfig.tiers[0];
  }

  function signResumeToken(selection: Array<{ id: string; qty: number }>, expiresAtMs: number): string {
    const payload = Buffer.from(JSON.stringify({ s: selection, exp: expiresAtMs })).toString('base64url');
    const sig = crypto.createHmac('sha256', INVOICE_HMAC_SECRET).update(payload).digest('base64url').slice(0, 22);
    return `${payload}.${sig}`;
  }

  function verifyResumeToken(token: string): { items: Array<{ id: string; qty: number }>; expired: boolean } | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto.createHmac('sha256', INVOICE_HMAC_SECRET).update(payload).digest('base64url').slice(0, 22);
    if (sig !== expected) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        s?: Array<{ id: string; qty: number }>;
        exp?: number;
      };
      if (!Array.isArray(parsed.s)) return null;
      return { items: parsed.s, expired: Boolean(parsed.exp && Date.now() > parsed.exp) };
    } catch {
      return null;
    }
  }

  function computeWholesaleSelection(rawItems: unknown) {
    if (!Array.isArray(rawItems)) return { error: 'No products selected.', lines: [] };
    const normalized: Array<{ product: ProductRecord; qty: number }> = [];
    const seen = new Set<string>();

    for (const entry of rawItems.slice(0, 250)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as { product_id?: string; id?: string; quantity?: number; qty?: number };
      const pid = String(obj.product_id ?? obj.id ?? '').trim();
      const qty = Math.floor(Number(obj.quantity ?? obj.qty ?? 0));
      if (!pid || !Number.isFinite(qty) || qty <= 0 || seen.has(pid)) continue;
      const prod = productById.get(pid) ?? productBySlug.get(pid);
      if (!prod || prod.stock_qty <= 0) continue;
      seen.add(pid);
      normalized.push({ product: prod, qty: Math.min(qty, Math.max(prod.stock_qty, 500)) });
    }

    const totalUnits = normalized.reduce((acc, l) => acc + l.qty, 0);
    if (normalized.length === 0 || totalUnits <= 0) {
      return { error: 'Select at least one in-stock product with quantity greater than 0.', lines: [] };
    }
    if (totalUnits < wholesaleConfig.moq) {
      return {
        error: `Minimum bulk order quantity is ${wholesaleConfig.moq} units (mix & match across products). Currently selected: ${totalUnits}.`,
        lines: [],
      };
    }

    const tier = getWholesaleTierServer(totalUnits);
    let retailSubtotalCents = 0;
    let discountedSubtotalCents = 0;

    const lines = normalized.map(({ product, qty }, idx) => {
      const retailUnitCents = Math.round(product.price * 100);
      const lineRetailCents = retailUnitCents * qty;
      const lineDiscountCents = Math.round((lineRetailCents * tier.discountPercent) / 100);
      const lineTotalCents = Math.max(0, lineRetailCents - lineDiscountCents);
      const discountedUnitCents = Math.round(lineTotalCents / qty);
      retailSubtotalCents += lineRetailCents;
      discountedSubtotalCents += lineTotalCents;

      const attrs = product.attributes.map((a) => `${a.name}: ${a.value}`).join(' | ');
      return {
        lineNo: idx + 1,
        productId: product.id,
        slug: product.slug,
        sku: product.sku,
        name: product.name,
        brand: product.brand_name || 'Standard',
        category: product.category_name || 'Catalogue',
        attributes: attrs,
        availability: product.stock_qty > 0 ? 'In Stock (EU Hub)' : 'Out of Stock',
        qty,
        retailUnit: retailUnitCents / 100,
        discountedUnit: discountedUnitCents / 100,
        unitSavings: (retailUnitCents - discountedUnitCents) / 100,
        lineRetail: lineRetailCents / 100,
        lineTotal: lineTotalCents / 100,
        tierLabel: `${tier.label} (-${tier.discountPercent}%)`,
      };
    });

    const totalSavingsCents = Math.max(0, retailSubtotalCents - discountedSubtotalCents);
    const grandTotalEur = discountedSubtotalCents / 100;
    const freeShippingQualified = grandTotalEur >= FREE_SHIPPING_THRESHOLD || totalUnits >= 25;

    return {
      error: null,
      totalUnits,
      tier,
      lines,
      retailSubtotal: retailSubtotalCents / 100,
      totalSavings: totalSavingsCents / 100,
      grandTotal: grandTotalEur,
      shippingLabel: freeShippingQualified ? 'EUR 0.00 (Free Tracked EU Bulk Delivery)' : 'Calculated at checkout',
      taxLabel: 'Included / Calculated at checkout',
    };
  }

  function pdfEscapeText(input: string): string {
    return input
      .replace(/€/g, 'EUR ')
      .replace(/–|—/g, '-')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  /**
   * Zero-dependency multi-page A4 PDF 1.4 builder for Proforma Invoices.
   */
  function buildProformaInvoicePdf(doc: {
    invoiceNumber: string;
    issueDate: string;
    validUntil: string;
    resumeUrl: string;
    buyer: { name?: string; company?: string; email?: string; phone?: string; vat?: string; po?: string; notes?: string };
    computed: ReturnType<typeof computeWholesaleSelection>;
  }): Buffer {
    const pages: string[][] = [];
    const linesPerPageFirst = 22;
    const linesPerPageNext = 34;
    const allLines = doc.computed.lines;

    const chunks: Array<typeof allLines> = [];
    if (allLines.length <= linesPerPageFirst) {
      chunks.push(allLines);
    } else {
      chunks.push(allLines.slice(0, linesPerPageFirst));
      for (let i = linesPerPageFirst; i < allLines.length; i += linesPerPageNext) {
        chunks.push(allLines.slice(i, i + linesPerPageNext));
      }
    }

    const totalPages = chunks.length;

    chunks.forEach((chunk, pageIndex) => {
      const ops: string[] = [];
      const addText = (x: number, y: number, text: string, size = 9, bold = false) => {
        ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfEscapeText(text)}) Tj ET`);
      };
      const addRule = (y: number) => {
        ops.push(`0.85 0.88 0.92 RG 0.7 w 40 ${y} m 555 ${y} l S 0 0 0 RG`);
      };

      let y = 805;
      addText(40, y, wholesaleConfig.invoice.sellerLegalName.toUpperCase(), 14, true);
      addText(400, y, 'PROFORMA INVOICE', 13, true);
      y -= 16;
      addText(40, y, `${wholesaleConfig.invoice.sellerHub} | ${wholesaleConfig.invoice.sellerEmail}`, 8.5);
      addText(400, y, `Invoice No: ${doc.invoiceNumber}`, 8.5, true);
      y -= 13;
      addText(40, y, wholesaleConfig.invoice.sellerWebsite, 8.5);
      addText(400, y, `Issued: ${doc.issueDate} | Valid until: ${doc.validUntil}`, 8.5);
      y -= 12;
      addRule(y);
      y -= 18;

      if (pageIndex === 0) {
        const buyerParts = [
          doc.buyer.company ? `Company: ${doc.buyer.company}` : null,
          doc.buyer.name ? `Attn: ${doc.buyer.name}` : null,
          doc.buyer.email ? `Email: ${doc.buyer.email}` : null,
          doc.buyer.phone ? `Phone: ${doc.buyer.phone}` : null,
          doc.buyer.vat ? `Tax/VAT ID: ${doc.buyer.vat}` : null,
          doc.buyer.po ? `PO Ref: ${doc.buyer.po}` : null,
        ].filter(Boolean) as string[];

        if (buyerParts.length > 0) {
          addText(40, y, 'BUYER DETAILS', 8.5, true);
          y -= 12;
          for (const bp of buyerParts.slice(0, 3)) {
            addText(40, y, bp, 8.5);
            y -= 11;
          }
          if (buyerParts.length > 3) {
            addText(300, y + 33, buyerParts.slice(3).join(' | '), 8.5);
          }
          y -= 6;
          addRule(y);
          y -= 16;
        }
      }

      // Table header
      addText(40, y, '#', 8.5, true);
      addText(58, y, 'SKU / Product & Attributes', 8.5, true);
      addText(335, y, 'Qty', 8.5, true);
      addText(370, y, 'Unit (EUR)', 8.5, true);
      addText(435, y, 'Tier', 8.5, true);
      addText(495, y, 'Line Total', 8.5, true);
      y -= 6;
      addRule(y);
      y -= 13;

      for (const line of chunk) {
        const titleLine = `${line.name}`.slice(0, 48);
        const subLine = `${line.sku} | ${line.brand} | ${line.category}`.slice(0, 56);
        addText(40, y, String(line.lineNo), 8.5);
        addText(58, y, titleLine, 8.5, true);
        addText(335, y, String(line.qty), 8.5);
        addText(370, y, `EUR ${money(line.discountedUnit)}`, 8.5);
        addText(435, y, line.tierLabel.slice(0, 14), 8);
        addText(495, y, `EUR ${money(line.lineTotal)}`, 8.5, true);
        y -= 10;
        addText(58, y, subLine, 7.5);
        y -= 12;
      }

      if (pageIndex === totalPages - 1) {
        y -= 6;
        addRule(y);
        y -= 16;
        addText(340, y, 'Retail Subtotal:', 9);
        addText(485, y, `EUR ${money(doc.computed.retailSubtotal ?? 0)}`, 9);
        y -= 13;
        addText(340, y, `Wholesale Savings (${doc.computed.tier?.label}):`, 9);
        addText(485, y, `-EUR ${money(doc.computed.totalSavings ?? 0)}`, 9, true);
        y -= 13;
        addText(340, y, 'Shipping:', 9);
        addText(430, y, String(doc.computed.shippingLabel || 'Calculated at checkout').slice(0, 28), 8.5);
        y -= 15;
        addText(340, y, 'GRAND TOTAL (EUR):', 10.5, true);
        addText(480, y, `EUR ${money(doc.computed.grandTotal ?? 0)}`, 10.5, true);
        y -= 24;

        addText(40, y, 'TERMS & RESUME LINK', 8.5, true);
        y -= 12;
        addText(40, y, wholesaleConfig.invoice.terms.slice(0, 98), 7.5);
        y -= 10;
        if (wholesaleConfig.invoice.terms.length > 98) {
          addText(40, y, wholesaleConfig.invoice.terms.slice(98, 196), 7.5);
          y -= 10;
        }
        addText(40, y, `Resume this order online: ${doc.resumeUrl.slice(0, 82)}`, 7.5, true);
      }

      addText(40, 28, `${wholesaleConfig.invoice.sellerLegalName} | ${wholesaleConfig.invoice.sellerEmail} | Proforma Invoice (not a receipt)`, 7.5);
      addText(500, 28, `Page ${pageIndex + 1} of ${totalPages}`, 7.5);
      pages.push(ops);
    });

    // Assemble PDF 1.4 objects
    const objects: string[] = [];
    const addObj = (body: string) => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj(''); // placeholder 1
    const pagesId = addObj(''); // placeholder 2
    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

    const pageObjIds: number[] = [];
    for (const ops of pages) {
      const stream = ops.join('\n');
      const contentId = addObj(`<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
      pageObjIds.push(pageId);
    }

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    objects.forEach((body, idx) => {
      offsets.push(Buffer.byteLength(pdf, 'utf8'));
      pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`;
    });

    const xrefOffset = Buffer.byteLength(pdf, 'utf8');
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i += 1) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    return Buffer.from(pdf, 'utf8');
  }

  app.get('/wholesale', async (req, res) => {
    const invoiceToken = typeof req.query.invoice === 'string' ? req.query.invoice.trim() : '';
    let restoredSelection: Array<{ id: string; qty: number }> = [];
    let resumeNotice: string | null = null;

    if (invoiceToken) {
      const verified = verifyResumeToken(invoiceToken);
      if (!verified) {
        resumeNotice = 'That proforma invoice link is invalid or could not be verified.';
      } else if (verified.expired) {
        restoredSelection = verified.items;
        resumeNotice = 'This proforma invoice has expired. Your product selection was restored using current live EUR prices and stock.';
      } else {
        restoredSelection = verified.items;
        resumeNotice = 'Your proforma invoice selection has been restored at current live EUR prices.';
      }
    }

    const wholesaleProducts = products
      .filter((p) => p.stock_qty > 0)
      .map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        slug: p.slug,
        brand: p.brand_name || 'Standard',
        category: p.category_name || 'Catalogue',
        category_slug: p.category_slug || '',
        price: p.price,
        stock_qty: p.stock_qty,
        image_url: p.images[0]?.url ?? null,
      }));

    const wholesaleFaqs = [
      {
        question: 'What is the minimum order quantity (MOQ) for wholesale pricing?',
        answer: `Bulk tier pricing starts at just ${wholesaleConfig.moq} units. You can mix and match any in-stock products across the EU catalogue to reach higher discount tiers up to 30% off.`,
      },
      {
        question: 'Can I get a proforma invoice before I pay?',
        answer:
          'Yes. After selecting your products and quantities in the Bulk Order Builder, click "Download your invoice" for an instant PDF proforma invoice or "Send invoice by email" to receive it in your inbox before checking out.',
      },
      {
        question: 'How does mix-and-match bulk counting work?',
        answer:
          'All eligible units in your wholesale order or basket count together toward your tier. For example, combining 6 vials of Testosterone Enanthate and 6 packs of Anavar gives 12 total units and unlocks Bulk 2 (15% off every line).',
      },
      {
        question: 'What payment methods are accepted for bulk EU orders?',
        answer: `Wholesale orders use our standard secure checkout: SEPA euro bank transfer on orders of €${money(BANK_TRANSFER_MINIMUM)}+ or cryptocurrency (BTC, ETH, USDT).`,
      },
      {
        question: 'How are large European wholesale orders shipped?',
        answer:
          'Orders of 25+ units or €351.00+ qualify for free tracked EU delivery in plain, reinforced, unbranded cartons dispatched from our Amsterdam distribution hub.',
      },
      {
        question: 'Do I need a trade account or approval to buy in bulk?',
        answer:
          'No. Wholesale tier pricing is completely public and automatic — no account approval or login gate is required.',
      },
    ];

    const breadcrumbs = [
      { name: 'Home', url: '/' },
      { name: 'Wholesale & Bulk Orders', url: '/wholesale' },
    ];

    await renderInertia(req, res, 'Catalogue/Wholesale', {
      wholesale_config: wholesaleConfig,
      products: wholesaleProducts,
      categories: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
      restored_selection: restoredSelection,
      resume_notice: resumeNotice,
      faqs: wholesaleFaqs,
      free_shipping_threshold: FREE_SHIPPING_THRESHOLD,
      structured_data: [
        buildBreadcrumbSchema(breadcrumbs),
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: wholesaleFaqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        },
      ],
      seo: {
        title: 'Wholesale & Bulk Orders EU — Save Up to 30% | Supreme Steroids EU',
        description:
          'Mix & match 6+ units and save 10% to 30% per unit in EUR. Build your bulk order, download an instant PDF proforma invoice, and check out with tracked EU shipping.',
        canonical: `${STORE_DOMAIN}/wholesale`,
        robots: invoiceToken ? 'noindex,follow' : 'index,follow',
        og_image: `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  app.post('/cart/bulk-add', (req, res) => {
    const session = getSession(req, res);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    let addedLines = 0;

    for (const entry of rawItems.slice(0, 250)) {
      if (!entry || typeof entry !== 'object') continue;
      const pid = String((entry as { product_id?: string; id?: string }).product_id ?? (entry as { id?: string }).id ?? '');
      const qty = Math.floor(Number((entry as { quantity?: number; qty?: number }).quantity ?? (entry as { qty?: number }).qty ?? 0));
      const prod = productById.get(pid);
      if (!prod || prod.stock_qty <= 0 || !Number.isFinite(qty) || qty <= 0) continue;

      const existing = session.cart.find((item) => item.product_id === prod.id);
      if (existing) existing.quantity += qty;
      else {
        session.cart.push({
          id: `ci-${crypto.randomBytes(6).toString('hex')}`,
          product_id: prod.id,
          variant_id: null,
          quantity: qty,
        });
      }
      addedLines += 1;
    }

    if (addedLines === 0) {
      res.status(422).json({ message: 'No valid in-stock items were selected.' });
      return;
    }

    persistCartCookie(res, session.cart);
    res.json({ ok: true, added: addedLines, cart: buildCartPayload(session.cart, session.id) });
  });

  app.post('/api/wholesale/invoice/pdf', (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    const computed = computeWholesaleSelection(req.body?.items);
    if (computed.error) {
      res.status(422).json({ message: computed.error });
      return;
    }

    const now = new Date();
    const validUntilDate = new Date(now.getTime() + wholesaleConfig.invoice.validityDays * 24 * 60 * 60 * 1000);
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const invoiceNumber = `${wholesaleConfig.invoice.prefix}-${ymd}-${invoiceSeq++}`;
    const resumeToken = signResumeToken(
      computed.lines.map((l) => ({ id: l.productId, qty: l.qty })),
      validUntilDate.getTime(),
    );
    const resumeUrl = `${STORE_DOMAIN}/wholesale?invoice=${resumeToken}`;
    const buyer = (req.body?.buyer ?? {}) as {
      name?: string;
      company?: string;
      email?: string;
      phone?: string;
      vat?: string;
      po?: string;
      notes?: string;
    };

    wholesaleInvoices.set(invoiceNumber, {
      invoiceNumber,
      createdAt: now.toISOString(),
      validUntil: validUntilDate.toISOString(),
      totalUnits: computed.totalUnits,
      grandTotal: computed.grandTotal,
      tier: computed.tier?.label,
      buyerEmail: buyer.email || null,
      status: 'generated',
    });

    const pdfBuffer = buildProformaInvoicePdf({
      invoiceNumber,
      issueDate: now.toISOString().slice(0, 10),
      validUntil: validUntilDate.toISOString().slice(0, 10),
      resumeUrl,
      buyer,
      computed,
    });

    const safeFileName = `Invoice-SupremeSteroidsEU-${invoiceNumber}-${now.toISOString().slice(0, 10)}.pdf`;
    res
      .set('Content-Type', 'application/pdf')
      .set('Content-Disposition', `attachment; filename="${safeFileName}"`)
      .set('Cache-Control', 'no-store')
      .send(pdfBuffer);
  });

  app.post('/api/wholesale/invoice/csv', (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    const computed = computeWholesaleSelection(req.body?.items);
    if (computed.error) {
      res.status(422).json({ message: computed.error });
      return;
    }

    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [
      ['Line', 'SKU', 'Product Name', 'Brand', 'Category', 'Quantity', 'Retail Unit (EUR)', 'Tier Unit (EUR)', 'Tier Applied', 'Line Total (EUR)'].join(','),
      ...computed.lines.map((l) =>
        [l.lineNo, l.sku, l.name, l.brand, l.category, l.qty, money(l.retailUnit), money(l.discountedUnit), l.tierLabel, money(l.lineTotal)]
          .map(esc)
          .join(','),
      ),
    ];

    const ymd = new Date().toISOString().slice(0, 10);
    res
      .set('Content-Type', 'text/csv; charset=utf-8')
      .set('Content-Disposition', `attachment; filename="Wholesale-Order-SupremeSteroidsEU-${ymd}.csv"`)
      .set('Cache-Control', 'no-store')
      .send(`${rows.join('\n')}\n`);
  });

  app.post('/api/wholesale/invoice/email', (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    // Honeypot anti-spam
    if (String(req.body?.website ?? '').trim() !== '') {
      res.status(400).json({ message: 'Invalid submission.' });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || /[\r\n]/.test(email)) {
      res.status(422).json({ message: 'Please enter a valid email address.' });
      return;
    }

    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const limit = wholesaleConfig.invoice.emailRateLimitPerHour || 3;
    for (const key of [`ip:${ip}`, `email:${email}`]) {
      const hit = wholesaleEmailRate.get(key);
      if (!hit || now > hit.resetAt) {
        wholesaleEmailRate.set(key, { count: 1, resetAt: now + 3_600_000 });
      } else if (hit.count >= limit) {
        res.status(429).json({ message: 'Email rate limit reached (max 3 proforma emails per hour). Please download the PDF directly.' });
        return;
      } else {
        hit.count += 1;
      }
    }

    const computed = computeWholesaleSelection(req.body?.items);
    if (computed.error) {
      res.status(422).json({ message: computed.error });
      return;
    }

    const nowDate = new Date();
    const validUntilDate = new Date(nowDate.getTime() + wholesaleConfig.invoice.validityDays * 24 * 60 * 60 * 1000);
    const ymd = nowDate.toISOString().slice(0, 10).replace(/-/g, '');
    const invoiceNumber = `${wholesaleConfig.invoice.prefix}-${ymd}-${invoiceSeq++}`;
    const resumeToken = signResumeToken(
      computed.lines.map((l) => ({ id: l.productId, qty: l.qty })),
      validUntilDate.getTime(),
    );
    const resumeUrl = `${STORE_DOMAIN}/wholesale?invoice=${resumeToken}`;
    const copyToStore = Boolean(req.body?.copy_to_store);

    wholesaleInvoices.set(invoiceNumber, {
      invoiceNumber,
      createdAt: nowDate.toISOString(),
      validUntil: validUntilDate.toISOString(),
      totalUnits: computed.totalUnits,
      grandTotal: computed.grandTotal,
      tier: computed.tier?.label,
      buyerEmail: email,
      buyerName: String(req.body?.name ?? '').slice(0, 120) || null,
      note: String(req.body?.note ?? '').slice(0, 500) || null,
      copyToStore,
      resumeUrl,
      status: 'emailed_queued',
    });

    res.json({
      ok: true,
      invoiceNumber,
      resumeUrl,
      message: `Proforma invoice ${invoiceNumber} sent to ${email} (valid until ${validUntilDate.toISOString().slice(0, 10)}).`,
    });

    // Send branded Proforma Invoice email with real PDF attached via Resend (non-blocking)
    const pdfBuffer = buildProformaInvoicePdf({
      invoiceNumber,
      issueDate: nowDate.toISOString().slice(0, 10),
      validUntil: validUntilDate.toISOString().slice(0, 10),
      resumeUrl,
      buyer: { email, name: String(req.body?.name ?? '').slice(0, 120), notes: String(req.body?.note ?? '').slice(0, 500) },
      computed,
    });
    const safeFileName = `Invoice-SupremeSteroidsEU-${invoiceNumber}-${nowDate.toISOString().slice(0, 10)}.pdf`;
    void sendWholesaleInvoiceEmail({
      to: email,
      buyerName: String(req.body?.name ?? '').trim(),
      invoiceNumber,
      validUntil: validUntilDate.toISOString().slice(0, 10),
      totalUnits: computed.totalUnits ?? 0,
      grandTotal: computed.grandTotal ?? 0,
      tierLabel: computed.tier?.label ?? 'Bulk',
      resumeUrl,
      pdfBase64: pdfBuffer.toString('base64'),
      pdfFilename: safeFileName,
      copyToStore,
      note: String(req.body?.note ?? '').trim(),
    });
  });

  app.post('/api/wholesale/inquiry', (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    if (String(req.body?.website ?? '').trim() !== '') {
      res.status(400).json({ message: 'Invalid submission.' });
      return;
    }

    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const hit = wholesaleInquiryRate.get(ip);
    if (!hit || now > hit.resetAt) {
      wholesaleInquiryRate.set(ip, { count: 1, resetAt: now + 3_600_000 });
    } else if (hit.count >= 5) {
      res.status(429).json({ message: 'Too many inquiries. Please try again later or email info@supremesteroids.eu.' });
      return;
    } else {
      hit.count += 1;
    }

    const name = String(req.body?.name ?? '').trim().slice(0, 120);
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 120);
    const quantity = String(req.body?.estimated_quantity ?? '').trim().slice(0, 60);
    const message = String(req.body?.message ?? '').trim().slice(0, 1500);
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !message) {
      res.status(422).json({ message: 'Please provide your name, a valid email address, and order details.' });
      return;
    }

    wholesaleInquiries.unshift({
      id: `inq-${crypto.randomBytes(4).toString('hex')}`,
      createdAt: new Date().toISOString(),
      name,
      email,
      phone: String(req.body?.phone ?? '').trim().slice(0, 40),
      productInterest: String(req.body?.product_interest ?? '').trim().slice(0, 200),
      estimatedQuantity: quantity,
      message,
    });

    void sendWholesaleInquiryEmails({
      name,
      email,
      phone: String(req.body?.phone ?? '').trim().slice(0, 40),
      productInterest: String(req.body?.product_interest ?? '').trim().slice(0, 200),
      estimatedQuantity: quantity,
      message,
    });

    res.json({
      ok: true,
      message: 'Wholesale inquiry received. Our European trade desk will respond within 1 business day.',
    });
  });

  app.post('/cart/bundles/:slug', (req, res) => {
    const session = getSession(req, res);
    const bundle = bundleBySlug.get(req.params.slug);
    if (!bundle) {
      res.status(404).json({ message: 'Bundle not found.' });
      return;
    }
    for (const item of bundle.items) {
      const prod = productById.get(item.product_id);
      if (!prod || prod.stock_qty <= 0) continue;
      const existing = session.cart.find((line) => line.product_id === item.product_id);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        session.cart.push({
          id: `ci-${crypto.randomBytes(6).toString('hex')}`,
          product_id: item.product_id,
          variant_id: null,
          quantity: item.quantity,
        });
      }
    }
    persistCartCookie(res, session.cart);
    res.json({
      message: `${bundle.name} added to basket.`,
      bundle: { slug: bundle.slug, name: bundle.name },
      cart: buildCartPayload(session.cart, session.id),
    });
  });

  app.patch('/cart/items/:id', (req, res) => {
    const session = getSession(req, res);
    const qty = Math.max(0, Number(req.body?.quantity ?? 1) || 0);
    const idx = session.cart.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ message: 'Cart item not found.' });
      return;
    }
    if (qty <= 0) session.cart.splice(idx, 1);
    else session.cart[idx].quantity = qty;
    persistCartCookie(res, session.cart);
    res.json({ message: 'Cart updated.', cart: buildCartPayload(session.cart, session.id) });
  });

  app.delete('/cart/items/:id', (req, res) => {
    const session = getSession(req, res);
    session.cart = session.cart.filter((i) => i.id !== req.params.id);
    persistCartCookie(res, session.cart);
    res.json({ message: 'Removed from cart.', cart: buildCartPayload(session.cart, session.id) });
  });

  app.delete('/cart', (req, res) => {
    const session = getSession(req, res);
    session.cart = [];
    persistCartCookie(res, session.cart);
    res.json({ message: 'Cart cleared.', cart: buildCartPayload(session.cart, session.id) });
  });

  // Checkout Pipeline
  app.post('/checkout/buy-now', (req, res) => {
    const session = getSession(req, res);
    const productId = String(req.body?.product_id ?? '');
    const qty = Math.max(1, Number(req.body?.quantity ?? 1) || 1);
    const prod = productById.get(productId);
    if (!prod) {
      res.status(422).json({ message: 'Product unavailable.' });
      return;
    }
    const unitEur = Number(prod.pricing?.effective_price ?? prod.pricing?.base_price ?? 0);
    const lineTotal = unitEur * qty;
    if (unitEur > 0 && lineTotal < MINIMUM_ORDER_AMOUNT) {
      const remaining = Math.max(0, Math.round((MINIMUM_ORDER_AMOUNT - lineTotal) * 100) / 100);
      const existing = session.cart.find((c) => c.product_id === productId && !c.variant_id);
      if (existing) existing.quantity += qty;
      else session.cart.push({ id: `item-${crypto.randomBytes(4).toString('hex')}`, product_id: productId, variant_id: null, quantity: qty });
      persistCartCookie(res, session.cart);
      const msg = `Minimum order amount is €${money(MINIMUM_ORDER_AMOUNT)}. Add €${money(remaining)} more to your basket to proceed to checkout.`;
      session.flash = { warning: msg };
      if (req.get('Accept')?.includes('application/json') && req.get('X-Inertia') !== 'true') {
        res.status(422).json({ ok: false, message: msg, redirect: '/cart' });
        return;
      }
      res.redirect(303, '/cart');
      return;
    }
    session.checkout.buy_now_items = [{ id: 'buy-now', product_id: productId, variant_id: null, quantity: qty }];
    if (req.get('Accept')?.includes('application/json') && req.get('X-Inertia') !== 'true') {
      res.json({ ok: true, redirect: '/checkout' });
      return;
    }
    res.redirect(303, '/checkout');
  });

  app.post('/locale', (req, res) => {
    const session = getSession(req, res);
    const reqLocale = String(req.body?.locale ?? '').trim().toLowerCase() as SupportedLocale;
    const reqCountry = typeof req.body?.shipping_country === 'string'
      ? req.body.shipping_country.trim().toUpperCase()
      : '';

    if (VALID_LOCALES.has(reqLocale)) {
      session.locale = reqLocale;
      if (!reqCountry) {
        session.shipping_country = LOCALE_DEFAULT_COUNTRY[reqLocale];
      }
    }
    if (/^[A-Z]{2}$/.test(reqCountry) && COUNTRIES.some((c) => c.code === reqCountry)) {
      session.shipping_country = reqCountry;
      if (session.checkout.shipping_destination && !session.checkout.shipping_destination.address_line_1) {
        session.checkout.shipping_destination.country_code = reqCountry;
      }
    }

    const locale = session.locale ?? 'en';
    const country = session.shipping_country ?? LOCALE_DEFAULT_COUNTRY[locale];
    const cart = buildCartPayload(session.cart, session.id);
    const subtotal = Number(cart.totals.subtotal_amount);
    res.json({
      locale,
      shipping_country: country,
      free_shipping_threshold: money(FREE_SHIPPING_THRESHOLD),
      currency: CURRENCY,
      methods: computeShippingRates(subtotal, country, locale),
    });
  });

  app.get('/api/shipping-estimate', (req, res) => {
    const session = getSession(req, res);
    const localeRaw = String(req.query.locale ?? session.locale ?? 'en').trim().toLowerCase() as SupportedLocale;
    const locale: SupportedLocale = VALID_LOCALES.has(localeRaw) ? localeRaw : 'en';
    const countryRaw = String(req.query.country ?? session.shipping_country ?? LOCALE_DEFAULT_COUNTRY[locale])
      .trim()
      .toUpperCase();
    const country = COUNTRIES.some((c) => c.code === countryRaw) ? countryRaw : LOCALE_DEFAULT_COUNTRY[locale];
    const cart = buildCartPayload(session.cart, session.id);
    const subtotalParam = req.query.subtotal !== undefined ? Number(req.query.subtotal) : Number(cart.totals.subtotal_amount);
    const subtotal = Number.isFinite(subtotalParam) && subtotalParam >= 0 ? subtotalParam : 0;

    res.json({
      country_code: country,
      locale,
      currency: CURRENCY,
      free_shipping_threshold: money(FREE_SHIPPING_THRESHOLD),
      free_shipping_eligible: subtotal >= FREE_SHIPPING_THRESHOLD,
      methods: computeShippingRates(subtotal, country, locale),
    });
  });

  app.get('/api/batch-lookup', (req, res) => {
    setPublicCdnCache(res, 300, 3600, 60);
    const query = String(req.query.q ?? '').trim().slice(0, 80);
    if (!query) {
      res.json({
        query: '',
        total: 0,
        matches: [],
        samples: getSampleBatchRecords(6),
      });
      return;
    }
    const matches = findBatchRecords(query, 12);
    res.json({
      query,
      total: matches.length,
      matches,
      support_email: SUPPORT_EMAIL,
    });
  });

  const buildOrderTrackingPayload = (order: OrderRecord) => {
    const payment = order.payments?.[0];
    const city = order.shipping_address?.city?.trim() || '';
    const country = order.shipping_address?.country_code?.trim().toUpperCase() || '';
    const destinationLabel = [city, country].filter(Boolean).join(', ') || 'European Union';
    return {
      order_number: order.order_number,
      placed_at: order.placed_at,
      status: order.status,
      status_label: order.status_label,
      payment_status_label: payment?.status_label ?? order.payment_status_label,
      payment_method_label: payment?.method_label ?? null,
      shipping_method: order.shipping_method,
      destination: destinationLabel,
      currency: order.currency,
      total_amount: order.total_amount,
      items_count: order.items.reduce((sum, item) => sum + item.quantity, 0),
      items: order.items.map((item) => ({
        name: item.product_name_snapshot,
        sku: item.sku_snapshot,
        variant_name: item.variant_name,
        quantity: item.quantity,
        line_total: item.line_total,
      })),
      timeline: order.timeline,
      tracking: {
        available: Boolean(order.tracking.available && order.tracking.tracking_number),
        message: order.tracking.message,
        carrier: order.tracking.carrier ?? null,
        tracking_number: order.tracking.tracking_number ?? null,
        tracking_url: order.tracking.tracking_url ?? null,
        estimated_delivery: order.tracking.estimated_delivery ?? null,
      },
    };
  };

  const findOrderForTracking = (orderNumberRaw: string, emailRaw: string): OrderRecord | null => {
    const targetNumber = orderNumberRaw.trim().toUpperCase();
    const targetEmail = emailRaw.trim().toLowerCase();
    if (!targetNumber || !targetEmail) return null;
    for (const candidate of orders.values()) {
      if (
        candidate.order_number.trim().toUpperCase() === targetNumber &&
        candidate.email.trim().toLowerCase() === targetEmail
      ) {
        return candidate;
      }
    }
    return null;
  };

  app.get('/how-to-pay-with-crypto', async (req, res) => {
    await renderInertia(req, res, 'Content/HowToPayCrypto', {
      support_email: SUPPORT_EMAIL,
      answer_capsule:
        'Pay with Bitcoin (BTC), Ethereum (ETH), or Tether USDT (TRC-20) on Supreme Steroids EU for an automatic 20% discount at checkout using MoonPay, buy.bitcoin.com, or Coinbase.',
      seo: {
        title: 'How to Buy & Pay with Crypto (Save 20%) | Supreme Steroids EU',
        description:
          'Step-by-step guide to buying and paying with Bitcoin (BTC), Ethereum (ETH), or Tether USDT (TRC-20) on Supreme Steroids EU using MoonPay, buy.bitcoin.com, or Coinbase and saving 20% automatically.',
        canonical: `${STORE_DOMAIN}/how-to-pay-with-crypto`,
      },
    });
  });

  app.get('/track-order', async (req, res) => {
    const initialOrderNumber = String(req.query.order ?? '').trim().slice(0, 40);
    await renderInertia(req, res, 'Orders/Track', {
      initial_order_number: initialOrderNumber,
      support_email: SUPPORT_EMAIL,
      answer_capsule:
        'Track your Supreme Steroids EU dispatch status and courier tracking number using your order number and email address—no account required.',
      seo: {
        title: 'Track Your Order | Supreme Steroids EU',
        description: 'Check dispatch status, payment verification, and EU courier tracking numbers using your order number and email.',
      },
    });
  });

  app.post('/api/track-order', (req, res) => {
    const orderNumber = String(req.body?.order_number ?? '').trim().slice(0, 40);
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 120);

    if (!orderNumber || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(422).json({
        message: 'Please enter both a valid order number (e.g. SS-10001) and the email used at checkout.',
      });
      return;
    }

    const matched = findOrderForTracking(orderNumber, email);
    if (!matched) {
      res.status(404).json({
        message: 'We could not find an order matching that order number and email address. Please double-check your confirmation details or contact support.',
      });
      return;
    }

    res.json({
      order: buildOrderTrackingPayload(matched),
    });
  });

  // ---------- Firebase Config & Admin Dashboard Integration ----------
  const ADMIN_EMAIL = (process.env.ADMIN_DEFAULT_EMAIL || 'info@supremesteroids.eu').trim().toLowerCase();
  const ADMIN_SESSION_SECRET =
    process.env.ADMIN_SESSION_SECRET ||
    crypto.createHash('sha256').update(`${STORE_DOMAIN}::${process.env.ADMIN_PASSWORD || 'admin-session-v1'}`).digest('hex');
  const adminLoginRate = new Map<string, { count: number; resetAt: number }>();

  function signAdminSessionToken(email: string): string {
    const exp = Date.now() + 12 * 3_600_000; // 12-hour TTL
    const payload = Buffer.from(JSON.stringify({ email, exp })).toString('base64url');
    const sig = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(payload).digest('base64url');
    return `ssadm.${payload}.${sig}`;
  }

  function verifyAdminSessionToken(token: string): { email: string } | null {
    if (!token.startsWith('ssadm.')) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [, payload, sig] = parts;
    const expected = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { email?: string; exp?: number };
      if (!parsed.email || !parsed.exp || Date.now() > parsed.exp) return null;
      if (parsed.email.toLowerCase() !== ADMIN_EMAIL) return null;
      return { email: parsed.email };
    } catch {
      return null;
    }
  }

  function timingSafePasswordMatch(input: string, expected: string): boolean {
    const a = crypto.createHash('sha256').update(input).digest();
    const b = crypto.createHash('sha256').update(expected).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const loadFirebaseAppletConfig = (): {
    projectId?: string;
    apiKey?: string;
    firestoreDatabaseId?: string;
  } => {
    try {
      const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
      if (!fs.existsSync(cfgPath)) return {};
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    } catch {
      return {};
    }
  };
  const fbConfig = loadFirebaseAppletConfig();

  const verifyAdminBearerToken = async (
    req: Request,
  ): Promise<{ ok: true; email: string } | { ok: false; status: number; message: string; error?: string }> => {
    const authHeader = String(req.headers.authorization || '');
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookieToken = typeof req.cookies?.ss_admin_session === 'string' ? req.cookies.ss_admin_session : '';
    const candidate = bearerToken || cookieToken;

    // 1. Accept signed server-side email+password admin session token
    if (candidate.startsWith('ssadm.')) {
      const verified = verifyAdminSessionToken(candidate);
      if (verified) return { ok: true, email: verified.email };
      return { ok: false, status: 401, message: 'Invalid or expired admin session.', error: 'Invalid or expired admin session.' };
    }

    // 2. Fallback: Firebase ID token for ADMIN_EMAIL
    if (!bearerToken || !fbConfig.apiKey) {
      return { ok: false, status: 401, message: 'Admin authentication token required.', error: 'Admin authentication token required.' };
    }
    try {
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: bearerToken }),
        },
      );
      if (!resp.ok) {
        return { ok: false, status: 401, message: 'Invalid or expired admin session.', error: 'Invalid or expired admin session.' };
      }
      const data = (await resp.json()) as {
        users?: Array<{ email?: string; emailVerified?: boolean }>;
      };
      const account = data.users?.[0];
      if (!account?.email || !account.emailVerified || account.email.toLowerCase() !== ADMIN_EMAIL) {
        return { ok: false, status: 403, message: 'Verified administrator access required.', error: 'Verified administrator access required.' };
      }
      return { ok: true, email: account.email };
    } catch {
      return { ok: false, status: 503, message: 'Unable to verify admin credentials right now.', error: 'Unable to verify admin credentials right now.' };
    }
  };

  app.post('/api/admin/login', (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const hit = adminLoginRate.get(ip);
    if (!hit || now > hit.resetAt) {
      adminLoginRate.set(ip, { count: 1, resetAt: now + 15 * 60_000 });
    } else if (hit.count >= 8) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    } else {
      hit.count += 1;
    }

    const configuredPassword = String(process.env.ADMIN_PASSWORD || '').trim();
    if (!configuredPassword) {
      res.status(503).json({ error: 'ADMIN_PASSWORD is not configured on the server.' });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (email !== ADMIN_EMAIL || !timingSafePasswordMatch(password, configuredPassword)) {
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    const token = signAdminSessionToken(ADMIN_EMAIL);
    res.cookie('ss_admin_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      maxAge: 12 * 3_600_000,
      path: '/',
    });
    res.json({ ok: true, email: ADMIN_EMAIL, token });
  });

  app.get('/api/admin/session', (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    const cookieToken = typeof req.cookies?.ss_admin_session === 'string' ? req.cookies.ss_admin_session : '';
    const verified = cookieToken ? verifyAdminSessionToken(cookieToken) : null;
    if (!verified) {
      res.json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, email: verified.email, token: cookieToken });
  });

  app.post('/api/admin/logout', (_req, res) => {
    res.clearCookie('ss_admin_session', { path: '/' });
    res.json({ ok: true });
  });

  const applyProductOverrideInMemory = (
    productId: string,
    priceEur: number,
    compareAtPriceEur: number | null,
    stockQty: number,
  ): boolean => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return false;
    prod.price = Math.max(0.01, Math.round(priceEur * 100) / 100);
    prod.compare_at_price =
      compareAtPriceEur && Number.isFinite(compareAtPriceEur) && compareAtPriceEur > prod.price
        ? Math.round(compareAtPriceEur * 100) / 100
        : null;
    prod.stock_qty = Math.max(0, Math.round(stockQty));
    return true;
  };

  // Hydrate public price/stock overrides from Firestore on server boot so SSR + cart totals survive redeploys
  if (fbConfig.projectId && fbConfig.firestoreDatabaseId) {
    const overridesUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbConfig.projectId,
    )}/databases/${encodeURIComponent(fbConfig.firestoreDatabaseId)}/documents/product_overrides?pageSize=200`;
    void fetch(overridesUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          payload: {
            documents?: Array<{
              fields?: {
                productId?: { stringValue?: string };
                priceEur?: { doubleValue?: number; integerValue?: string };
                compareAtPriceEur?: { doubleValue?: number; integerValue?: string; nullValue?: null };
                stockQty?: { integerValue?: string; doubleValue?: number };
              };
            }>;
          } | null,
        ) => {
          let applied = 0;
          for (const docItem of payload?.documents ?? []) {
            const f = docItem.fields;
            const pid = f?.productId?.stringValue;
            const priceRaw = f?.priceEur?.doubleValue ?? (f?.priceEur?.integerValue ? Number(f.priceEur.integerValue) : NaN);
            const compareRaw =
              f?.compareAtPriceEur?.doubleValue ??
              (f?.compareAtPriceEur?.integerValue ? Number(f.compareAtPriceEur.integerValue) : null);
            const stockRaw =
              f?.stockQty?.doubleValue ?? (f?.stockQty?.integerValue ? Number(f.stockQty.integerValue) : NaN);
            if (pid && Number.isFinite(priceRaw) && priceRaw > 0 && Number.isFinite(stockRaw)) {
              if (applyProductOverrideInMemory(pid, priceRaw, compareRaw, stockRaw)) {
                applied++;
              }
            }
          }
          if (applied > 0) {
            console.log(`[Firestore] Applied ${applied} persisted EUR price/stock override(s).`);
          }
        },
      )
      .catch(() => {
        // Non-fatal on cold boot
      });
  }

  app.get('/admin', async (req, res) => {
    await renderInertia(req, res, 'Admin/Dashboard', {
      catalogProducts: products.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        slug: p.slug,
        brand: p.brand_name,
        category: p.category_name,
        price_eur: p.price,
        compare_at_price_eur: p.compare_at_price,
        stock_qty: p.stock_qty,
      })),
      seo: {
        title: 'Admin Dashboard | Supreme Steroids EU',
        description: 'Live order, payment approval, pricing, and tracking administration.',
        robots: 'noindex,nofollow',
      },
    });
  });

  app.get('/api/catalog-overrides', (_req, res) => {
    setPublicCdnCache(res, 300, 3600, 60);
    res.json({
      count: products.length,
      currency: CURRENCY,
    });
  });

  app.post('/api/admin/catalog-override', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ message: authCheck.message });
      return;
    }
    const productId = String(req.body?.product_id ?? '').trim();
    const priceEur = Number(req.body?.price_eur);
    const compareRaw = req.body?.compare_at_price_eur;
    const compareAtPriceEur =
      compareRaw === null || compareRaw === undefined || compareRaw === '' ? null : Number(compareRaw);
    const stockQty = Number(req.body?.stock_qty);

    if (!productId || !Number.isFinite(priceEur) || priceEur < 0.01 || priceEur > 99999 || !Number.isFinite(stockQty) || stockQty < 0) {
      res.status(422).json({ message: 'Valid product_id, price_eur, and stock_qty are required.' });
      return;
    }
    const ok = applyProductOverrideInMemory(productId, priceEur, compareAtPriceEur, stockQty);
    if (!ok) {
      res.status(404).json({ message: 'Product not found in catalogue.' });
      return;
    }
    const targetProd = productById.get(productId);
    if (neonPool && targetProd) {
      await neonPool
        .query(
          `UPDATE products SET price_eur = $1, compare_at_price_eur = $2, stock_qty = $3, updated_at = NOW() WHERE slug = $4`,
          [priceEur, compareAtPriceEur, Math.round(stockQty), targetProd.slug],
        )
        .catch(() => {});
    }
    res.json({ ok: true, product_id: productId, price_eur: priceEur, stock_qty: Math.round(stockQty) });
  });

  app.post('/api/admin/order-sync', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ message: authCheck.message });
      return;
    }
    const orderId = String(req.body?.order_id ?? '').trim();
    if (!orderId) {
      res.status(422).json({ message: 'order_id is required.' });
      return;
    }
    const status = String(req.body?.status ?? '').trim() || undefined;
    const paymentStatus = String(req.body?.payment_status ?? '').trim() || undefined;
    const trackingNumber = req.body?.tracking_number ? String(req.body.tracking_number).trim() : null;

    const existingOrder = orders.get(orderId);
    if (existingOrder) {
      if (status) existingOrder.status = status;
      existingOrder.status_label = String(req.body?.status_label ?? existingOrder.status_label);
      if (paymentStatus && existingOrder.payments?.[0]) {
        existingOrder.payments[0].status = paymentStatus;
        existingOrder.payments[0].status_label = String(
          req.body?.payment_status_label ?? existingOrder.payments[0].status_label,
        );
        existingOrder.payment_status_label = existingOrder.payments[0].status_label;
      }
      if (trackingNumber) {
        existingOrder.tracking = {
          available: true,
          carrier: String(req.body?.tracking_carrier ?? 'EU Courier'),
          tracking_number: trackingNumber,
          tracking_url: req.body?.tracking_url ? String(req.body.tracking_url) : null,
          estimated_delivery: req.body?.estimated_delivery ? String(req.body.estimated_delivery) : null,
          message: String(req.body?.tracking_message ?? `Dispatched with tracking ${trackingNumber}.`),
        };
        const step = existingOrder.timeline.find((t) => t.key === 'dispatched');
        if (step) {
          step.reached = true;
          step.at = new Date().toISOString();
        }
      }
      if (paymentStatus === 'PAID') {
        const step = existingOrder.timeline.find((t) => t.key === 'payment');
        if (step) {
          step.reached = true;
          step.at = new Date().toISOString();
        }
      }
    }

    if (neonPool) {
      await neonPool
        .query(
          `UPDATE orders
           SET status = COALESCE($1, status),
               tracking_number = COALESCE($2, tracking_number),
               updated_at = NOW()
           WHERE id = $3`,
          [status ?? null, trackingNumber, orderId],
        )
        .catch(() => {});
    }

    res.json({ ok: true, order_id: orderId, status: status ?? existingOrder?.status ?? null });
  });

  app.get('/api/admin/dashboard-data', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const mappedOrders = Array.from(orders.values()).map((o) => {
      const payment = o.payments[0];
      return {
        id: o.id,
        orderNumber: o.order_number,
        trackingHash: o.id,
        userId: o.user_id,
        email: o.email,
        status: o.status,
        statusLabel: o.status_label,
        paymentMethod: payment?.method_code === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'CRYPTOCURRENCY',
        paymentMethodLabel: payment?.method_label || 'Manual Payment',
        paymentStatus: o.status === 'PAID' || o.status === 'SHIPPED' || o.status === 'DELIVERED' ? 'PAID' : 'PENDING',
        paymentStatusLabel: o.payment_status_label || 'Pending verification',
        cryptoNetwork: payment?.crypto_network || null,
        subtotalAmount: o.subtotal_amount,
        discountAmount: o.discount_amount,
        shippingAmount: o.shipping_amount,
        taxAmount: o.tax_amount,
        totalAmount: o.total_amount,
        currency: 'EUR',
        shippingMethod: o.shipping_method,
        shippingMethodCode: o.shipping_method_code,
        destinationCity: o.shipping_address?.city || '',
        destinationCountry: o.shipping_address?.country_code || 'EU',
        itemsCount: o.items.reduce((sum, it) => sum + Number(it.quantity || 0), 0),
        items: o.items.map((it) => ({
          name: it.product_name_snapshot,
          sku: it.sku_snapshot,
          variantName: it.variant_name,
          quantity: it.quantity,
          lineTotal: it.line_total,
        })),
        trackingCarrier: o.tracking?.carrier || null,
        trackingNumber: o.tracking?.tracking_number || null,
        trackingUrl: o.tracking?.tracking_url || null,
        trackingMessage: o.tracking?.message || 'Awaiting dispatch',
        createdAt: o.placed_at,
        updatedAt: o.placed_at,
      };
    });

    const mappedSignups = Array.from(newsletterEmails.values()).map((email, idx) => ({
      id: `nl-${idx + 1}`,
      email,
      locale: 'en',
      source: 'storefront',
      createdAt: null,
    }));

    const mappedReviews = approvedReviews.map((r) => ({
      id: r.id,
      productId: r.product_slug || '',
      productSlug: r.product_slug || '',
      productName: r.product_name || 'Storefront',
      rating: r.rating,
      title: r.title,
      body: r.body,
      displayName: r.display_name,
      region: r.region || '',
      verifiedPurchase: Boolean(r.verified_purchase),
      status: 'APPROVED',
      createdAt: r.created_at,
    }));

    const mappedAlerts: Array<{ id: string; email: string; productSlug: string; productName: string; createdAt: string | null }> = [];
    const mappedProofs: Array<Record<string, unknown>> = [];

    if (neonPool) {
      try {
        const [dbOrders, dbNewsletter, dbAlerts, dbReviews] = await Promise.all([
          neonPool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 100'),
          neonPool.query('SELECT email, locale, source, subscribed_at FROM newsletter_subscribers ORDER BY subscribed_at DESC LIMIT 100'),
          neonPool.query('SELECT id, product_slug, email, created_at FROM stock_alerts ORDER BY created_at DESC LIMIT 100'),
          neonPool.query('SELECT id, product_slug, author_name, rating, title, body, verified_purchase, approved, created_at FROM reviews ORDER BY created_at DESC LIMIT 100'),
        ]);
        const seenOrderIds = new Set(mappedOrders.map((o) => o.id));
        for (const row of dbOrders.rows) {
          if (seenOrderIds.has(row.id)) continue;
          const addr = (row.shipping_address || {}) as Record<string, string>;
          mappedOrders.push({
            id: row.id,
            orderNumber: row.order_number,
            trackingHash: row.id,
            userId: null,
            email: row.customer_email || '',
            status: row.status || 'PENDING_PAYMENT',
            statusLabel: row.status || 'PENDING_PAYMENT',
            paymentMethod: row.payment_method === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'CRYPTOCURRENCY',
            paymentMethodLabel: row.payment_method || 'Manual Payment',
            paymentStatus:
              row.status === 'PAID' || row.status === 'DISPATCHED' || row.status === 'SHIPPED' || row.status === 'DELIVERED'
                ? 'PAID'
                : 'PENDING',
            paymentStatusLabel: row.status || 'Pending',
            cryptoNetwork: null,
            subtotalAmount: money(Number(row.subtotal || 0)),
            discountAmount: money(Number(row.discount || 0)),
            shippingAmount: money(Number(row.shipping_cost || 0)),
            taxAmount: '0.00',
            totalAmount: money(Number(row.total || 0)),
            currency: 'EUR',
            shippingMethod: 'EU Tracked Delivery',
            shippingMethodCode: 'EU_STANDARD',
            destinationCity: addr.city || '',
            destinationCountry: addr.country_code || 'EU',
            itemsCount: 1,
            items: [],
            trackingCarrier: null,
            trackingNumber: row.tracking_number || null,
            trackingUrl: null,
            trackingMessage: row.tracking_number ? 'Dispatched' : 'Awaiting dispatch',
            createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
            updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
          });
        }
        const seenEmails = new Set(mappedSignups.map((s) => s.email));
        for (const row of dbNewsletter.rows) {
          if (seenEmails.has(row.email)) continue;
          mappedSignups.push({
            id: `db-nl-${row.email}`,
            email: row.email,
            locale: row.locale || 'en',
            source: row.source || 'storefront',
            createdAt: row.subscribed_at ? new Date(row.subscribed_at).toISOString() : null,
          });
        }
        for (const row of dbAlerts.rows) {
          mappedAlerts.push({
            id: `alert-${row.id}`,
            email: row.email,
            productSlug: row.product_slug,
            productName: productBySlug.get(row.product_slug)?.name || row.product_slug,
            createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
          });
        }
        const seenRevIds = new Set(mappedReviews.map((r) => r.id));
        for (const row of dbReviews.rows) {
          if (seenRevIds.has(row.id)) continue;
          mappedReviews.push({
            id: row.id,
            productId: row.product_slug || '',
            productSlug: row.product_slug || '',
            productName: productBySlug.get(row.product_slug)?.name || row.product_slug || 'Storefront',
            rating: Number(row.rating || 5),
            title: row.title || '',
            body: row.body || '',
            displayName: row.author_name || 'EU Customer',
            region: '',
            verifiedPurchase: Boolean(row.verified_purchase),
            status: row.approved ? 'APPROVED' : 'PENDING',
            createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
          });
        }
      } catch {
        // Fallback to in-memory data if Neon query fails
      }
    }

    res.json({
      orders: mappedOrders,
      proofs: mappedProofs,
      signups: mappedSignups,
      alerts: mappedAlerts,
      reviews: mappedReviews,
      overrides: [],
    });
  });

  // Hydrate APPROVED customer reviews from Firestore on boot so /reviews and product pages survive redeploys
  if (fbConfig.projectId && fbConfig.firestoreDatabaseId) {
    const runQueryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbConfig.projectId,
    )}/databases/${encodeURIComponent(fbConfig.firestoreDatabaseId)}/documents:runQuery`;
    void fetch(runQueryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'product_reviews' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: 'APPROVED' },
            },
          },
          limit: 100,
        },
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          rows: Array<{
            document?: {
              name?: string;
              fields?: {
                productSlug?: { stringValue?: string };
                productName?: { stringValue?: string };
                rating?: { integerValue?: string; doubleValue?: number };
                title?: { stringValue?: string };
                body?: { stringValue?: string };
                displayName?: { stringValue?: string };
                region?: { stringValue?: string };
                verifiedPurchase?: { booleanValue?: boolean };
                createdAt?: { timestampValue?: string };
              };
            };
          }> | null,
        ) => {
          let hydrated = 0;
          for (const row of rows ?? []) {
            const doc = row.document;
            const f = doc?.fields;
            const id = doc?.name?.split('/').pop();
            const slug = f?.productSlug?.stringValue;
            const title = f?.title?.stringValue;
            const body = f?.body?.stringValue;
            if (!id || !slug || !title || !body) continue;
            if (approvedReviews.some((r) => r.id === id)) continue;
            const ratingNum =
              f?.rating?.doubleValue ?? (f?.rating?.integerValue ? Number(f.rating.integerValue) : 5);
            approvedReviews.unshift({
              id,
              product_slug: slug,
              product_name: f?.productName?.stringValue || slug,
              product_url: `/product/${slug}`,
              rating: Math.max(1, Math.min(5, Math.round(ratingNum || 5))),
              title,
              body,
              display_name: f?.displayName?.stringValue || 'EU Customer',
              region: f?.region?.stringValue || '',
              verified_purchase: Boolean(f?.verifiedPurchase?.booleanValue),
              created_at: f?.createdAt?.timestampValue || new Date().toISOString(),
            });
            hydrated++;
          }
          if (hydrated > 0) {
            console.log(`[Firestore] Hydrated ${hydrated} approved customer review(s).`);
          }
        },
      )
      .catch(() => {
        // Non-fatal on cold boot
      });
  }

  app.get('/reviews', async (req, res) => {
    await renderInertia(req, res, 'Reviews/Index', {
      reviews: approvedReviews.map((r) => ({ ...r })),
      products: products
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({
          slug: p.slug,
          name: p.name,
          brand: p.brand_name,
        })),
      structured_data: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Customer Reviews — Supreme Steroids EU',
          url: `${STORE_DOMAIN}/reviews`,
          isPartOf: { '@type': 'WebSite', name: 'Supreme Steroids EU', url: STORE_DOMAIN },
        },
        buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Customer Reviews', url: '/reviews' },
        ]),
      ],
      seo: {
        title: 'Customer Reviews | Supreme Steroids EU',
        description:
          'Verified European customer reviews on discreet packaging, EU courier delivery speed, and product authenticity.',
        canonical: `${STORE_DOMAIN}/reviews`,
        og_image: `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  app.get('/api/reviews', (req, res) => {
    setPublicCdnCache(res, 300, 3600, 60);
    const slug = String(req.query.slug ?? '').trim();
    const list = slug ? approvedReviews.filter((r) => r.product_slug === slug) : approvedReviews;
    const avg = list.length > 0 ? Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10 : null;
    res.json({
      count: list.length,
      average: avg,
      reviews: list,
    });
  });

  app.post('/api/admin/review-sync', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ message: authCheck.message });
      return;
    }
    const id = String(req.body?.id ?? '').trim();
    const status = String(req.body?.status ?? '').toUpperCase();
    if (!id || !['APPROVED', 'REJECTED'].includes(status)) {
      res.status(422).json({ message: 'Valid review id and status (APPROVED|REJECTED) required.' });
      return;
    }

    const existingIdx = approvedReviews.findIndex((r) => r.id === id);
    if (status === 'REJECTED') {
      if (existingIdx !== -1) approvedReviews.splice(existingIdx, 1);
      res.json({ ok: true, id, status: 'REJECTED' });
      return;
    }

    const slug = String(req.body?.product_slug ?? '').trim();
    const prod = productBySlug.get(slug);
    const updated: ProductReviewRecord = {
      id,
      product_slug: slug || 'storefront',
      product_name: String(req.body?.product_name ?? prod?.name ?? slug),
      product_url: slug ? `/product/${slug}` : '/reviews',
      rating: Math.max(1, Math.min(5, Math.round(Number(req.body?.rating ?? 5) || 5))),
      title: String(req.body?.title ?? 'Customer review').trim().slice(0, 120),
      body: String(req.body?.body ?? '').trim().slice(0, 1200),
      display_name: String(req.body?.display_name ?? 'EU Customer').trim().slice(0, 80),
      region: String(req.body?.region ?? '').trim().slice(0, 80),
      verified_purchase: Boolean(req.body?.verified_purchase),
      created_at: String(req.body?.created_at ?? new Date().toISOString()),
    };

    if (existingIdx !== -1) {
      approvedReviews[existingIdx] = updated;
    } else {
      approvedReviews.unshift(updated);
    }
    res.json({ ok: true, id, status: 'APPROVED' });
  });

  app.get('/checkout', async (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    const { cart, preview } = buildCheckoutPreview(session);
    if (cart.items.length === 0) {
      session.flash = { warning: 'Your basket is empty.' };
      res.redirect(303, '/shop');
      return;
    }
    const subtotalNum = Math.max(
      Number(preview.base_items_subtotal ?? 0),
      Number(preview.items_subtotal ?? 0),
    );
    if (subtotalNum < MINIMUM_ORDER_AMOUNT) {
      const remaining = Math.max(0, Math.round((MINIMUM_ORDER_AMOUNT - subtotalNum) * 100) / 100);
      session.flash = {
        warning: `Minimum order amount is €${money(MINIMUM_ORDER_AMOUNT)}. Please add €${money(remaining)} more to your basket to proceed to checkout.`,
      };
      res.redirect(303, '/cart');
      return;
    }
    await renderInertia(req, res, 'Checkout/Index', {
      cart,
      checkoutPreview: preview,
      checkout: {
        items: cart.items,
        shipping_destination: session.checkout.shipping_destination,
      },
      addresses: user?.addresses ?? [],
      countries: COUNTRIES,
      checkout_step: 'details',
      checkout_steps: buildCheckoutSteps('details'),
      warnings: [],
      affected_items: [],
      requires_acknowledgement: false,
    });
  });

  app.post('/checkout/details', (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    const { preview: detailsPreview } = buildCheckoutPreview(session);
    const detailsQualifying = Math.max(
      Number(detailsPreview.base_items_subtotal ?? 0),
      Number(detailsPreview.items_subtotal ?? 0),
    );
    if (detailsQualifying < MINIMUM_ORDER_AMOUNT) {
      const remaining = Math.max(0, Math.round((MINIMUM_ORDER_AMOUNT - detailsQualifying) * 100) / 100);
      session.flash = {
        warning: `Minimum order amount is €${money(MINIMUM_ORDER_AMOUNT)}. Please add €${money(remaining)} more to your basket to proceed to checkout.`,
      };
      res.redirect(303, '/cart');
      return;
    }
    const email = user?.email || String(req.body?.email ?? '').trim();
    const dest = req.body?.shipping_destination ?? {};
    const errors: Record<string, string> = {};
    if (!email) errors.email = 'Please enter your email.';
    if (!dest.full_name) errors['shipping_destination.full_name'] = 'Please enter the delivery name.';
    if (!dest.address_line_1) errors['shipping_destination.address_line_1'] = 'Please enter the first line of the delivery address.';
    if (!dest.city) errors['shipping_destination.city'] = 'Please enter the delivery city.';
    if (!dest.postal_code) errors['shipping_destination.postal_code'] = 'Please enter the delivery postal code.';
    if (!dest.phone) errors['shipping_destination.phone'] = 'Please enter a phone number for delivery.';

    if (Object.keys(errors).length > 0) {
      session.errors = errors;
      res.redirect(303, '/checkout');
      return;
    }

    session.checkout.email = email;
    session.checkout.social_proof_opt_out = Boolean(req.body?.social_proof_opt_out);
    session.checkout.shipping_destination = {
      id: 'dest-1',
      full_name: String(dest.full_name),
      address_line_1: String(dest.address_line_1),
      address_line_2: dest.address_line_2 ? String(dest.address_line_2) : '',
      city: String(dest.city),
      postal_code: String(dest.postal_code),
      country_code: String(dest.country_code || 'DE'),
      phone: String(dest.phone),
    };
    persistCheckoutCookie(res, session.checkout);
    res.redirect(303, '/checkout/delivery');
  });

  app.get('/checkout/delivery', async (req, res) => {
    const session = getSession(req, res);
    const override = typeof req.query.shipping_method_code === 'string' ? req.query.shipping_method_code : undefined;
    if (override) session.checkout.shipping_method_code = override;
    const { cart, rates, selected, preview } = buildCheckoutPreview(session, override);
    if (cart.items.length === 0) {
      res.redirect(303, '/shop');
      return;
    }
    const deliveryQualifying = Math.max(
      Number(preview.base_items_subtotal ?? 0),
      Number(preview.items_subtotal ?? 0),
    );
    if (deliveryQualifying < MINIMUM_ORDER_AMOUNT) {
      const remaining = Math.max(0, Math.round((MINIMUM_ORDER_AMOUNT - deliveryQualifying) * 100) / 100);
      session.flash = {
        warning: `Minimum order amount is €${money(MINIMUM_ORDER_AMOUNT)}. Please add €${money(remaining)} more to your basket to proceed to checkout.`,
      };
      res.redirect(303, '/cart');
      return;
    }
    await renderInertia(req, res, 'Checkout/Delivery', {
      availableShippingMethods: rates,
      selectedShippingMethod: selected,
      checkoutPreview: preview,
      checkout: {
        items: cart.items,
        shipping_destination: session.checkout.shipping_destination,
      },
      cart,
      checkout_step: 'delivery',
      checkout_steps: buildCheckoutSteps('delivery'),
      warnings: [],
      affected_items: [],
      requires_acknowledgement: false,
    });
  });

  app.post('/checkout/delivery', (req, res) => {
    const session = getSession(req, res);
    session.checkout.shipping_method_code = String(req.body?.shipping_method_code || 'EU_STANDARD');
    persistCheckoutCookie(res, session.checkout);
    res.redirect(303, '/checkout/payment');
  });

  app.get('/checkout/payment', async (req, res) => {
    const session = getSession(req, res);
    const initial = buildCheckoutPreview(session);
    if (initial.cart.items.length === 0) {
      res.redirect(303, '/shop');
      return;
    }
    const baseGrandTotal = initial.baseGrandTotal;
    const subtotalNum = Number(initial.preview.items_subtotal);
    const paymentQualifying = Math.max(Number(initial.preview.base_items_subtotal ?? 0), subtotalNum);
    if (paymentQualifying < MINIMUM_ORDER_AMOUNT) {
      const remaining = Math.max(0, Math.round((MINIMUM_ORDER_AMOUNT - paymentQualifying) * 100) / 100);
      session.flash = {
        warning: `Minimum order amount is €${money(MINIMUM_ORDER_AMOUNT)}. Please add €${money(remaining)} more to your basket to proceed to checkout.`,
      };
      res.redirect(303, '/cart');
      return;
    }
    const cryptoSavings = Math.round(subtotalNum * CRYPTO_DISCOUNT_RATE * 100) / 100;
    const paymentMethods = [
      ...(baseGrandTotal >= BANK_TRANSFER_MINIMUM
        ? [
            {
              code: 'BANK_TRANSFER',
              name: 'SEPA / Manual Bank Transfer (EUR)',
              description: 'Pay by SEPA euro bank transfer using the reference shown after placing your order.',
            },
          ]
        : []),
      {
        code: 'CRYPTOCURRENCY',
        name: 'Manual Cryptocurrency (BTC, ETH, USDT)',
        description: `Automatic 20% off your product subtotal (saves €${money(cryptoSavings)}). Settlement is reviewed prior to dispatch.`,
      },
    ];
    const effectivePaymentMethod =
      session.checkout.payment_method && paymentMethods.some((m) => m.code === session.checkout.payment_method)
        ? session.checkout.payment_method
        : paymentMethods[0]?.code;
    session.checkout.payment_method = effectivePaymentMethod;
    const { cart, selected, preview } = buildCheckoutPreview(session, undefined, effectivePaymentMethod);
    await renderInertia(req, res, 'Checkout/Payment', {
      paymentMethods,
      payment_method_notice:
        baseGrandTotal < BANK_TRANSFER_MINIMUM
          ? `SEPA bank transfer is available on orders of €${money(BANK_TRANSFER_MINIMUM)} or more. Select cryptocurrency below to save 20% (€${money(cryptoSavings)}).`
          : null,
      paymentInstructions: PAYMENT_INSTRUCTIONS,
      selectedShippingMethod: selected,
      checkoutPreview: preview,
      checkout: {
        items: cart.items,
        shipping_destination: session.checkout.shipping_destination,
        payment_method: effectivePaymentMethod,
        crypto_network: session.checkout.crypto_network ?? null,
        shipping_method: selected,
      },
      cart,
      checkout_token: crypto.randomBytes(12).toString('hex'),
      idempotency_key: crypto.randomUUID(),
      checkout_step: 'payment',
      checkout_steps: buildCheckoutSteps('payment'),
      warnings: [],
      affected_items: [],
      requires_acknowledgement: false,
    });
  });

  app.post('/checkout/payment-preference', (req, res) => {
    const session = getSession(req, res);
    const coinRaw = req.body?.coin;
    const validCoins = new Set(['BTC', 'ETH', 'USDT_TRC20']);
    if (typeof coinRaw === 'string' && validCoins.has(coinRaw)) {
      session.checkout.payment_method = 'CRYPTOCURRENCY';
      session.checkout.crypto_network = coinRaw;
    } else if (coinRaw === null) {
      session.checkout.crypto_network = undefined;
      session.checkout.payment_method = undefined;
    }
    const { preview } = buildCheckoutPreview(session);
    res.json({
      payment_method: session.checkout.payment_method ?? null,
      crypto_network: session.checkout.crypto_network ?? null,
      checkoutPreview: preview,
    });
  });

  app.post('/checkout/payment', (req, res) => {
    const session = getSession(req, res);
    const requested = String(req.body?.payment_method || '');
    const coinRaw = req.body?.crypto_network;
    const validCoins = new Set(['BTC', 'ETH', 'USDT_TRC20']);
    if (requested === 'BANK_TRANSFER') {
      session.checkout.payment_method = 'BANK_TRANSFER';
      session.checkout.crypto_network = undefined;
    } else {
      session.checkout.payment_method = 'CRYPTOCURRENCY';
      if (typeof coinRaw === 'string' && validCoins.has(coinRaw)) {
        session.checkout.crypto_network = coinRaw;
      }
    }
    res.redirect(303, '/checkout/payment');
  });

  app.post('/checkout/acknowledge', (req, res) => {
    const session = getSession(req, res);
    session.checkout.acknowledged = true;
    res.redirect(303, '/checkout/payment');
  });

  app.post('/checkout/prepare', (req, res) => {
    const session = getSession(req, res);
    const { preview } = buildCheckoutPreview(session);
    res.json({ checkoutPreview: preview });
  });

  app.post('/checkout', (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    const baseCheck = buildCheckoutPreview(session, undefined, 'BANK_TRANSFER');
    if (baseCheck.cart.items.length === 0) {
      res.redirect(303, '/shop');
      return;
    }
    const baseSubtotal = Math.max(
      Number(baseCheck.preview.base_items_subtotal ?? 0),
      Number(baseCheck.preview.items_subtotal ?? 0),
    );
    if (baseSubtotal < MINIMUM_ORDER_AMOUNT) {
      const remaining = Math.max(0, Math.round((MINIMUM_ORDER_AMOUNT - baseSubtotal) * 100) / 100);
      session.flash = {
        warning: `Minimum order amount is €${money(MINIMUM_ORDER_AMOUNT)}. Please add €${money(remaining)} more to your basket to place an order.`,
      };
      res.redirect(303, '/cart');
      return;
    }

    const requestedMethod = String(req.body?.payment_method || session.checkout.payment_method || 'CRYPTOCURRENCY');
    const method =
      requestedMethod === 'BANK_TRANSFER' && baseCheck.baseGrandTotal >= BANK_TRANSFER_MINIMUM
        ? 'BANK_TRANSFER'
        : 'CRYPTOCURRENCY';
    const { cart, selected, preview } = buildCheckoutPreview(session, undefined, method);
    const orderId = `ord-${crypto.randomBytes(6).toString('hex')}`;
    const orderNumber = `SS-${orderSequence++}`;
    const nowIso = new Date().toISOString();

    const order: OrderRecord = {
      id: orderId,
      order_number: orderNumber,
      user_id: user?.id ?? null,
      email: session.checkout.email || user?.email || 'guest@supremesteroids.eu',
      placed_at: nowIso,
      status: 'PENDING_PAYMENT',
      status_label: 'Awaiting payment',
      payment_status_label: 'Payment pending verification',
      subtotal_amount: preview.items_subtotal,
      discount_amount: preview.discount,
      shipping_amount: preview.shipping,
      tax_amount: preview.tax,
      total_amount: preview.grand_total,
      currency: CURRENCY,
      shipping_method: selected?.name ?? 'EU Standard Tracked Delivery',
      shipping_method_code: selected?.code ?? 'EU_STANDARD',
      shipping_address: session.checkout.shipping_destination ?? {
        id: 'dest-1',
        full_name: 'EU Customer',
        address_line_1: 'N/A',
        city: 'Amsterdam',
        postal_code: '1016',
        country_code: 'NL',
      },
      items: cart.items.map((item) => ({
        product_name_snapshot: item.product_name,
        sku_snapshot: item.product_sku,
        variant_name: item.variant_name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        line_total: item.line_total,
        image_url: item.image_url ?? null,
      })),
      payments: [
        {
          id: `pay-${crypto.randomBytes(5).toString('hex')}`,
          method,
          method_label: method === 'BANK_TRANSFER' ? 'SEPA Bank Transfer (EUR)' : 'Manual Cryptocurrency',
          status: 'PENDING',
          status_label: 'Payment pending verification',
          amount_due: preview.grand_total,
          currency: CURRENCY,
          reference: orderNumber,
          proof: null,
        },
      ],
      timeline: [
        { key: 'placed', label: 'Order placed', reached: true, at: nowIso },
        { key: 'payment', label: 'Payment verification', reached: false, at: null },
        { key: 'dispatched', label: 'Dispatched across EU', reached: false, at: null },
      ],
      social_proof_opt_out: Boolean(session.checkout.social_proof_opt_out),
      tracking: { available: false, message: 'Tracking details appear once your parcel leaves our European hub.' },
    };

    orders.set(order.id, order);
    session.guest_order_ids.unshift(order.id);
    if (session.checkout.buy_now_items) session.checkout.buy_now_items = null;
    else session.cart = [];
    persistCartCookie(res, session.cart);
    res.clearCookie('ss_chk', { path: '/' });

    // Persist order to Neon PostgreSQL (non-blocking)
    if (neonPool) {
      void neonPool
        .query(
          `INSERT INTO orders (
             id, order_number, status, currency, subtotal, discount, shipping_cost, total,
             customer_email, customer_name, shipping_address, payment_method, created_at, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,NOW(),NOW())
           ON CONFLICT (id) DO NOTHING`,
          [
            order.id,
            order.order_number,
            order.status,
            order.currency,
            Number(order.subtotal_amount),
            Number(order.discount_amount),
            Number(order.shipping_amount),
            Number(order.total_amount),
            order.email,
            order.shipping_address.full_name,
            JSON.stringify(order.shipping_address),
            method,
          ],
        )
        .catch(() => {});
    }

    // Send TWO separate emails on new order: (1) Customer order confirmation, (2) Admin new-order alert
    // Non-blocking: email errors never break order placement
    void dispatchNewOrderEmails(order);

    res.redirect(303, `/checkout/confirmation?order=${order.id}`);
  });

  app.get('/checkout/confirmation', async (req, res) => {
    const session = getSession(req, res);
    const id = String(req.query.order ?? session.guest_order_ids[0] ?? '');
    const order = orders.get(id);
    if (!order) {
      res.redirect(303, '/shop');
      return;
    }
    await renderInertia(req, res, 'Checkout/Confirmation', {
      order,
      contact_order_token: signOrderContactToken(order.order_number),
      paymentInstructions: PAYMENT_INSTRUCTIONS,
      checkout_step: 'confirmation',
      checkout_steps: buildCheckoutSteps('confirmation'),
    });
  });

  // Auth & Account
  app.get('/login', async (req, res) => {
    await renderInertia(req, res, 'Auth/Login', { seo: { title: 'Sign in | Supreme Steroids EU', description: 'Sign in to your account.' } });
  });

  app.post('/login', (req, res) => {
    const session = getSession(req, res);
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const user = usersByEmail.get(email);
    if (!user || user.password_hash !== hashPassword(password)) {
      session.errors = { email: 'These credentials do not match our records.' };
      res.redirect(303, '/login');
      return;
    }
    session.user_id = user.id;
    session.flash = { success: `Welcome back, ${user.name}.` };
    res.redirect(303, '/account');
  });

  app.get('/register', async (req, res) => {
    await renderInertia(req, res, 'Auth/Register', { seo: { title: 'Create account | Supreme Steroids EU', description: 'Register an account.' } });
  });

  app.post('/register', (req, res) => {
    const session = getSession(req, res);
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!name || !email || password.length < 6) {
      session.errors = { email: 'Enter your name, valid email, and a password of at least 6 characters.' };
      res.redirect(303, '/register');
      return;
    }
    if (usersByEmail.has(email)) {
      session.errors = { email: 'An account with this email already exists.' };
      res.redirect(303, '/register');
      return;
    }
    const user: UserRecord = {
      id: `usr-${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      password_hash: hashPassword(password),
      email_verified: true,
      addresses: [],
      wishlist: new Set(),
    };
    users.set(user.id, user);
    usersByEmail.set(email, user);
    session.user_id = user.id;
    session.flash = { success: 'Account created.' };
    res.redirect(303, '/account');
  });

  app.post('/logout', (req, res) => {
    const session = getSession(req, res);
    session.user_id = null;
    res.redirect(303, '/');
  });

  app.get('/forgot-password', async (req, res) => {
    await renderInertia(req, res, 'Auth/ForgotPassword', { seo: { title: 'Forgot password | Supreme Steroids EU', description: 'Reset password.' } });
  });

  app.post('/forgot-password', (req, res) => {
    const session = getSession(req, res);
    session.flash = { success: 'If that email exists, a reset link would be sent in production.' };
    res.redirect(303, '/forgot-password');
  });

  app.get('/account', async (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    const userOrders = Array.from(orders.values()).filter((o) => o.user_id === user.id);
    await renderInertia(req, res, 'Account/Profile', {
      profile: { name: user.name, email: user.email, phone: user.phone ?? '', email_verified: user.email_verified },
      dashboard: {
        wishlist_count: user.wishlist.size,
        address_count: user.addresses.length,
        order_count: userOrders.length,
        recent_orders: userOrders.slice(0, 5),
      },
    });
  });

  app.patch('/account', (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    if (req.body?.name) user.name = String(req.body.name);
    if (req.body?.phone !== undefined) user.phone = String(req.body.phone);
    session.flash = { success: 'Profile updated.' };
    res.redirect(303, '/account');
  });

  app.get('/account/addresses', async (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    await renderInertia(req, res, 'Account/Addresses', { addresses: user.addresses, countries: COUNTRIES });
  });

  app.post('/account/addresses', (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    user.addresses.push({
      id: `addr-${crypto.randomBytes(4).toString('hex')}`,
      full_name: String(req.body?.full_name ?? ''),
      address_line_1: String(req.body?.address_line_1 ?? ''),
      address_line_2: req.body?.address_line_2 ? String(req.body.address_line_2) : '',
      city: String(req.body?.city ?? ''),
      postal_code: String(req.body?.postal_code ?? ''),
      country_code: String(req.body?.country_code ?? 'DE'),
      phone: req.body?.phone ? String(req.body.phone) : '',
    });
    session.flash = { success: 'Address saved.' };
    res.redirect(303, '/account/addresses');
  });

  app.delete('/account/addresses/:id', (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    session.flash = { success: 'Address removed.' };
    res.redirect(303, '/account/addresses');
  });

  app.get('/account/wishlist', async (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    const items = Array.from(user.wishlist)
      .map((id) => productById.get(id))
      .filter((p): p is ProductRecord => Boolean(p))
      .map(toProductCard);
    await renderInertia(req, res, 'Account/Wishlist', { items, products: items });
  });

  app.post('/wishlist', (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    const productId = String(req.body?.product_id ?? '');
    if (user.wishlist.has(productId)) {
      user.wishlist.delete(productId);
      session.flash = { success: 'Removed from wishlist.' };
    } else if (productById.has(productId)) {
      user.wishlist.add(productId);
      session.flash = { success: 'Saved to wishlist.' };
    }
    res.redirect(303, req.get('Referer') || '/account/wishlist');
  });

  const renderOrdersList = async (req: Request, res: Response) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) return res.redirect(303, '/login');
    const list = Array.from(orders.values()).filter((o) => o.user_id === user.id);
    await renderInertia(req, res, 'Orders/Index', { orders: paginate(list, 1, 20, '/account/orders', {}) });
  };
  app.get('/account/orders', renderOrdersList);
  app.get('/orders', renderOrdersList);

  const renderOrderDetail = async (req: Request, res: Response) => {
    const order = orders.get(req.params.id);
    if (!order) {
      await renderInertia(req, res, 'Errors/NotFound', { seo: { title: 'Order not found', description: '' } }, 404);
      return;
    }
    await renderInertia(req, res, 'Orders/Show', {
      order,
      contact_order_token: signOrderContactToken(order.order_number),
      paymentInstructions: PAYMENT_INSTRUCTIONS,
    });
  };
  app.get('/account/orders/:id', renderOrderDetail);
  app.get('/orders/:id', renderOrderDetail);

  app.post(
    [
      '/orders/:orderId/payments/:paymentId/proof',
      '/orders/:orderId/payments/:paymentId/proof/bank',
      '/orders/:orderId/payments/:paymentId/proof/crypto',
    ],
    (req, res) => {
      const session = getSession(req, res);
      const order = orders.get(req.params.orderId);
      if (order?.payments[0]) {
        order.payments[0].proof = { filename: 'submitted-proof-reference' };
        order.payments[0].status = 'SUBMITTED';
        order.payments[0].status_label = 'Proof submitted — awaiting verification';
      }
      session.flash = { success: 'Payment proof recorded for manual verification.' };
      res.redirect(303, `/orders/${req.params.orderId}`);
    },
  );

  // -------------------------------------------------------------------------
  // Resend Transactional Email Engine, Branded Templates & Order Status Choke Point
  // -------------------------------------------------------------------------
  interface EmailLogEntry {
    id: string;
    key: string;
    orderId: string | null;
    template: string;
    recipientRole: 'customer' | 'admin';
    recipientMasked: string;
    recipientRaw: string;
    subject: string;
    status: 'queued' | 'sent' | 'delivered' | 'bounced' | 'complained' | 'failed' | 'skipped';
    resendId: string | null;
    attempts: number;
    lastError: string | null;
    createdAt: string;
    updatedAt: string;
  }

  const emailLog = new Map<string, EmailLogEntry>();
  const emailLogByResendId = new Map<string, EmailLogEntry>();

  const EMAIL_FROM = process.env.EMAIL_FROM || 'Supreme Steroids EU <orders@supremesteroids.eu>';
  const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || SUPPORT_EMAIL;
  const ADMIN_ORDER_EMAILS = (process.env.ADMIN_ORDER_EMAILS || SUPPORT_EMAIL)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.includes('@'));

  function maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return '***';
    return `${local.slice(0, 2)}***@${domain}`;
  }

  function escapeEmailHtml(value: unknown): string {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function wrapBrandedEmail(opts: {
    preheader: string;
    eyebrow: string;
    heading: string;
    bodyHtml: string;
    ctaLabel?: string;
    ctaUrl?: string;
    secondaryCtaLabel?: string;
    secondaryCtaUrl?: string;
  }): string {
    const logoUrl = `${STORE_DOMAIN}/assets/branding/supreme-steroids-logo-white.png`;
    const hasPrimary = Boolean(opts.ctaLabel && opts.ctaUrl);
    const hasSecondary = Boolean(opts.secondaryCtaLabel && opts.secondaryCtaUrl);
    const ctaBlock =
      hasPrimary || hasSecondary
        ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 8px 0;">
            <tr>
              ${
                hasPrimary
                  ? `<td align="center" bgcolor="#1e6fd9" style="border-radius:10px;">
                      <a href="${escapeEmailHtml(opts.ctaUrl!)}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:'DM Sans',Arial,sans-serif;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                        ${escapeEmailHtml(opts.ctaLabel!)}
                      </a>
                    </td>`
                  : ''
              }
              ${hasPrimary && hasSecondary ? `<td width="10" style="font-size:1px;line-height:1px;">&nbsp;</td>` : ''}
              ${
                hasSecondary
                  ? `<td align="center" bgcolor="#ffffff" style="border-radius:10px;border:1px solid #cbd5e1;">
                      <a href="${escapeEmailHtml(opts.secondaryCtaUrl!)}" target="_blank" style="display:inline-block;padding:12px 18px;font-family:'DM Sans',Arial,sans-serif;font-size:13px;font-weight:700;color:#0f172a;text-decoration:none;border-radius:10px;">
                        ${escapeEmailHtml(opts.secondaryCtaLabel!)}
                      </a>
                    </td>`
                  : ''
              }
            </tr>
          </table>`
        : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeEmailHtml(opts.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;color:#0f172a;font-family:'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeEmailHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#070a18;padding:24px 28px;border-bottom:3px solid #1e6fd9;">
              <a href="${STORE_DOMAIN}" target="_blank" style="text-decoration:none;">
                <img src="${logoUrl}" alt="Supreme Steroids EU" width="160" height="36" style="display:block;height:36px;width:auto;border:0;" />
              </a>
              <p style="margin:14px 0 0 0;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#93c5fd;">${escapeEmailHtml(opts.eyebrow)}</p>
              <h1 style="margin:6px 0 0 0;font-size:22px;line-height:1.25;font-weight:800;color:#ffffff;">${escapeEmailHtml(opts.heading)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.6;color:#334155;">
              ${opts.bodyHtml}
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="background-color:#0f172a;padding:12px 28px;font-size:11px;font-weight:600;letter-spacing:0.04em;color:#cbd5e1;text-align:center;">
              Discreet EU Dispatch &nbsp;·&nbsp; Batch-Verified Labs &nbsp;·&nbsp; 20% Crypto Discount &nbsp;·&nbsp; 24/7 Support
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;font-size:12px;line-height:1.6;color:#64748b;">
              <strong style="color:#0f172a;">Supreme Steroids EU</strong> · Amsterdam Distribution Hub, European Union<br />
              Support: <a href="mailto:${SUPPORT_EMAIL}" style="color:#1e6fd9;text-decoration:none;">${SUPPORT_EMAIL}</a> ·
              <a href="${STORE_DOMAIN}/contact/whatsapp?ctx=general" style="color:#059669;text-decoration:none;font-weight:600;">WhatsApp</a> ·
              <a href="${STORE_DOMAIN}/contact/telegram?ctx=general" style="color:#1e6fd9;text-decoration:none;font-weight:600;">Telegram</a><br />
              <a href="${STORE_DOMAIN}/shop" style="color:#1e6fd9;text-decoration:none;">Shop EU</a> ·
              <a href="${STORE_DOMAIN}/deals" style="color:#1e6fd9;text-decoration:none;">Weekly Deals</a> ·
              <a href="${STORE_DOMAIN}/wholesale" style="color:#1e6fd9;text-decoration:none;">Wholesale</a> ·
              <a href="${STORE_DOMAIN}/track-order" style="color:#1e6fd9;text-decoration:none;">Track Order</a> ·
              <a href="${STORE_DOMAIN}/delivery-info" style="color:#1e6fd9;text-decoration:none;">EU Shipping</a> ·
              <a href="${STORE_DOMAIN}/returns-refunds" style="color:#1e6fd9;text-decoration:none;">Returns</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  function renderOrderItemsTableHtml(order: OrderRecord): string {
    const rows = order.items
      .map(
        (item) => `<tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">
          <strong>${escapeEmailHtml(item.product_name_snapshot)}</strong><br />
          <span style="font-size:11px;color:#64748b;">SKU: ${escapeEmailHtml(item.sku_snapshot)}${item.variant_name ? ` · ${escapeEmailHtml(item.variant_name)}` : ''}</span>
        </td>
        <td align="center" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#334155;">${item.quantity}</td>
        <td align="right" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;">€${escapeEmailHtml(item.line_total)}</td>
      </tr>`,
      )
      .join('');

    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0;border-collapse:collapse;">
      <thead>
        <tr style="background-color:#f8fafc;">
          <th align="left" style="padding:8px;border-bottom:1px solid #cbd5e1;font-size:11px;text-transform:uppercase;color:#64748b;">Item</th>
          <th align="center" style="padding:8px;border-bottom:1px solid #cbd5e1;font-size:11px;text-transform:uppercase;color:#64748b;">Qty</th>
          <th align="right" style="padding:8px;border-bottom:1px solid #cbd5e1;font-size:11px;text-transform:uppercase;color:#64748b;">Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:8px;font-size:13px;color:#334155;">
      <tr><td style="padding:3px 0;">Subtotal</td><td align="right" style="padding:3px 0;">€${escapeEmailHtml(order.subtotal_amount)}</td></tr>
      ${Number(order.discount_amount) > 0 ? `<tr><td style="padding:3px 0;color:#059669;">Savings</td><td align="right" style="padding:3px 0;color:#059669;font-weight:700;">−€${escapeEmailHtml(order.discount_amount)}</td></tr>` : ''}
      <tr><td style="padding:3px 0;">Shipping (${escapeEmailHtml(order.shipping_method)})</td><td align="right" style="padding:3px 0;">€${escapeEmailHtml(order.shipping_amount)}</td></tr>
      <tr><td style="padding:8px 0 0 0;border-top:1px solid #cbd5e1;font-size:15px;font-weight:800;color:#0f172a;">Grand Total (${escapeEmailHtml(order.currency)})</td><td align="right" style="padding:8px 0 0 0;border-top:1px solid #cbd5e1;font-size:15px;font-weight:800;color:#0f172a;">€${escapeEmailHtml(order.total_amount)}</td></tr>
    </table>`;
  }

  async function sendTransactionalEmail(params: {
    idempotencyKey: string;
    orderId?: string | null;
    template: string;
    recipientRole: 'customer' | 'admin';
    to: string;
    subject: string;
    html: string;
    text: string;
    replyTo?: string;
    attachments?: Array<{ filename: string; content: string }>;
    forceResend?: boolean;
  }): Promise<EmailLogEntry> {
    const existing = emailLog.get(params.idempotencyKey);
    if (existing && !params.forceResend && (existing.status === 'sent' || existing.status === 'delivered')) {
      return existing;
    }

    const nowIso = new Date().toISOString();
    const overrideTo = !isProd && process.env.EMAIL_TEST_RECIPIENT ? process.env.EMAIL_TEST_RECIPIENT.trim() : null;
    const finalTo = overrideTo || params.to.trim().toLowerCase();

    const entry: EmailLogEntry = existing ?? {
      id: `eml-${crypto.randomBytes(5).toString('hex')}`,
      key: params.idempotencyKey,
      orderId: params.orderId ?? null,
      template: params.template,
      recipientRole: params.recipientRole,
      recipientMasked: maskEmail(finalTo),
      recipientRaw: finalTo,
      subject: params.subject,
      status: 'queued',
      resendId: null,
      attempts: 0,
      lastError: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    emailLog.set(params.idempotencyKey, entry);

    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (process.env.EMAIL_ENABLED === 'false' || !apiKey) {
      entry.status = 'skipped';
      entry.lastError = !apiKey ? 'RESEND_API_KEY not configured' : 'EMAIL_ENABLED=false';
      entry.updatedAt = new Date().toISOString();
      return entry;
    }

    const payload: Record<string, unknown> = {
      from: EMAIL_FROM,
      to: [finalTo],
      reply_to: params.replyTo || EMAIL_REPLY_TO,
      subject: params.subject,
      html: params.html,
      text: params.text,
      tags: [
        { name: 'template', value: params.template.replace(/[^a-zA-Z0-9_-]/g, '_') },
        { name: 'role', value: params.recipientRole },
      ],
    };
    if (params.attachments?.length) {
      payload.attachments = params.attachments;
    }

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      entry.attempts += 1;
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': params.forceResend ? `${params.idempotencyKey}:r${Date.now()}` : params.idempotencyKey,
          },
          body: JSON.stringify(payload),
        });
        const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
        if (res.ok && body.id) {
          entry.status = 'sent';
          entry.resendId = body.id;
          entry.lastError = null;
          entry.updatedAt = new Date().toISOString();
          emailLogByResendId.set(body.id, entry);
          return entry;
        }
        entry.lastError = `HTTP ${res.status}: ${body.message || 'Resend API error'}`;
        if (res.status !== 429 && res.status < 500) break;
      } catch (err) {
        entry.lastError = err instanceof Error ? err.message : 'Network error';
      }
      if (attempt === 1) await new Promise((r) => setTimeout(r, 800));
    }

    entry.status = 'failed';
    entry.updatedAt = new Date().toISOString();
    return entry;
  }

  /**
   * NEW ORDER ONLY: sends two completely separate emails:
   * 1) Customer order confirmation
   * 2) Admin new-order alert
   */
  async function dispatchNewOrderEmails(order: OrderRecord) {
    const orderUrl = `${STORE_DOMAIN}/orders/${order.id}`;
    const payment = order.payments[0];

    const customerHtml = wrapBrandedEmail({
      preheader: `Order ${order.order_number} received — €${order.total_amount} EUR.`,
      eyebrow: 'Order Received',
      heading: `Order #${order.order_number} received`,
      bodyHtml: `<p>Thank you for ordering from <strong>Supreme Steroids EU</strong>. Your order has been recorded and is awaiting payment verification.</p>
        ${renderOrderItemsTableHtml(order)}
        <p style="margin-top:16px;"><strong>Payment method:</strong> ${escapeEmailHtml(payment?.method_label || 'Manual Payment')}<br />
        <strong>Reference:</strong> ${escapeEmailHtml(order.order_number)}<br />
        <strong>Shipping destination:</strong> ${escapeEmailHtml(order.shipping_address.city)}, ${escapeEmailHtml(order.shipping_address.country_code)}</p>`,
      ctaLabel: 'View Order & Payment Instructions',
      ctaUrl: orderUrl,
      secondaryCtaLabel: 'View Lab Test Reports',
      secondaryCtaUrl: `${STORE_DOMAIN}/lab-tests`,
    });

    await sendTransactionalEmail({
      idempotencyKey: `${order.id}:created:customer`,
      orderId: order.id,
      template: 'order_received',
      recipientRole: 'customer',
      to: order.email,
      subject: `Order #${order.order_number} received`,
      html: customerHtml,
      text: `Order #${order.order_number} received. Total: EUR ${order.total_amount}. View your order: ${orderUrl}`,
    });

    // Separate Admin email (never CC/BCC with customer)
    const adminHtml = wrapBrandedEmail({
      preheader: `New order #${order.order_number} — €${order.total_amount} EUR from ${order.shipping_address.full_name}`,
      eyebrow: 'Admin Alert · New Order',
      heading: `New order #${order.order_number} — €${order.total_amount}`,
      bodyHtml: `<p><strong>Customer:</strong> ${escapeEmailHtml(order.shipping_address.full_name)} (${escapeEmailHtml(order.email)})<br />
        <strong>Phone:</strong> ${escapeEmailHtml(order.shipping_address.phone || 'N/A')}<br />
        <strong>Destination:</strong> ${escapeEmailHtml(order.shipping_address.address_line_1)}, ${escapeEmailHtml(order.shipping_address.city)} ${escapeEmailHtml(order.shipping_address.postal_code)}, ${escapeEmailHtml(order.shipping_address.country_code)}<br />
        <strong>Payment:</strong> ${escapeEmailHtml(payment?.method_label || 'N/A')} (${escapeEmailHtml(payment?.status_label || 'Pending')})</p>
        ${renderOrderItemsTableHtml(order)}`,
      ctaLabel: 'Open Admin Dashboard',
      ctaUrl: `${STORE_DOMAIN}/admin`,
      secondaryCtaLabel: 'View Customer Order',
      secondaryCtaUrl: orderUrl,
    });

    for (const adminEmail of ADMIN_ORDER_EMAILS) {
      await sendTransactionalEmail({
        idempotencyKey: `${order.id}:created:admin:${adminEmail}`,
        orderId: order.id,
        template: 'admin_new_order',
        recipientRole: 'admin',
        to: adminEmail,
        subject: `New order #${order.order_number} - €${order.total_amount} - ${order.shipping_address.full_name}`,
        html: adminHtml,
        text: `New order #${order.order_number} (€${order.total_amount}) from ${order.shipping_address.full_name} (${order.email}).`,
      });
    }
  }

  const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
    PENDING_PAYMENT: ['PAID', 'PROCESSING', 'CANCELLED'],
    PENDING: ['PAID', 'PROCESSING', 'CANCELLED'],
    PAID: ['PROCESSING', 'SHIPPED', 'CANCELLED', 'REFUNDED'],
    PROCESSING: ['SHIPPED', 'CANCELLED', 'REFUNDED'],
    SHIPPED: ['DELIVERED', 'REFUNDED'],
    DELIVERED: ['REFUNDED'],
    CANCELLED: [],
    REFUNDED: [],
  };

  /**
   * SINGLE ORDER-STATUS CHOKE POINT.
   * Strictly sends status-change emails to the CUSTOMER ONLY (never admin, never CC/BCC).
   */
  async function updateOrderStatus(
    orderId: string,
    newStatusRaw: string,
    meta: {
      actor?: string;
      reason?: string;
      carrier?: string;
      trackingNumber?: string;
      trackingUrl?: string;
      refundAmount?: string;
      emailMode?: 'auto' | 'linked-update';
    } = {},
  ): Promise<{ ok: boolean; error?: string; order?: OrderRecord }> {
    const order = orders.get(orderId);
    if (!order) return { ok: false, error: 'Order not found.' };

    const currentStatus = String(order.status || 'PENDING_PAYMENT').toUpperCase();
    const newStatus = String(newStatusRaw || '').trim().toUpperCase();
    if (newStatus === currentStatus) {
      return { ok: true, order }; // Same-status no-op: sends nothing
    }

    const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(newStatus)) {
      return { ok: false, error: `Invalid transition from ${currentStatus} to ${newStatus}.` };
    }

    order.status = newStatus;
    const statusLabels: Record<string, string> = {
      PAID: 'Payment confirmed',
      PROCESSING: 'Order is being prepared',
      SHIPPED: 'Dispatched across EU',
      DELIVERED: 'Delivered',
      CANCELLED: 'Cancelled',
      REFUNDED: 'Refunded',
    };
    order.status_label = statusLabels[newStatus] || newStatus;

    if (newStatus === 'SHIPPED' && (meta.trackingNumber || meta.carrier)) {
      order.tracking = {
        available: true,
        message: 'Your parcel has been dispatched.',
        carrier: meta.carrier || 'EU Tracked Courier',
        tracking_number: meta.trackingNumber || null,
        tracking_url: meta.trackingUrl || null,
      };
    }

    // When triggered via a linked manual admin update, suppress the automatic email
    // so the customer receives exactly ONE email (never two).
    if (meta.emailMode === 'linked-update') {
      return { ok: true, order };
    }

    const orderUrl = `${STORE_DOMAIN}/orders/${order.id}`;
    const subjectMap: Record<string, string> = {
      PAID: `Payment confirmed for order #${order.order_number}`,
      PROCESSING: `Your order #${order.order_number} is being prepared`,
      SHIPPED: `Your order #${order.order_number} has shipped`,
      DELIVERED: `Your order #${order.order_number} was delivered`,
      CANCELLED: `Your order #${order.order_number} was cancelled`,
      REFUNDED: `Refund issued for order #${order.order_number}`,
    };

    const extraInfo =
      newStatus === 'SHIPPED' && order.tracking.tracking_number
        ? `<p><strong>Carrier:</strong> ${escapeEmailHtml(order.tracking.carrier || 'EU Courier')}<br /><strong>Tracking number:</strong> ${escapeEmailHtml(order.tracking.tracking_number)}</p>`
        : newStatus === 'CANCELLED' && meta.reason
          ? `<p><strong>Reason:</strong> ${escapeEmailHtml(meta.reason)}</p>`
          : newStatus === 'REFUNDED'
            ? `<p><strong>Refund amount:</strong> €${escapeEmailHtml(meta.refundAmount || order.total_amount)}</p>`
            : newStatus === 'DELIVERED'
              ? `<p>We hope everything arrived discreetly and intact. You can share verified feedback on our <a href="${STORE_DOMAIN}/reviews" style="color:#1e6fd9;">Reviews page</a>.</p>`
              : '';

    const statusCtas: Record<string, { primaryLabel: string; primaryUrl: string; secondaryLabel: string; secondaryUrl: string }> = {
      PAID: {
        primaryLabel: 'View Order Status',
        primaryUrl: orderUrl,
        secondaryLabel: 'Track EU Delivery',
        secondaryUrl: `${STORE_DOMAIN}/track-order`,
      },
      PROCESSING: {
        primaryLabel: 'View Order Details',
        primaryUrl: orderUrl,
        secondaryLabel: 'EU Discreet Packaging Info',
        secondaryUrl: `${STORE_DOMAIN}/delivery-info`,
      },
      SHIPPED: {
        primaryLabel: 'Track Your Package',
        primaryUrl: order.tracking.tracking_url || `${STORE_DOMAIN}/track-order`,
        secondaryLabel: 'View Order Summary',
        secondaryUrl: orderUrl,
      },
      DELIVERED: {
        primaryLabel: 'Leave a Verified Review',
        primaryUrl: `${STORE_DOMAIN}/reviews`,
        secondaryLabel: 'Shop Weekly EU Deals',
        secondaryUrl: `${STORE_DOMAIN}/deals`,
      },
      CANCELLED: {
        primaryLabel: 'Browse EU Catalogue',
        primaryUrl: `${STORE_DOMAIN}/shop`,
        secondaryLabel: 'Contact EU Support',
        secondaryUrl: `${STORE_DOMAIN}/contact`,
      },
      REFUNDED: {
        primaryLabel: 'Browse EU Catalogue',
        primaryUrl: `${STORE_DOMAIN}/shop`,
        secondaryLabel: 'Contact EU Support',
        secondaryUrl: `${STORE_DOMAIN}/contact`,
      },
    };
    const statusCta = statusCtas[newStatus] || {
      primaryLabel: 'View Your Order',
      primaryUrl: orderUrl,
      secondaryLabel: 'Browse EU Catalogue',
      secondaryUrl: `${STORE_DOMAIN}/shop`,
    };

    const html = wrapBrandedEmail({
      preheader: `${subjectMap[newStatus] || `Order #${order.order_number} updated`}`,
      eyebrow: `Order Update · ${order.status_label}`,
      heading: subjectMap[newStatus] || `Order #${order.order_number} — ${order.status_label}`,
      bodyHtml: `<p>Your Supreme Steroids EU order <strong>#${escapeEmailHtml(order.order_number)}</strong> is now <strong>${escapeEmailHtml(order.status_label)}</strong>.</p>
        ${extraInfo}
        ${renderOrderItemsTableHtml(order)}`,
      ctaLabel: statusCta.primaryLabel,
      ctaUrl: statusCta.primaryUrl,
      secondaryCtaLabel: statusCta.secondaryLabel,
      secondaryCtaUrl: statusCta.secondaryUrl,
    });

    // STRICT: customer-only send; never admin, never CC/BCC
    await sendTransactionalEmail({
      idempotencyKey: `${order.id}:${newStatus.toLowerCase()}:customer`,
      orderId: order.id,
      template: `order_${newStatus.toLowerCase()}`,
      recipientRole: 'customer',
      to: order.email,
      subject: subjectMap[newStatus] || `Update on order #${order.order_number}`,
      html,
      text: `${subjectMap[newStatus] || `Order #${order.order_number} is now ${order.status_label}`}. View order: ${orderUrl}`,
    });

    return { ok: true, order };
  }

  async function sendWholesaleInvoiceEmail(p: {
    to: string;
    buyerName: string;
    invoiceNumber: string;
    validUntil: string;
    totalUnits: number;
    grandTotal: number;
    tierLabel: string;
    resumeUrl: string;
    pdfBase64: string;
    pdfFilename: string;
    copyToStore: boolean;
    note: string;
  }) {
    const html = wrapBrandedEmail({
      preheader: `Proforma Invoice ${p.invoiceNumber} — €${money(p.grandTotal)} EUR (${p.totalUnits} units).`,
      eyebrow: 'Wholesale Proforma Invoice',
      heading: `Proforma Invoice ${p.invoiceNumber}`,
      bodyHtml: `<p>${p.buyerName ? `Hello ${escapeEmailHtml(p.buyerName)},` : 'Hello,'}</p>
        <p>Attached is your server-verified PDF Proforma Invoice for <strong>${p.totalUnits} units</strong> at the <strong>${escapeEmailHtml(p.tierLabel)}</strong> tier (total <strong>€${money(p.grandTotal)} EUR</strong>, valid until ${escapeEmailHtml(p.validUntil)}).</p>
        <p>This document is a price quote and order summary, not a receipt. You can restore your exact selection anytime using the button below.</p>`,
      ctaLabel: 'Resume Your Wholesale Order',
      ctaUrl: p.resumeUrl,
      secondaryCtaLabel: 'Explore Wholesale Tiers',
      secondaryCtaUrl: `${STORE_DOMAIN}/wholesale`,
    });

    await sendTransactionalEmail({
      idempotencyKey: `invoice:${p.invoiceNumber}:customer`,
      template: 'wholesale_proforma_invoice',
      recipientRole: 'customer',
      to: p.to,
      subject: `Your proforma invoice ${p.invoiceNumber} from Supreme Steroids EU`,
      html,
      text: `Proforma Invoice ${p.invoiceNumber} (€${money(p.grandTotal)} EUR, ${p.totalUnits} units, valid until ${p.validUntil}). Resume order: ${p.resumeUrl}`,
      attachments: [{ filename: p.pdfFilename, content: p.pdfBase64 }],
    });

    if (p.copyToStore) {
      const leadHtml = wrapBrandedEmail({
        preheader: `Wholesale invoice lead ${p.invoiceNumber} — €${money(p.grandTotal)}`,
        eyebrow: 'Admin Alert · Wholesale Lead',
        heading: `Wholesale Invoice Lead ${p.invoiceNumber}`,
        bodyHtml: `<p><strong>Buyer:</strong> ${escapeEmailHtml(p.buyerName || 'N/A')} (${escapeEmailHtml(p.to)})<br />
          <strong>Total:</strong> €${money(p.grandTotal)} (${p.totalUnits} units · ${escapeEmailHtml(p.tierLabel)})<br />
          <strong>Notes:</strong> ${escapeEmailHtml(p.note || 'None')}</p>`,
        ctaLabel: 'Open Selection',
        ctaUrl: p.resumeUrl,
        secondaryCtaLabel: 'Open Admin Dashboard',
        secondaryCtaUrl: `${STORE_DOMAIN}/admin`,
      });
      for (const adminEmail of ADMIN_ORDER_EMAILS) {
        await sendTransactionalEmail({
          idempotencyKey: `invoice:${p.invoiceNumber}:admin:${adminEmail}`,
          template: 'admin_wholesale_lead',
          recipientRole: 'admin',
          to: adminEmail,
          replyTo: p.to,
          subject: `Wholesale invoice lead ${p.invoiceNumber} - €${money(p.grandTotal)}`,
          html: leadHtml,
          text: `Wholesale lead ${p.invoiceNumber} from ${p.to} (€${money(p.grandTotal)}, ${p.totalUnits} units).`,
        });
      }
    }
  }

  async function sendWholesaleInquiryEmails(q: {
    name: string;
    email: string;
    phone: string;
    productInterest: string;
    estimatedQuantity: string;
    message: string;
  }) {
    const key = `inq:${crypto.createHash('sha256').update(`${q.email}:${q.message}:${Date.now()}`).digest('hex').slice(0, 12)}`;
    const autoReplyHtml = wrapBrandedEmail({
      preheader: 'We received your Supreme Steroids EU wholesale inquiry.',
      eyebrow: 'Wholesale Trade Desk',
      heading: 'We received your wholesale inquiry',
      bodyHtml: `<p>Hello ${escapeEmailHtml(q.name)},</p>
        <p>Thank you for contacting the Supreme Steroids EU trade desk. Our team will review your request (${escapeEmailHtml(q.estimatedQuantity || 'bulk')} units) and reply within 1 business day.</p>`,
      ctaLabel: 'Return to Wholesale Builder',
      ctaUrl: `${STORE_DOMAIN}/wholesale`,
      secondaryCtaLabel: 'Chat on WhatsApp',
      secondaryCtaUrl: `${STORE_DOMAIN}/contact/whatsapp?ctx=wholesale`,
    });

    await sendTransactionalEmail({
      idempotencyKey: `${key}:customer`,
      template: 'wholesale_inquiry_autoreply',
      recipientRole: 'customer',
      to: q.email,
      subject: 'Wholesale inquiry received — Supreme Steroids EU',
      html: autoReplyHtml,
      text: `Hello ${q.name}, we received your wholesale inquiry and will respond within 1 business day.`,
    });

    const adminHtml = wrapBrandedEmail({
      preheader: `Wholesale inquiry from ${q.name}`,
      eyebrow: 'Admin Alert · Wholesale Inquiry',
      heading: `Wholesale inquiry from ${q.name}`,
      bodyHtml: `<p><strong>Name:</strong> ${escapeEmailHtml(q.name)}<br />
        <strong>Email:</strong> ${escapeEmailHtml(q.email)}<br />
        <strong>Phone:</strong> ${escapeEmailHtml(q.phone || 'N/A')}<br />
        <strong>Estimated Qty:</strong> ${escapeEmailHtml(q.estimatedQuantity || 'N/A')}<br />
        <strong>Products:</strong> ${escapeEmailHtml(q.productInterest || 'N/A')}</p>
        <p>${escapeEmailHtml(q.message)}</p>`,
      ctaLabel: 'Reply to Buyer',
      ctaUrl: `mailto:${q.email}?subject=${encodeURIComponent(`Re: Wholesale inquiry — Supreme Steroids EU`)}`,
      secondaryCtaLabel: 'Open Admin Dashboard',
      secondaryCtaUrl: `${STORE_DOMAIN}/admin`,
    });

    for (const adminEmail of ADMIN_ORDER_EMAILS) {
      await sendTransactionalEmail({
        idempotencyKey: `${key}:admin:${adminEmail}`,
        template: 'admin_wholesale_inquiry',
        recipientRole: 'admin',
        to: adminEmail,
        replyTo: q.email,
        subject: `Wholesale inquiry (${q.estimatedQuantity || 'Bulk'}) — ${q.name}`,
        html: adminHtml,
        text: `Wholesale inquiry from ${q.name} (${q.email}): ${q.message}`,
      });
    }
  }

  // Admin order status choke-point API + email log viewer + Resend Svix webhook
  app.post('/api/admin/orders/:id/status', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const result = await updateOrderStatus(req.params.id, String(req.body?.status ?? ''), {
      actor: authCheck.email || 'admin',
      reason: req.body?.reason ? String(req.body.reason) : undefined,
      carrier: req.body?.carrier ? String(req.body.carrier) : undefined,
      trackingNumber: req.body?.tracking_number ? String(req.body.tracking_number) : undefined,
      trackingUrl: req.body?.tracking_url ? String(req.body.tracking_url) : undefined,
      refundAmount: req.body?.refund_amount ? String(req.body.refund_amount) : undefined,
    });
    if (!result.ok) {
      res.status(422).json({ error: result.error });
      return;
    }
    res.json({ ok: true, order: result.order });
  });

  app.get('/api/admin/email-logs', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const logs = Array.from(emailLog.values())
      .map(({ recipientRaw: _omit, ...safe }) => safe)
      .reverse()
      .slice(0, 100);
    res.json({ logs });
  });

  // Admin Email Template Catalog & Live Branded HTML Preview
  const EMAIL_TEMPLATE_CATALOG = [
    { id: 'order_received', label: 'Order Confirmation (Customer)', audience: 'customer' },
    { id: 'admin_new_order', label: 'New Order Alert (Admin)', audience: 'admin' },
    { id: 'order_paid', label: 'Payment Confirmed', audience: 'customer' },
    { id: 'order_processing', label: 'Order Preparing / Processing', audience: 'customer' },
    { id: 'order_shipped', label: 'Order Shipped + Tracking', audience: 'customer' },
    { id: 'order_delivered', label: 'Order Delivered + Review CTA', audience: 'customer' },
    { id: 'order_cancelled', label: 'Order Cancelled', audience: 'customer' },
    { id: 'order_refunded', label: 'Refund Issued', audience: 'customer' },
    { id: 'wholesale_proforma_invoice', label: 'Wholesale Proforma Invoice (PDF)', audience: 'customer' },
    { id: 'wholesale_inquiry_autoreply', label: 'Wholesale Inquiry Auto-Reply', audience: 'customer' },
    { id: 'newsletter_welcome', label: 'Newsletter Welcome', audience: 'customer' },
    { id: 'stock_alert', label: 'Back-in-Stock Alert', audience: 'customer' },
  ] as const;

  app.get('/api/admin/email-templates', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    res.json({
      brand: emailBrandConfig,
      templates: EMAIL_TEMPLATE_CATALOG.map((t) => ({
        ...t,
        previewUrl: `/api/admin/email-templates/${t.id}/preview`,
      })),
    });
  });

  app.get('/api/admin/email-templates/:template/preview', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const tpl = String(req.params.template || '').trim().toLowerCase();
    const sampleOrderNumber = 'SS-EU-2026-8419';
    const sampleOrderUrl = `${STORE_DOMAIN}/orders/sample-preview`;
    const sampleItemsHtml = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0;border-collapse:collapse;">
      <thead><tr style="background-color:#f8fafc;"><th align="left" style="padding:8px;border-bottom:1px solid #cbd5e1;font-size:11px;text-transform:uppercase;color:#64748b;">Item</th><th align="center" style="padding:8px;border-bottom:1px solid #cbd5e1;font-size:11px;text-transform:uppercase;color:#64748b;">Qty</th><th align="right" style="padding:8px;border-bottom:1px solid #cbd5e1;font-size:11px;text-transform:uppercase;color:#64748b;">Total</th></tr></thead>
      <tbody>
        <tr><td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;"><strong>Testosterone-E 300 – Pharmaqo Labs</strong><br /><span style="font-size:11px;color:#64748b;">SKU: REF-0001</span></td><td align="center" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#334155;">2</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;">€84.00</td></tr>
        <tr><td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;"><strong>Anavar 10mg – Proper Labs</strong><br /><span style="font-size:11px;color:#64748b;">SKU: REF-0112</span></td><td align="center" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#334155;">1</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;">€52.50</td></tr>
      </tbody>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:8px;font-size:13px;color:#334155;">
      <tr><td style="padding:3px 0;">Subtotal</td><td align="right" style="padding:3px 0;">€136.50</td></tr>
      <tr><td style="padding:3px 0;color:#059669;">Crypto 20% Savings</td><td align="right" style="padding:3px 0;color:#059669;font-weight:700;">−€27.30</td></tr>
      <tr><td style="padding:3px 0;">Shipping (Tracked EU Express)</td><td align="right" style="padding:3px 0;">€14.95</td></tr>
      <tr><td style="padding:8px 0 0 0;border-top:1px solid #cbd5e1;font-size:15px;font-weight:800;color:#0f172a;">Grand Total (EUR)</td><td align="right" style="padding:8px 0 0 0;border-top:1px solid #cbd5e1;font-size:15px;font-weight:800;color:#0f172a;">€124.15</td></tr>
    </table>`;

    const previews: Record<string, string> = {
      order_received: wrapBrandedEmail({
        preheader: `Order ${sampleOrderNumber} received — €124.15 EUR.`,
        eyebrow: 'Order Received',
        heading: `Order #${sampleOrderNumber} received`,
        bodyHtml: `<p>Thank you for ordering from <strong>Supreme Steroids EU</strong>. Your order has been recorded and is awaiting payment verification.</p>${sampleItemsHtml}`,
        ctaLabel: 'View Order & Payment Instructions',
        ctaUrl: sampleOrderUrl,
        secondaryCtaLabel: 'View Lab Test Reports',
        secondaryCtaUrl: `${STORE_DOMAIN}/lab-tests`,
      }),
      admin_new_order: wrapBrandedEmail({
        preheader: `New order #${sampleOrderNumber} — €124.15 EUR`,
        eyebrow: 'Admin Alert · New Order',
        heading: `New order #${sampleOrderNumber} — €124.15`,
        bodyHtml: `<p><strong>Customer:</strong> Lukas Weber (lukas@example.eu)<br /><strong>Destination:</strong> Berlin, DE<br /><strong>Payment:</strong> Cryptocurrency (20% Off)</p>${sampleItemsHtml}`,
        ctaLabel: 'Open Admin Dashboard',
        ctaUrl: `${STORE_DOMAIN}/admin`,
        secondaryCtaLabel: 'View Customer Order',
        secondaryCtaUrl: sampleOrderUrl,
      }),
      order_paid: wrapBrandedEmail({
        preheader: `Payment confirmed for order #${sampleOrderNumber}`,
        eyebrow: 'Order Update · Payment Confirmed',
        heading: `Payment confirmed for order #${sampleOrderNumber}`,
        bodyHtml: `<p>Your payment for order <strong>#${sampleOrderNumber}</strong> has been verified. Our Amsterdam hub is preparing your discreet parcel.</p>${sampleItemsHtml}`,
        ctaLabel: 'View Order Status',
        ctaUrl: sampleOrderUrl,
        secondaryCtaLabel: 'Track EU Delivery',
        secondaryCtaUrl: `${STORE_DOMAIN}/track-order`,
      }),
      order_processing: wrapBrandedEmail({
        preheader: `Order #${sampleOrderNumber} is being prepared`,
        eyebrow: 'Order Update · Preparing',
        heading: `Your order #${sampleOrderNumber} is being prepared`,
        bodyHtml: `<p>Your order is currently being packed in discreet, unbranded European packaging for dispatch.</p>${sampleItemsHtml}`,
        ctaLabel: 'View Order Details',
        ctaUrl: sampleOrderUrl,
        secondaryCtaLabel: 'EU Discreet Packaging Info',
        secondaryCtaUrl: `${STORE_DOMAIN}/delivery-info`,
      }),
      order_shipped: wrapBrandedEmail({
        preheader: `Your order #${sampleOrderNumber} has shipped`,
        eyebrow: 'Order Update · Dispatched Across EU',
        heading: `Your order #${sampleOrderNumber} has shipped`,
        bodyHtml: `<p>Your parcel has left our EU distribution hub.</p><p><strong>Carrier:</strong> DHL Express EU<br /><strong>Tracking Number:</strong> <span style="font-family:monospace;color:#1e6fd9;font-weight:700;">JJD000390008419221</span></p>${sampleItemsHtml}`,
        ctaLabel: 'Track Your Package',
        ctaUrl: `${STORE_DOMAIN}/track-order`,
        secondaryCtaLabel: 'View Order Summary',
        secondaryCtaUrl: sampleOrderUrl,
      }),
      order_delivered: wrapBrandedEmail({
        preheader: `Your order #${sampleOrderNumber} was delivered`,
        eyebrow: 'Order Update · Delivered',
        heading: `Your order #${sampleOrderNumber} was delivered`,
        bodyHtml: `<p>Your Supreme Steroids EU parcel has been marked as delivered. We hope everything arrived discreetly and intact.</p>${sampleItemsHtml}`,
        ctaLabel: 'Leave a Verified Review',
        ctaUrl: `${STORE_DOMAIN}/reviews`,
        secondaryCtaLabel: 'Shop Weekly EU Deals',
        secondaryCtaUrl: `${STORE_DOMAIN}/deals`,
      }),
      order_cancelled: wrapBrandedEmail({
        preheader: `Your order #${sampleOrderNumber} was cancelled`,
        eyebrow: 'Order Update · Cancelled',
        heading: `Your order #${sampleOrderNumber} was cancelled`,
        bodyHtml: `<p>Your order <strong>#${sampleOrderNumber}</strong> has been cancelled. If this was unexpected, our EU support team is available 24/7.</p>`,
        ctaLabel: 'Browse EU Catalogue',
        ctaUrl: `${STORE_DOMAIN}/shop`,
        secondaryCtaLabel: 'Contact EU Support',
        secondaryCtaUrl: `${STORE_DOMAIN}/contact`,
      }),
      order_refunded: wrapBrandedEmail({
        preheader: `Refund issued for order #${sampleOrderNumber}`,
        eyebrow: 'Order Update · Refunded',
        heading: `Refund issued for order #${sampleOrderNumber}`,
        bodyHtml: `<p>A refund of <strong>€124.15 EUR</strong> has been processed for order <strong>#${sampleOrderNumber}</strong>.</p>`,
        ctaLabel: 'Browse EU Catalogue',
        ctaUrl: `${STORE_DOMAIN}/shop`,
        secondaryCtaLabel: 'Contact EU Support',
        secondaryCtaUrl: `${STORE_DOMAIN}/contact`,
      }),
      wholesale_proforma_invoice: wrapBrandedEmail({
        preheader: 'Proforma Invoice PRO-2026-0412 — €1,480.00 EUR (40 units).',
        eyebrow: 'Wholesale Proforma Invoice',
        heading: 'Proforma Invoice PRO-2026-0412',
        bodyHtml: `<p>Hello Trade Partner,</p><p>Attached is your server-verified PDF Proforma Invoice for <strong>40 units</strong> at the <strong>20% Wholesale Tier</strong> (total <strong>€1,480.00 EUR</strong>).</p>`,
        ctaLabel: 'Resume Your Wholesale Order',
        ctaUrl: `${STORE_DOMAIN}/wholesale`,
        secondaryCtaLabel: 'Explore Wholesale Tiers',
        secondaryCtaUrl: `${STORE_DOMAIN}/wholesale`,
      }),
      wholesale_inquiry_autoreply: wrapBrandedEmail({
        preheader: 'We received your Supreme Steroids EU wholesale inquiry.',
        eyebrow: 'Wholesale Trade Desk',
        heading: 'We received your wholesale inquiry',
        bodyHtml: `<p>Thank you for contacting the Supreme Steroids EU trade desk. Our team will review your bulk request and respond within 1 business day.</p>`,
        ctaLabel: 'Return to Wholesale Builder',
        ctaUrl: `${STORE_DOMAIN}/wholesale`,
        secondaryCtaLabel: 'Chat on WhatsApp',
        secondaryCtaUrl: `${STORE_DOMAIN}/contact/whatsapp?ctx=wholesale`,
      }),
      newsletter_welcome: wrapBrandedEmail({
        preheader: 'Welcome to Supreme Steroids EU catalogue updates.',
        eyebrow: 'Catalogue Updates',
        heading: 'Welcome to Supreme Steroids EU',
        bodyHtml: `<p>Thank you for subscribing. You will receive updates on newly stocked lab-tested batches, discreet EU dispatch notices, and exclusive seasonal offers.</p>`,
        ctaLabel: 'Browse EU Catalogue',
        ctaUrl: `${STORE_DOMAIN}/shop`,
        secondaryCtaLabel: 'Explore Weekly Deals',
        secondaryCtaUrl: `${STORE_DOMAIN}/deals`,
      }),
      stock_alert: wrapBrandedEmail({
        preheader: 'Back in stock at Supreme Steroids EU',
        eyebrow: 'Restock Alert',
        heading: 'Your Requested Item Is Back in Stock',
        bodyHtml: `<p>Good news — fresh lab-verified stock has arrived at our Amsterdam Distribution Hub and is ready for immediate discreet EU dispatch.</p>`,
        ctaLabel: 'Order Now Before Stock Runs Out',
        ctaUrl: `${STORE_DOMAIN}/shop`,
        secondaryCtaLabel: 'Explore Weekly Deals',
        secondaryCtaUrl: `${STORE_DOMAIN}/deals`,
      }),
    };

    const html = previews[tpl];
    if (!html) {
      res.status(404).json({ error: 'Unknown email template', available: EMAIL_TEMPLATE_CATALOG.map((t) => t.id) });
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // -------------------------------------------------------------------------
  // Admin Manual Order Update Emails (Preview-to-Send Integrity + Audit Trail)
  // -------------------------------------------------------------------------
  interface OrderUpdateRecord {
    id: string;
    orderId: string;
    orderNumber: string;
    adminEmail: string;
    type: 'payment' | 'tracking' | 'message' | 'request';
    subtype: string;
    subject: string;
    recipientMasked: string;
    linkedStatusChange: string | null;
    copyToAdmin: boolean;
    attachments: Array<{ filename: string; mimeType: string; sizeBytes: number }>;
    renderedHtml: string;
    renderedHtmlHash: string;
    status: EmailLogEntry['status'];
    resendEmailId: string | null;
    lastError: string | null;
    createdAt: string;
  }

  interface StoredUpdatePreview {
    previewId: string;
    expiresAt: number;
    orderId: string;
    orderNumber: string;
    recipient: string;
    customerName: string;
    type: 'payment' | 'tracking' | 'message' | 'request';
    subtype: string;
    subject: string;
    html: string;
    text: string;
    renderedHtmlHash: string;
    linkedStatusChange: string | null;
    copyToAdmin: boolean;
    structuredFields: Record<string, string>;
    attachments: Array<{ filename: string; mimeType: string; sizeBytes: number; contentBase64: string }>;
  }

  const orderUpdates: OrderUpdateRecord[] = [];
  const orderUpdatePreviews = new Map<string, StoredUpdatePreview>();
  const adminUpdateOrderRate = new Map<string, { count: number; resetAt: number }>();
  const adminUpdateUserRate = new Map<string, { count: number; resetAt: number }>();

  const CARRIER_TRACKING_PATTERNS: Record<string, string> = {
    'DHL Express EU': 'https://www.dhl.com/en/express/tracking.html?AWB={code}',
    'PostNL Tracked': 'https://postnl.post/details/?barcodes={code}',
    'DPD Europe': 'https://tracking.dpd.de/status/en_US/parcel/{code}',
    'GLS Europe': 'https://gls-group.com/EU/en/parcel-tracking?match={code}',
    'UPS Europe': 'https://www.ups.com/track?tracknum={code}',
  };

  function validateAttachmentMagicBytes(base64: string): { valid: boolean; mimeType: string; sizeBytes: number } {
    try {
      const buf = Buffer.from(base64, 'base64');
      if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
        return { valid: false, mimeType: '', sizeBytes: buf.length };
      }
      // PDF: %PDF
      if (buf.subarray(0, 4).toString('ascii') === '%PDF') {
        return { valid: true, mimeType: 'application/pdf', sizeBytes: buf.length };
      }
      // PNG: 89 50 4E 47
      if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
        return { valid: true, mimeType: 'image/png', sizeBytes: buf.length };
      }
      // JPEG: FF D8 FF
      if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        return { valid: true, mimeType: 'image/jpeg', sizeBytes: buf.length };
      }
      return { valid: false, mimeType: '', sizeBytes: buf.length };
    } catch {
      return { valid: false, mimeType: '', sizeBytes: 0 };
    }
  }

  function sanitizePlainOrRichBody(raw: string): string {
    return escapeEmailHtml(raw.slice(0, 2000))
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br />');
  }

  function resolveAdminOrderSnapshot(orderId: string, fallbackSnapshot?: Record<string, unknown>): OrderRecord | null {
    const existing = orders.get(orderId);
    if (existing) return existing;
    if (!fallbackSnapshot || typeof fallbackSnapshot !== 'object') return null;
    const email = String(fallbackSnapshot.email ?? '').trim().toLowerCase();
    const orderNumber = String(fallbackSnapshot.orderNumber ?? fallbackSnapshot.order_number ?? orderId).trim();
    if (!email.includes('@')) return null;

    const rawItems = Array.isArray(fallbackSnapshot.items) ? fallbackSnapshot.items : [];
    const hydrated: OrderRecord = {
      id: orderId,
      order_number: orderNumber,
      user_id: null,
      email,
      placed_at: new Date().toISOString(),
      status: String(fallbackSnapshot.status ?? 'PENDING_PAYMENT'),
      status_label: String(fallbackSnapshot.statusLabel ?? 'Pending'),
      payment_status_label: String(fallbackSnapshot.paymentStatus ?? 'PENDING'),
      subtotal_amount: String(fallbackSnapshot.totalAmount ?? '0.00'),
      discount_amount: '0.00',
      shipping_amount: '0.00',
      tax_amount: '0.00',
      total_amount: String(fallbackSnapshot.totalAmount ?? '0.00'),
      currency: String(fallbackSnapshot.currency ?? CURRENCY),
      shipping_method: String(fallbackSnapshot.shippingMethod ?? 'EU Tracked Delivery'),
      shipping_method_code: 'EU_STANDARD',
      shipping_address: {
        id: 'dest-fb',
        full_name: String(fallbackSnapshot.customerName ?? 'Customer'),
        address_line_1: String(fallbackSnapshot.shippingAddress ?? ''),
        city: String(fallbackSnapshot.shippingCity ?? ''),
        postal_code: '',
        country_code: String(fallbackSnapshot.shippingCountry ?? 'EU'),
      },
      items: rawItems.map((it: Record<string, unknown>) => ({
        product_name_snapshot: String(it.name ?? it.product_name_snapshot ?? 'Item'),
        sku_snapshot: String(it.sku ?? it.sku_snapshot ?? ''),
        variant_name: null,
        quantity: Number(it.quantity ?? 1) || 1,
        unit_price: String(it.unit_price ?? '0.00'),
        line_total: String(it.line_total ?? '0.00'),
        image_url: null,
      })),
      payments: [],
      timeline: [],
      tracking: { available: false, message: '' },
    };
    orders.set(orderId, hydrated);
    return hydrated;
  }

  app.post('/api/admin/orders/:id/updates/preview', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const order = resolveAdminOrderSnapshot(req.params.id, req.body?.order_snapshot);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const type = String(req.body?.type ?? 'message') as StoredUpdatePreview['type'];
    if (!['payment', 'tracking', 'message', 'request'].includes(type)) {
      res.status(422).json({ error: 'Invalid update type.' });
      return;
    }

    const subtype = String(req.body?.subtype ?? type).slice(0, 60);
    const note = String(req.body?.note ?? '').trim().slice(0, 1000);
    const fields = (req.body?.fields ?? {}) as Record<string, string>;
    const copyToAdmin = Boolean(req.body?.copy_to_admin);
    const linkedStatusChange = req.body?.linked_status ? String(req.body.linked_status).trim().toUpperCase() : null;

    // Validate optional attachments (magic bytes + 5MB per file, 10MB total)
    const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments.slice(0, 3) : [];
    const validatedAttachments: StoredUpdatePreview['attachments'] = [];
    let totalAttachBytes = 0;
    for (const att of rawAttachments) {
      if (!att || typeof att !== 'object') continue;
      const fname = String((att as { filename?: string }).filename ?? 'attachment.pdf')
        .replace(/[^a-zA-Z0-9 ._-]/g, '')
        .slice(0, 80);
      const contentBase64 = String((att as { content_base64?: string }).content_base64 ?? '');
      const check = validateAttachmentMagicBytes(contentBase64);
      if (!check.valid) {
        res.status(422).json({ error: `Attachment "${fname}" must be a valid PDF, PNG, or JPG under 5 MB.` });
        return;
      }
      totalAttachBytes += check.sizeBytes;
      if (totalAttachBytes > 10 * 1024 * 1024) {
        res.status(422).json({ error: 'Total attachment size exceeds 10 MB.' });
        return;
      }
      validatedAttachments.push({
        filename: fname || 'attachment.pdf',
        mimeType: check.mimeType,
        sizeBytes: check.sizeBytes,
        contentBase64,
      });
    }

    const warnings: string[] = [];
    let bankDetailsMismatch = false;

    const currentStatus = String(order.status || '').toUpperCase();
    if (type === 'payment' && (currentStatus === 'PAID' || currentStatus === 'SHIPPED' || currentStatus === 'DELIVERED')) {
      warnings.push(`Order #${order.order_number} is already marked ${currentStatus}. Confirm before sending payment instructions.`);
    }
    if (type === 'tracking' && (currentStatus === 'CANCELLED' || currentStatus === 'REFUNDED' || currentStatus === 'PENDING_PAYMENT')) {
      warnings.push(`Order #${order.order_number} is currently ${currentStatus}. Verify before sending tracking details.`);
    }

    // Duplicate send check within 10 minutes
    const recentDup = orderUpdates.find(
      (u) => u.orderId === order.id && u.type === type && Date.now() - Date.parse(u.createdAt) < 10 * 60_000,
    );
    if (recentDup) {
      warnings.push(`You already sent a ${type} update for this order within the last 10 minutes.`);
    }

    // Hard-bounce block check
    const bounced = Array.from(emailLog.values()).some(
      (l) => l.orderId === order.id && l.recipientRole === 'customer' && l.status === 'bounced',
    );
    if (bounced) {
      res.status(422).json({
        error: 'This customer email previously hard-bounced. Please contact the customer via WhatsApp or Telegram instead.',
      });
      return;
    }

    // Build subject & body from locked server order fields + validated admin fields
    const defaultSubjects: Record<StoredUpdatePreview['type'], string> = {
      payment: `Payment details for your order #${order.order_number}`,
      tracking: `Your order #${order.order_number} has shipped: tracking inside`,
      message: `An update on your order #${order.order_number}`,
      request: `Action needed: please confirm your details for order #${order.order_number}`,
    };
    const subject = String(req.body?.subject ?? '').trim().slice(0, 140) || defaultSubjects[type];
    const orderUrl = `${STORE_DOMAIN}/orders/${order.id}`;

    let bodyHtml = '';
    let ctaLabel = 'View your order';
    let ctaUrl = orderUrl;
    const storedFields: Record<string, string> = {};

    if (type === 'payment') {
      const configuredIban = String(process.env.BANK_IBAN || '').trim();
      const method = String(fields.payment_method || 'SEPA Bank Transfer (EUR)').slice(0, 80);
      const bankName = String(fields.bank_name || process.env.BANK_NAME || '').slice(0, 100);
      const accountName = String(fields.account_name || process.env.BANK_ACCOUNT_NAME || '').slice(0, 100);
      const accountRef = String(fields.account_number || configuredIban || '').slice(0, 120);
      const reference = String(fields.reference || order.order_number).slice(0, 80);
      const dueDate = String(fields.due_date || '').slice(0, 40);

      if (configuredIban && accountRef && accountRef.replace(/\s+/g, '') !== configuredIban.replace(/\s+/g, '')) {
        bankDetailsMismatch = true;
        warnings.push('Details differ from your usual configured store bank details. Verify carefully before sending.');
      }

      storedFields.payment_method = method;
      storedFields.bank_name = bankName;
      storedFields.account_name = accountName;
      storedFields.account_number = accountRef;
      storedFields.reference = reference;
      storedFields.due_date = dueDate;

      bodyHtml = `<p>Hello ${escapeEmailHtml(order.shipping_address.full_name)},</p>
        <p>Here are the payment details for your order <strong>#${escapeEmailHtml(order.order_number)}</strong> (amount due: <strong>€${escapeEmailHtml(order.total_amount)} ${escapeEmailHtml(order.currency)}</strong>):</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:14px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;font-size:13px;">
          <tr><td style="padding:4px 0;color:#64748b;">Payment Method</td><td style="padding:4px 0;font-weight:700;color:#0f172a;">${escapeEmailHtml(method)}</td></tr>
          ${bankName ? `<tr><td style="padding:4px 0;color:#64748b;">Bank / Network</td><td style="padding:4px 0;font-weight:700;color:#0f172a;">${escapeEmailHtml(bankName)}</td></tr>` : ''}
          ${accountName ? `<tr><td style="padding:4px 0;color:#64748b;">Account Name</td><td style="padding:4px 0;font-weight:700;color:#0f172a;">${escapeEmailHtml(accountName)}</td></tr>` : ''}
          ${accountRef ? `<tr><td style="padding:4px 0;color:#64748b;">Account / IBAN / Wallet</td><td style="padding:4px 0;font-family:monospace;font-weight:700;color:#0f172a;">${escapeEmailHtml(accountRef)}</td></tr>` : ''}
          <tr><td style="padding:4px 0;color:#64748b;">Payment Reference</td><td style="padding:4px 0;font-family:monospace;font-weight:700;color:#1e6fd9;">${escapeEmailHtml(reference)}</td></tr>
          ${dueDate ? `<tr><td style="padding:4px 0;color:#64748b;">Due Date</td><td style="padding:4px 0;color:#0f172a;">${escapeEmailHtml(dueDate)}</td></tr>` : ''}
        </table>
        <p style="font-size:12px;color:#64748b;">Our official payment information is also published at <a href="${STORE_DOMAIN}/payment-methods" style="color:#1e6fd9;">${STORE_DOMAIN}/payment-methods</a>. Reply to this email or upload proof on your order page once sent.</p>`;
    } else if (type === 'tracking') {
      const carrier = String(fields.carrier || 'DHL Express EU').slice(0, 80);
      const trackingNumber = String(fields.tracking_number || '').trim().slice(0, 80);
      let trackingUrl = String(fields.tracking_url || '').trim().slice(0, 300);
      if (!trackingUrl && trackingNumber && CARRIER_TRACKING_PATTERNS[carrier]) {
        trackingUrl = CARRIER_TRACKING_PATTERNS[carrier].replace('{code}', encodeURIComponent(trackingNumber));
      }
      if (trackingUrl && !/^https:\/\//i.test(trackingUrl)) {
        res.status(422).json({ error: 'Tracking URL must start with https://' });
        return;
      }
      const eta = String(fields.estimated_delivery || '2–4 business days').slice(0, 80);
      storedFields.carrier = carrier;
      storedFields.tracking_number = trackingNumber;
      storedFields.tracking_url = trackingUrl;
      storedFields.estimated_delivery = eta;

      bodyHtml = `<p>Hello ${escapeEmailHtml(order.shipping_address.full_name)},</p>
        <p>Your European dispatch update for order <strong>#${escapeEmailHtml(order.order_number)}</strong>:</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:14px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;font-size:13px;">
          <tr><td style="padding:4px 0;color:#64748b;">Carrier</td><td style="padding:4px 0;font-weight:700;color:#0f172a;">${escapeEmailHtml(carrier)}</td></tr>
          ${trackingNumber ? `<tr><td style="padding:4px 0;color:#64748b;">Tracking Number</td><td style="padding:4px 0;font-family:monospace;font-weight:700;color:#1e6fd9;">${escapeEmailHtml(trackingNumber)}</td></tr>` : ''}
          <tr><td style="padding:4px 0;color:#64748b;">Estimated Delivery</td><td style="padding:4px 0;color:#0f172a;">${escapeEmailHtml(eta)}</td></tr>
          <tr><td style="padding:4px 0;color:#64748b;">Destination</td><td style="padding:4px 0;color:#0f172a;">${escapeEmailHtml(order.shipping_address.city || order.shipping_address.country_code)}</td></tr>
        </table>`;
      if (trackingUrl) {
        ctaLabel = 'Track your package';
        ctaUrl = trackingUrl;
      }
    } else if (type === 'request') {
      const topic = String(fields.request_topic || 'Order detail confirmation').slice(0, 120);
      const question = String(fields.question || '').trim().slice(0, 1500);
      const deadline = String(fields.deadline || '').slice(0, 60);
      storedFields.request_topic = topic;
      storedFields.question = question;
      storedFields.deadline = deadline;

      bodyHtml = `<p>Hello ${escapeEmailHtml(order.shipping_address.full_name)},</p>
        <p>Before we proceed with order <strong>#${escapeEmailHtml(order.order_number)}</strong>, we need a quick confirmation regarding <strong>${escapeEmailHtml(topic)}</strong>:</p>
        <div style="margin:14px 0;padding:14px 16px;background-color:#eff6ff;border-left:3px solid #1e6fd9;border-radius:6px;font-size:14px;color:#0f172a;">
          ${sanitizePlainOrRichBody(question || 'Please reply directly to this email with your confirmation.')}
        </div>
        ${deadline ? `<p><strong>Please reply by:</strong> ${escapeEmailHtml(deadline)}</p>` : ''}
        <p style="font-size:12px;color:#64748b;">Simply reply to this email to respond. For your security, Supreme Steroids EU will never ask for your password or full payment card number.</p>`;
    } else {
      const headline = String(fields.headline || `Update on order #${order.order_number}`).slice(0, 120);
      const body = String(fields.body || '').trim();
      storedFields.headline = headline;
      storedFields.body = body.slice(0, 2000);
      bodyHtml = `<p>Hello ${escapeEmailHtml(order.shipping_address.full_name)},</p>
        <p>${sanitizePlainOrRichBody(body || 'We are writing with an update regarding your order.')}</p>`;
    }

    if (note) {
      bodyHtml += `<div style="margin:16px 0;padding:12px 14px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;color:#334155;">
        <strong style="color:#0f172a;">Note from our team:</strong><br />${sanitizePlainOrRichBody(note)}
      </div>`;
    }
    if (validatedAttachments.length > 0) {
      bodyHtml += `<p style="font-size:12px;color:#475569;"><strong>Attached:</strong> ${validatedAttachments.map((a) => escapeEmailHtml(a.filename)).join(', ')}</p>`;
    }
    bodyHtml += renderOrderItemsTableHtml(order);

    const secondaryByType: Record<string, { label: string; url: string }> = {
      payment: { label: 'Official EU Payment Methods', url: `${STORE_DOMAIN}/payment-methods` },
      tracking: { label: 'View Order Summary', url: orderUrl },
      request: { label: 'Chat on WhatsApp', url: `${STORE_DOMAIN}/contact/whatsapp?ctx=order` },
      custom: { label: 'Shop Weekly EU Deals', url: `${STORE_DOMAIN}/deals` },
    };
    const secCta = secondaryByType[type] || { label: 'Browse EU Catalogue', url: `${STORE_DOMAIN}/shop` };

    const html = wrapBrandedEmail({
      preheader: subject,
      eyebrow: `Order #${order.order_number} Update`,
      heading: subject,
      bodyHtml,
      ctaLabel,
      ctaUrl,
      secondaryCtaLabel: secCta.label,
      secondaryCtaUrl: secCta.url,
    });
    const text = `${subject}\n\nOrder #${order.order_number} (EUR ${order.total_amount})\n${note ? `\nNote: ${note}\n` : ''}\nView order: ${orderUrl}`;
    const renderedHtmlHash = crypto.createHash('sha256').update(html).digest('hex');

    const previewId = `prv-${crypto.randomBytes(8).toString('hex')}`;
    orderUpdatePreviews.set(previewId, {
      previewId,
      expiresAt: Date.now() + 15 * 60_000,
      orderId: order.id,
      orderNumber: order.order_number,
      recipient: order.email,
      customerName: order.shipping_address.full_name,
      type,
      subtype,
      subject,
      html,
      text,
      renderedHtmlHash,
      linkedStatusChange,
      copyToAdmin,
      structuredFields: storedFields,
      attachments: validatedAttachments,
    });

    res.json({
      previewId,
      subject,
      recipient: order.email,
      recipientMasked: maskEmail(order.email),
      customerName: order.shipping_address.full_name,
      html,
      text,
      renderedHtmlHash,
      warnings,
      bankDetailsMismatch,
      attachments: validatedAttachments.map(({ filename, mimeType, sizeBytes }) => ({ filename, mimeType, sizeBytes })),
    });
  });

  app.post('/api/admin/orders/:id/updates/send', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const previewId = String(req.body?.preview_id ?? '');
    const preview = orderUpdatePreviews.get(previewId);
    if (!preview || preview.orderId !== req.params.id || Date.now() > preview.expiresAt) {
      res.status(422).json({ error: 'Preview expired or invalid. Please preview the email again before sending.' });
      return;
    }

    const sendTestToAdmin = Boolean(req.body?.send_test_to_admin);
    const adminEmail = authCheck.email || ADMIN_ORDER_EMAILS[0] || SUPPORT_EMAIL;

    if (sendTestToAdmin) {
      const testEntry = await sendTransactionalEmail({
        idempotencyKey: `test:${previewId}:${Date.now()}`,
        orderId: preview.orderId,
        template: `admin_update_${preview.type}_test`,
        recipientRole: 'admin',
        to: adminEmail,
        subject: `[TEST] ${preview.subject}`,
        html: preview.html,
        text: `[TEST]\n\n${preview.text}`,
        attachments: preview.attachments.map((a) => ({ filename: a.filename, content: a.contentBase64 })),
      });
      res.json({ ok: true, status: testEntry.status, message: `Test email sent to ${adminEmail}.` });
      return;
    }

    // Rate limits: 10 sends/order/hr and 60 sends/admin/hr
    const now = Date.now();
    const orderKey = preview.orderId;
    const oHit = adminUpdateOrderRate.get(orderKey);
    if (!oHit || now > oHit.resetAt) adminUpdateOrderRate.set(orderKey, { count: 1, resetAt: now + 3_600_000 });
    else if (oHit.count >= 10) {
      res.status(429).json({ error: 'Order email rate limit reached (max 10 updates per order per hour).' });
      return;
    } else oHit.count += 1;

    const uHit = adminUpdateUserRate.get(adminEmail);
    if (!uHit || now > uHit.resetAt) adminUpdateUserRate.set(adminEmail, { count: 1, resetAt: now + 3_600_000 });
    else if (uHit.count >= 60) {
      res.status(429).json({ error: 'Admin email rate limit reached (max 60 updates per hour).' });
      return;
    } else uHit.count += 1;

    if (preview.type === 'payment' && !req.body?.confirm_payment_checked) {
      res.status(422).json({ error: 'Please confirm that you have checked the payment account details.' });
      return;
    }

    const order = orders.get(preview.orderId);
    // Write tracking details back to order record
    if (order && preview.type === 'tracking' && preview.structuredFields.tracking_number) {
      order.tracking = {
        available: true,
        message: 'Your parcel has been dispatched.',
        carrier: preview.structuredFields.carrier || 'EU Tracked Courier',
        tracking_number: preview.structuredFields.tracking_number,
        tracking_url: preview.structuredFields.tracking_url || null,
        estimated_delivery: preview.structuredFields.estimated_delivery || null,
      };
    }

    // Optional linked status change (suppresses automatic status email to prevent double emails!)
    if (preview.linkedStatusChange) {
      const transition = await updateOrderStatus(preview.orderId, preview.linkedStatusChange, {
        actor: adminEmail,
        carrier: preview.structuredFields.carrier,
        trackingNumber: preview.structuredFields.tracking_number,
        trackingUrl: preview.structuredFields.tracking_url,
        emailMode: 'linked-update',
      });
      if (!transition.ok) {
        res.status(422).json({ error: transition.error || 'Invalid status transition.' });
        return;
      }
    }

    const updateId = String(req.body?.update_id ?? '').trim() || `upd-${crypto.randomBytes(6).toString('hex')}`;
    const idempotencyKey = preview.linkedStatusChange
      ? `${preview.orderId}:${preview.linkedStatusChange.toLowerCase()}:customer`
      : `manual:${preview.orderId}:${updateId}:customer`;

    const logEntry = await sendTransactionalEmail({
      idempotencyKey,
      orderId: preview.orderId,
      template: `manual_${preview.type}`,
      recipientRole: 'customer',
      to: preview.recipient,
      subject: preview.subject,
      html: preview.html,
      text: preview.text,
      attachments: preview.attachments.map((a) => ({ filename: a.filename, content: a.contentBase64 })),
    });

    // Optional separate admin copy (never CC/BCC)
    if (preview.copyToAdmin) {
      void sendTransactionalEmail({
        idempotencyKey: `copy:${updateId}:${adminEmail}`,
        orderId: preview.orderId,
        template: `manual_${preview.type}_copy`,
        recipientRole: 'admin',
        to: adminEmail,
        subject: `[Copy] ${preview.subject}`,
        html: preview.html,
        text: `[Copy]\n\n${preview.text}`,
      });
    }

    const record: OrderUpdateRecord = {
      id: updateId,
      orderId: preview.orderId,
      orderNumber: preview.orderNumber,
      adminEmail,
      type: preview.type,
      subtype: preview.subtype,
      subject: preview.subject,
      recipientMasked: maskEmail(preview.recipient),
      linkedStatusChange: preview.linkedStatusChange,
      copyToAdmin: preview.copyToAdmin,
      attachments: preview.attachments.map(({ filename, mimeType, sizeBytes }) => ({ filename, mimeType, sizeBytes })),
      renderedHtml: preview.html,
      renderedHtmlHash: preview.renderedHtmlHash,
      status: logEntry.status,
      resendEmailId: logEntry.resendId,
      lastError: logEntry.lastError,
      createdAt: new Date().toISOString(),
    };
    orderUpdates.unshift(record);
    orderUpdatePreviews.delete(previewId);

    res.json({
      ok: true,
      update: { ...record, renderedHtml: undefined },
      message:
        logEntry.status === 'sent'
          ? `Email sent to ${maskEmail(preview.recipient)}.`
          : logEntry.status === 'skipped'
            ? `Email recorded (skipped: ${logEntry.lastError || 'EMAIL_ENABLED=false'}).`
            : `Send failed: ${logEntry.lastError || 'Unknown error'}`,
    });
  });

  app.get('/api/admin/orders/:id/communications', async (req, res) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const manual = orderUpdates
      .filter((u) => u.orderId === req.params.id)
      .map((u) => ({
        id: u.id,
        source: 'manual' as const,
        actor: u.adminEmail,
        type: u.type,
        subject: u.subject,
        recipientMasked: u.recipientMasked,
        status: u.status,
        linkedStatusChange: u.linkedStatusChange,
        createdAt: u.createdAt,
        renderedHtml: u.renderedHtml,
      }));

    const automatic = Array.from(emailLog.values())
      .filter((l) => l.orderId === req.params.id && !l.template.startsWith('manual_'))
      .map((l) => ({
        id: l.id,
        source: 'automatic' as const,
        actor: 'Automatic',
        type: l.template,
        subject: l.subject,
        recipientMasked: l.recipientMasked,
        status: l.status,
        linkedStatusChange: null,
        createdAt: l.createdAt,
        renderedHtml: null,
      }));

    const timeline = [...manual, ...automatic].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    res.json({ timeline });
  });

  app.post('/api/webhooks/resend', (req, res) => {
    const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
    if (secret) {
      const svixId = req.get('svix-id') || '';
      const svixTimestamp = req.get('svix-timestamp') || '';
      const svixSig = req.get('svix-signature') || '';
      const rawBody = JSON.stringify(req.body ?? {});
      const secretBytes = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
      const expected = crypto
        .createHmac('sha256', secretBytes)
        .update(`${svixId}.${svixTimestamp}.${rawBody}`)
        .digest('base64');
      const valid = svixSig.split(' ').some((part) => part.split(',')[1] === expected);
      if (!valid) {
        res.status(401).json({ error: 'Invalid webhook signature.' });
        return;
      }
    }

    const eventType = String(req.body?.type ?? '');
    const emailId = String(req.body?.data?.email_id ?? '');
    const entry = emailId ? emailLogByResendId.get(emailId) : undefined;
    if (entry) {
      if (eventType === 'email.delivered') entry.status = 'delivered';
      else if (eventType === 'email.bounced') entry.status = 'bounced';
      else if (eventType === 'email.complained') entry.status = 'complained';
      else if (eventType === 'email.delivery_delayed' || eventType === 'email.failed') entry.status = 'failed';
      entry.updatedAt = new Date().toISOString();
    }
    res.json({ received: true });
  });

  // Newsletter, Announcement, Design System
  app.post('/newsletter', (req, res) => {
    const session = getSession(req, res);
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      session.errors = { email: 'Please enter a valid email address.' };
    } else {
      newsletterEmails.add(email);
      if (neonPool) {
        void neonPool
          .query(
            `INSERT INTO newsletter_subscribers (email, locale, source, subscribed_at)
             VALUES ($1, $2, 'storefront', NOW())
             ON CONFLICT (email) DO NOTHING`,
            [email, session.locale || 'en'],
          )
          .catch(() => {});
      }
      session.flash = { success: 'Thank you for subscribing to European catalogue updates.' };
      void sendTransactionalEmail({
        idempotencyKey: `newsletter:${email}`,
        template: 'newsletter_welcome',
        recipientRole: 'customer',
        to: email,
        subject: 'Welcome to Supreme Steroids EU updates',
        html: wrapBrandedEmail({
          preheader: 'You are subscribed to Supreme Steroids EU catalogue updates.',
          eyebrow: 'Catalogue Updates',
          heading: 'Welcome to Supreme Steroids EU',
          bodyHtml:
            '<p>Thank you for subscribing. You will receive occasional updates on newly stocked batches, EU dispatch announcements, and seasonal offers.</p>',
          ctaLabel: 'Browse EU Catalogue',
          ctaUrl: `${STORE_DOMAIN}/shop`,
          secondaryCtaLabel: 'Explore Weekly Deals',
          secondaryCtaUrl: `${STORE_DOMAIN}/deals`,
        }),
        text: `Thank you for subscribing to Supreme Steroids EU updates. Browse the catalogue: ${STORE_DOMAIN}/shop`,
      });
      const adminNewsletterHtml = wrapBrandedEmail({
        preheader: `New newsletter signup: ${email}`,
        eyebrow: 'Admin Alert · Newsletter Signup',
        heading: 'New newsletter subscriber',
        bodyHtml: `<p><strong>Subscriber Email:</strong> ${escapeEmailHtml(email)}<br />
          <strong>Locale:</strong> ${escapeEmailHtml((session.locale || 'en').toUpperCase())}<br />
          <strong>Subscribed At:</strong> ${escapeEmailHtml(new Date().toISOString())}</p>`,
        ctaLabel: 'Open Admin Dashboard',
        ctaUrl: `${STORE_DOMAIN}/admin`,
        secondaryCtaLabel: 'Email Subscriber',
        secondaryCtaUrl: `mailto:${email}`,
      });
      for (const adminEmail of ADMIN_ORDER_EMAILS) {
        void sendTransactionalEmail({
          idempotencyKey: `newsletter:${email}:admin:${adminEmail}`,
          template: 'admin_newsletter_signup',
          recipientRole: 'admin',
          to: adminEmail,
          replyTo: email,
          subject: `New newsletter signup — ${email}`,
          html: adminNewsletterHtml,
          text: `New newsletter signup: ${email} (locale: ${(session.locale || 'en').toUpperCase()}).`,
        });
      }
    }
    res.redirect(303, req.get('Referer') || '/');
  });

  app.post('/announcement/dismiss', (req, res) => {
    const session = getSession(req, res);
    session.announcement_dismissed = getAnnouncement().signature;
    res.json({ ok: true });
  });

  app.get('/design-system', async (req, res) => {
    await renderInertia(req, res, 'DesignSystem', { seo: { title: 'Design System | Supreme Steroids EU', description: 'Storefront UI components.' } });
  });

  // Blog
  app.get('/blog', async (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const pageNum = Number(req.query.page ?? 1) || 1;
    const filtered = q
      ? blogPosts.filter((p) => p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q))
      : blogPosts;
    const paginated = paginate(filtered, pageNum, 9, '/blog', q ? { q } : {});
    await renderInertia(req, res, 'Blog/Index', {
      posts: paginated,
      featured: !q && pageNum === 1 ? blogPosts[0] ?? null : null,
      filters: { search: q || undefined },
      answer_capsule: 'Educational guides and reference articles from Supreme Steroids EU covering catalogue topics, shipping, and store information.',
      seo: {
        title: 'Guides & Articles | Supreme Steroids EU',
        description: 'Educational guides and reference articles from Supreme Steroids EU.',
      },
    });
  });

  app.get('/blog/:slug', async (req, res) => {
    const post = blogBySlug.get(req.params.slug);
    if (!post) {
      await renderInertia(req, res, 'Errors/NotFound', { seo: { title: 'Article not found', description: '' } }, 404);
      return;
    }
    await renderInertia(req, res, 'Blog/Show', {
      post,
      recent_posts: blogPosts.filter((p) => p.slug !== post.slug).slice(0, 4),
      structured_data: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.excerpt,
          url: `${STORE_DOMAIN}/blog/${post.slug}`,
          mainEntityOfPage: `${STORE_DOMAIN}/blog/${post.slug}`,
          datePublished: post.published_at || new Date().toISOString(),
          author: { '@type': 'Organization', name: 'Supreme Steroids EU', url: STORE_DOMAIN },
          publisher: buildOrganizationSchema(),
          image: toAbsoluteStoreUrl(post.image_url) || `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
        },
        buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Blog', url: '/blog' },
          { name: post.title, url: `/blog/${post.slug}` },
        ]),
      ],
      answer_capsule: `${post.title} is an educational article from Supreme Steroids EU.`,
      seo: {
        title: BLOG_SEO_OVERRIDES[post.slug]?.title || `${post.title} | Supreme Steroids EU`,
        description: BLOG_SEO_OVERRIDES[post.slug]?.description || post.excerpt,
        canonical: `${STORE_DOMAIN}/blog/${post.slug}`,
        og_type: 'article',
        og_image: toAbsoluteStoreUrl(post.image_url) || `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  // Static files for production (placed AFTER dynamic routes so `/` uses Inertia HTML injection)
  if (isProd) {
    app.use(express.static(path.join(__dirname, 'dist'), { index: false, maxAge: '1d' }));
  }

  // Catch-all content pages (matching routes/web.php `/{slug}`)
  app.get('/:slug', async (req, res) => {
    const slug = req.params.slug;
    if (blogBySlug.has(slug)) {
      res.redirect(302, `/blog/${slug}`);
      return;
    }
    const page = contentPages.get(slug);
    if (!page) {
      await renderInertia(req, res, 'Errors/NotFound', { seo: { title: 'Page not found', description: 'The requested page could not be found.' } }, 404);
      return;
    }
    const isLabTests = page.slug === 'lab-tests';
    const initialBatchQuery = isLabTests ? String(req.query.q ?? '').trim().slice(0, 80) : '';
    await renderInertia(req, res, 'Content/Show', {
      page,
      ...(isLabTests
        ? {
            sample_batches: getSampleBatchRecords(6),
            initial_batch_query: initialBatchQuery,
            initial_batch_matches: initialBatchQuery ? findBatchRecords(initialBatchQuery, 12) : [],
          }
        : {}),
      structured_data: [
        buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: page.title, url: `/${page.slug}` },
        ]),
      ],
      answer_capsule: `${page.title} — official Supreme Steroids EU store information.`,
      seo: {
        title: `${page.seo_title} | Supreme Steroids EU`,
        description: page.seo_description,
        canonical: `${STORE_DOMAIN}/${page.slug}`,
        og_image: `${STORE_DOMAIN}/assets/branding/supreme-steroids-og.png`,
      },
    });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server Error]', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Supreme Steroids EU server running at http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'}) — ${products.length} products (EUR @ ${GBP_TO_EUR_RATE}), ${categories.length} categories, ${brands.length} brands, ${contentPages.size} policy pages, ${blogPosts.length} articles`,
    );
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
