import express, { type Request, type Response, type NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);
const INERTIA_VERSION = 'supremesteroids-v1';
const FREE_SHIPPING_THRESHOLD = 300;
const BANK_TRANSFER_MINIMUM = 100;
const CURRENCY = 'GBP';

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
  tracking: { available: boolean; message: string };
}

interface CheckoutState {
  email?: string;
  shipping_destination?: AddressRecord;
  shipping_method_code?: string;
  payment_method?: string;
  buy_now_items?: CartLineRecord[] | null;
  acknowledged?: boolean;
}

interface SessionState {
  id: string;
  user_id: string | null;
  cart: CartLineRecord[];
  checkout: CheckoutState;
  guest_order_ids: string[];
  announcement_dismissed: string | null;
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
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .trim();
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
            question: String(item.name),
            answer: stripTags(String(item.acceptedAnswer.text)),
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
  return crypto.createHash('sha256').update(`ss-salt:${password}`).digest('hex');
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
// Seed In-Memory Store from Bundled Catalogue JSON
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
  const rec: CategoryRecord = {
    id: `cat-${idx + 1}`,
    name: cat.name,
    slug,
    parent_id: null,
    parent_slug: cat.parent_slug ?? null,
    description: `Browse authentic ${cat.name} formulations stocked by Supreme Steroids UK with discreet tracked delivery.`,
    image_url: null,
    is_featured: !cat.parent_slug,
    display_order: idx + 1,
  };
  categories.push(rec);
  categoryBySlug.set(slug, rec);
  categoryByName.set(cat.name.toLowerCase(), rec);
});

// Link parent_id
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
    description: `Official ${b.name} range available with batch verification and fast UK dispatch.`,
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

  // Ensure brand exists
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
          description: `Official ${p.brand.trim()} range available with batch verification and fast UK dispatch.`,
          logo_url: null,
          display_order: brands.length + 1,
        };
        brands.push(brandRec);
        brandBySlug.set(bSlug, brandRec);
      }
      brandByName.set(bKey, brandRec);
    }
  }

  // Ensure category exists
  let catRec: CategoryRecord | undefined;
  if (p.category && p.category.trim()) {
    const cKey = p.category.trim().toLowerCase();
    catRec = categoryByName.get(cKey);
    if (!catRec) {
      const cSlug = slugify(p.category);
      catRec = categoryBySlug.get(cSlug);
      if (!catRec) {
        const parentMatch = p.subcategory ? categoryByName.get(p.subcategory.trim().toLowerCase()) : undefined;
        catRec = {
          id: `cat-${categories.length + 1}`,
          name: p.category.trim(),
          slug: cSlug,
          parent_id: parentMatch?.id ?? null,
          parent_slug: parentMatch?.slug ?? null,
          description: `Browse authentic ${p.category.trim()} formulations stocked by Supreme Steroids UK.`,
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

  const price = typeof p.price === 'number' && Number.isFinite(p.price) && p.price > 0 ? p.price : 39.99;
  const compareAt =
    typeof p.compare_at_price === 'number' && p.compare_at_price > price
      ? p.compare_at_price
      : idx % 11 === 0
        ? Number((price * 1.18).toFixed(2))
        : null;

  const imgs = (p.images ?? [])
    .map((img, i) => {
      const encoded = encodeImageUrl(img.url);
      if (!encoded) return null;
      return {
        id: `img-${idx + 1}-${i + 1}`,
        url: encoded,
        alt_text: img.alt || p.name,
        is_primary: img.is_primary ?? i === 0,
        thumbnail_url: encoded,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const shortDesc =
    (p.description && p.description.trim()) ||
    `${p.name} from ${brandRec?.name || 'Supreme Steroids'}. Sealed, batch-verifiable catalogue product with discreet UK delivery.`;

  const attrs: Array<{ name: string; value: string }> = [];
  if (brandRec) attrs.push({ name: 'Brand', value: brandRec.name });
  if (catRec) attrs.push({ name: 'Category', value: catRec.name });
  if (p.subcategory) attrs.push({ name: 'Format', value: p.subcategory });

  const prod: ProductRecord = {
    id: `prod-${idx + 1}`,
    sku: p.sku || `SS-${String(idx + 1).padStart(4, '0')}`,
    name: p.name,
    slug,
    description: shortDesc,
    short_description: shortDesc,
    brand_id: brandRec?.id ?? null,
    brand_name: brandRec?.name ?? null,
    brand_slug: brandRec?.slug ?? null,
    category_id: catRec?.id ?? null,
    category_name: catRec?.name ?? null,
    category_slug: catRec?.slug ?? null,
    parent_category_id: catRec?.parent_id ?? null,
    price,
    compare_at_price: compareAt,
    currency: p.currency || CURRENCY,
    classification: p.classification || 'OTHER_LAWFUL_PRODUCT',
    is_featured: idx < 12 && imgs.length > 0,
    is_new: idx >= 12 && idx < 24 && imgs.length > 0,
    stock_qty: idx % 19 === 0 ? 0 : 12 + (idx % 25),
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

// Scraped content pages & blog posts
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
  { slug: 'bpc-157-uk', title: 'BPC 157 UK Guide' },
  { slug: 'thebsl24', title: 'The BSL 24' },
  { slug: 'xmas-updates', title: 'Holiday Updates' },
];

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
  const title = entry.title || slug.replace(/-/g, ' ');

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
      seo_title: entry.seo_title || title,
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
      featured_image_url: null,
      published_at: new Date(dateIso).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      published_at_iso: dateIso,
      reading_time: `${readMins} min read`,
      word_count: words,
      author: 'Supreme Steroids Editorial',
    };
    blogPosts.push(post);
    blogBySlug.set(slug, post);
  }
});

// Ensure all default policy pages exist in map
POLICY_SLUGS.forEach((p, idx) => {
  if (!contentPages.has(p.slug)) {
    contentPages.set(p.slug, {
      id: `policy-${idx + 1}`,
      slug: p.slug,
      title: p.title,
      content: `<p>${p.title} information for Supreme Steroids UK customers. For enquiries contact <a href="mailto:info@supremesteroid.uk">info@supremesteroid.uk</a>.</p>`,
      excerpt: `${p.title} — Supreme Steroids UK store information.`,
      seo_title: p.title,
      seo_description: `${p.title} — Supreme Steroids UK store information.`,
      is_placeholder: false,
    });
  }
});

if (faqs.length === 0) {
  faqs = [
    {
      id: 'faq-1',
      question: 'How long does UK shipping take?',
      answer: 'Most orders are processed within 24 hours. UK-wide tracked delivery usually takes 1–2 business days.',
    },
    {
      id: 'faq-2',
      question: 'Is packaging discreet?',
      answer: 'Yes. All orders are dispatched in plain, unbranded protective packaging with no reference to store contents.',
    },
    {
      id: 'faq-3',
      question: 'What payment methods are accepted?',
      answer: 'We support manual bank transfer (orders over £100) and cryptocurrency settlement with verification before dispatch.',
    },
  ];
}

// ---------------------------------------------------------------------------
// Shipping & Payment Config
// ---------------------------------------------------------------------------
const SHIPPING_METHODS = [
  {
    id: 'ship-uk-std',
    code: 'UK_STANDARD',
    name: 'UK Standard Delivery',
    rate: 10.0,
    rate_amount: '10.00',
    currency: CURRENCY,
    estimated_days: '2-4 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: true,
    zone: 'UK_DOMESTIC',
    description: 'Tracked Royal Mail delivery across the UK. Free on orders over £300.',
  },
  {
    id: 'ship-uk-exp',
    code: 'UK_EXPRESS',
    name: 'UK Express Delivery',
    rate: 15.0,
    rate_amount: '15.00',
    currency: CURRENCY,
    estimated_days: '1-2 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'UK_DOMESTIC',
    description: 'Priority next-day style dispatch in plain packaging.',
  },
  {
    id: 'ship-uk-disc',
    code: 'UK_DISCREET',
    name: 'UK Discreet Delivery',
    rate: 25.0,
    rate_amount: '25.00',
    currency: CURRENCY,
    estimated_days: '1-2 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'UK_DOMESTIC',
    description: 'Enhanced stealth double-boxed packaging with full tracking.',
  },
  {
    id: 'ship-eu',
    code: 'EUROPE_STANDARD',
    name: 'Europe Tracked Shipping',
    rate: 35.0,
    rate_amount: '35.00',
    currency: CURRENCY,
    estimated_days: '5-9 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'EUROPE',
    description: 'International tracked delivery to European destinations.',
  },
  {
    id: 'ship-intl',
    code: 'INTL_PRIORITY',
    name: 'International Priority Shipping',
    rate: 50.0,
    rate_amount: '50.00',
    currency: CURRENCY,
    estimated_days: '7-14 business days',
    is_discreet: true,
    is_eligible_for_free_threshold: false,
    zone: 'INTERNATIONAL',
    description: 'Priority worldwide tracked shipping.',
  },
];

const PAYMENT_INSTRUCTIONS = {
  bank_transfer: {
    account_name: process.env.BANK_ACCOUNT_NAME || 'Configure BANK_ACCOUNT_NAME',
    sort_code: process.env.BANK_SORT_CODE || 'Configure in server env',
    account_number: process.env.BANK_ACCOUNT_NUMBER || 'Configure in server env',
    bank_name: process.env.BANK_NAME || 'UK Bank Transfer',
    reference_hint: process.env.BANK_REFERENCE_HINT || 'Use your order number as the payment reference.',
  },
  crypto: {
    networks: [
      { code: 'BTC', label: 'Bitcoin (BTC)', address: process.env.CRYPTO_BTC_ADDRESS || 'Configured on checkout deployment' },
      { code: 'USDT_TRC20', label: 'Tether USDT (TRC-20)', address: process.env.CRYPTO_USDT_TRC20_ADDRESS || 'Configured on checkout deployment' },
    ],
    reference_hint: process.env.CRYPTO_REFERENCE_HINT || 'Submit the transaction hash after sending the exact order total.',
  },
};

const COUNTRIES = [
  { code: 'GB', name: 'United Kingdom' },
  { code: 'IE', name: 'Ireland' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'PL', name: 'Poland' },
  { code: 'SE', name: 'Sweden' },
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
];

const EUROPEAN_CODES = new Set(['IE', 'DE', 'FR', 'ES', 'IT', 'NL', 'PL', 'SE', 'BE', 'AT', 'PT', 'DK', 'FI', 'NO']);

function computeShippingRates(subtotal: number, countryCode: string) {
  const code = (countryCode || 'GB').toUpperCase();
  const zone = code === 'GB' ? 'UK_DOMESTIC' : EUROPEAN_CODES.has(code) ? 'EUROPE' : 'INTERNATIONAL';
  return SHIPPING_METHODS.filter((m) => m.zone === zone).map((m) => {
    const isFree = m.is_eligible_for_free_threshold && subtotal >= FREE_SHIPPING_THRESHOLD;
    const rate = isFree ? 0 : m.rate;
    return {
      ...m,
      rate,
      rate_amount: money(rate),
      is_free: isFree,
    };
  });
}

// ---------------------------------------------------------------------------
// In-Memory Sessions, Users, Orders
// ---------------------------------------------------------------------------
const sessions = new Map<string, SessionState>();
const users = new Map<string, UserRecord>();
const usersByEmail = new Map<string, UserRecord>();
const orders = new Map<string, OrderRecord>();
const newsletterEmails = new Set<string>();
const stockAlerts: Array<{ email: string; slug: string }> = [];
let orderSequence = 1001;

function getSession(req: Request, res: Response): SessionState {
  let sid = req.cookies?.ss_sid as string | undefined;
  if (!sid || !sessions.has(sid)) {
    sid = crypto.randomBytes(18).toString('hex');
    sessions.set(sid, {
      id: sid,
      user_id: null,
      cart: [],
      checkout: {},
      guest_order_ids: [],
      announcement_dismissed: null,
      flash: {},
      errors: {},
    });
    res.cookie('ss_sid', sid, { httpOnly: true, sameSite: 'lax', path: '/' });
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
function toProductCard(p: ProductRecord) {
  const isOnSale = p.compare_at_price !== null && p.compare_at_price > p.price;
  const discountPercent = isOnSale && p.compare_at_price
    ? Math.round(((p.compare_at_price - p.price) / p.compare_at_price) * 100)
    : null;
  const primaryImg = p.images.find((i) => i.is_primary) ?? p.images[0] ?? null;
  const inStock = p.stock_qty > 0;
  const badges: Array<{ code: string; label: string }> = [];
  if (isOnSale) badges.push({ code: 'sale', label: `-${discountPercent}%` });
  if (p.is_featured) badges.push({ code: 'featured', label: 'Featured' });
  if (p.is_new) badges.push({ code: 'new', label: 'New' });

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
      currency: p.currency,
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

  return {
    ...card,
    description: p.description,
    brand: p.brand_id ? { id: p.brand_id, name: p.brand_name!, slug: p.brand_slug! } : null,
    category: p.category_id ? { id: p.category_id, name: p.category_name!, slug: p.category_slug! } : null,
    images: p.images,
    variants: [],
    specifications: p.attributes,
    shipping_methods: computeShippingRates(0, 'GB'),
    ineligibility_reasons: p.stock_qty > 0 ? [] : ['Currently out of stock.'],
    highlights: [
      'Sealed manufacturer packaging',
      'Discreet tracked UK shipping',
      'Batch-verifiable sourcing',
    ],
    answer_capsule: `${p.name} is a ${p.category_name || 'catalogue'} listing from ${p.brand_name || 'Supreme Steroids'} with commercial specifications shown on this page; it does not include medical or dosing advice.`,
    content: {
      overview: p.description,
      manufacturer_information: p.brand_name ? `Sourced from ${p.brand_name} official distribution channels.` : null,
      packaging_information: 'Dispatched sealed inside plain protective packaging.',
      shipping_information: 'Orders before cutoff are prepared within 24 hours for UK tracked delivery.',
      answer_capsule: `${p.name} is listed in the Supreme Steroids UK catalogue with current pricing and availability.`,
    },
    faqs: faqs.slice(0, 4).map((f) => ({ question: f.question, answer: f.answer })),
    reviews: { average: null, count: 0, items: [] },
    breadcrumbs,
    structured_data: [],
    allow_stock_notification: true,
    is_preview: false,
  };
}

function buildCartPayload(lines: CartLineRecord[], sessionId: string) {
  const items = lines
    .map((line) => {
      const p = productById.get(line.product_id);
      if (!p) return null;
      const lineTotal = p.price * line.quantity;
      return {
        id: line.id,
        product_id: p.id,
        product_name: p.name,
        product_slug: p.slug,
        product_sku: p.sku,
        variant_id: line.variant_id,
        variant_name: null,
        unit_price: money(p.price),
        quantity: line.quantity,
        subtotal: money(lineTotal),
        line_total: money(lineTotal),
        image_url: p.images[0]?.url ?? null,
        is_eligible: p.stock_qty > 0,
        ineligibility_reasons: p.stock_qty > 0 ? [] : ['Out of stock'],
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = items.reduce((sum, item) => sum + Number(item.line_total), 0);
  const itemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  return {
    id: `cart-${sessionId.slice(0, 8)}`,
    items,
    totals: {
      subtotal_amount: money(subtotal),
      discount_amount: '0.00',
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
  const message = 'Pay with Bitcoin to get 20% off (discount applies at checkout) | Fast & Discreet Next-Day UK Delivery';
  return {
    enabled: true,
    dismissible: false,
    signature: crypto.createHash('sha256').update(message).digest('hex'),
    message,
  };
}

function buildSharedProps(session: SessionState) {
  const user = getCurrentUser(session);
  const fullCart = buildCartPayload(session.cart, session.id);
  const announcement = getAnnouncement();
  const flash = { ...session.flash };
  const errors = { ...session.errors };
  session.flash = {};
  session.errors = {};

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
    store: {
      name: 'Supreme Steroids',
      legal_name: 'Supreme Steroids',
      support_email: 'info@supremesteroid.uk',
      logo_url: '/assets/branding/supreme-steroids-logo.jpg',
      domain: 'https://supremesteroid.uk',
      address: {
        street: '8 King Street',
        locality: 'Hammersmith',
        city: 'London',
        postal_code: 'W6 9HW',
        country: 'United Kingdom',
        country_code: 'GB',
      },
      support_phone: null,
    },
    chrome: {
      announcement: session.announcement_dismissed === announcement.signature ? null : announcement,
      policies: POLICY_SLUGS.filter((p) => p.slug !== 'return-policy').map((p) => ({
        title: p.title,
        slug: p.slug,
        url: `/${p.slug}`,
      })),
      social: {},
      address: {
        street: '8 King Street',
        locality: 'Hammersmith',
        city: 'London',
        postal_code: 'W6 9HW',
        country: 'United Kingdom',
        country_code: 'GB',
      },
      support_phone: null,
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

function buildCheckoutPreview(session: SessionState, methodOverride?: string) {
  const lines = getActiveCheckoutLines(session);
  const cart = buildCartPayload(lines, session.id);
  const subtotal = Number(cart.totals.subtotal_amount);
  const country = session.checkout.shipping_destination?.country_code || 'GB';
  const rates = computeShippingRates(subtotal, country);
  const selectedCode = methodOverride || session.checkout.shipping_method_code || rates[0]?.code || 'UK_STANDARD';
  const selected = rates.find((r) => r.code === selectedCode) ?? rates[0];
  const shippingAmt = selected ? selected.rate : 0;
  return {
    cart,
    rates,
    selected,
    preview: {
      country_code: country,
      shipping_method_code: selected?.code ?? 'UK_STANDARD',
      items_subtotal: money(subtotal),
      discount: '0.00',
      shipping: money(shippingAmt),
      tax: '0.00',
      grand_total: money(subtotal + shippingAmt),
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

  async function renderInertia(
    req: Request,
    res: Response,
    component: string,
    pageProps: Record<string, unknown>,
    statusCode = 200,
  ) {
    const session = getSession(req, res);
    const shared = buildSharedProps(session);
    const mergedProps: Record<string, unknown> = { ...shared, ...pageProps };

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
      res.setHeader('X-Inertia', 'true');
      res.setHeader('Vary', 'X-Inertia');
      res.status(statusCode).json(page);
      return;
    }

    const seoTitle = (mergedProps.seo as { title?: string } | undefined)?.title;
    let template: string;
    if (vite) {
      const rawHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
      template = await vite.transformIndexHtml(req.originalUrl, rawHtml);
    } else {
      template = prodTemplate;
    }

    const scriptTag = `<div id="app"></div>\n<script data-page="app" type="application/json">${safeJsonForScript(page)}</script>`;
    let html = template.replace('<!--INERTIA_PAGE-->', scriptTag);
    html = html.replace('<!--INERTIA_HEAD-->', seoTitle ? `<title inertia>${seoTitle}</title>` : '');
    res.status(statusCode).set({ 'Content-Type': 'text/html' }).end(html);
  }

  // -------------------------------------------------------------------------
  // Operational / SEO Endpoints
  // -------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      runtime: 'node',
      products_loaded: products.length,
      categories_loaded: categories.length,
      brands_loaded: brands.length,
    });
  });

  app.get('/internal/readiness', (_req, res) => {
    res.json({ status: 'ready', mode: 'in-memory' });
  });

  app.get('/api/shipping-quote', (req, res) => {
    const subtotal = Number(req.query.subtotal ?? 0) || 0;
    const country = String(req.query.country ?? req.query.country_code ?? 'GB');
    res.json({ methods: computeShippingRates(subtotal, country), currency: CURRENCY });
  });

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /checkout\nDisallow: /cart\nDisallow: /account\n');
  });

  app.get('/sitemap.xml', (_req, res) => {
    const urls = [
      '/',
      '/shop',
      '/blog',
      ...categories.slice(0, 20).map((c) => `/category/${c.slug}`),
      ...products.slice(0, 50).map((p) => `/product/${p.slug}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
      .map((u) => `<url><loc>https://supremesteroid.uk${u}</loc></url>`)
      .join('')}</urlset>`;
    res.type('application/xml').send(xml);
  });

  // -------------------------------------------------------------------------
  // Catalogue JSON Helpers
  // -------------------------------------------------------------------------
  app.get('/search/suggest', (req, res) => {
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
    const raw = req.query.slugs;
    const slugs = typeof raw === 'string' ? raw.split(',').filter(Boolean) : Array.isArray(raw) ? raw.map(String) : [];
    const matched = slugs.map((s) => productBySlug.get(s)).filter((p): p is ProductRecord => Boolean(p));
    res.json({ products: matched.map(toProductCard) });
  });

  app.get('/catalogue/nav', (_req, res) => {
    res.json(buildNavPayload());
  });

  app.get('/catalogue/nav-highlights', (_req, res) => {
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
    res.json({ product: toProductDetail(prod) });
  });

  // -------------------------------------------------------------------------
  // Homepage
  // -------------------------------------------------------------------------
  app.get('/', async (req, res) => {
    const featured = products.filter((p) => p.is_featured).slice(0, 8);
    const newProducts = products.filter((p) => p.is_new).slice(0, 8);
    const saleProducts = products.filter((p) => p.compare_at_price && p.compare_at_price > p.price).slice(0, 8);
    const heroProducts = featured.slice(0, 3);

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
          eyebrow: 'Official Supreme Steroids UK Store',
          headline: 'Buy Oral & Injectable Steroids Online in the UK',
          description:
            'Dedicated UK source for authentic, lab-tested anabolic steroids, SARMs, peptides, and PCT products from leading pharmaceutical brands. Fast, discreet next-day delivery.',
          primary_cta: { label: 'Explore Catalogue', url: '/shop' },
          secondary_cta: { label: 'Browse Categories', url: '/#categories' },
          products: heroProducts.map(toProductCard),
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
          label: 'Verified Quality & Purity',
          heading: 'Authentic, Lab-Tested Performance Brands',
          body: 'Every compound in our catalogue is sourced directly from recognised pharmaceutical manufacturers including Pharmaqo Labs, Proper Labs, Beligas, and Deus Medical. Fully sealed, batch-verifiable, and compliant.',
          cta: { label: 'View Full Catalogue', url: '/shop' },
          image_url: heroProducts[0]?.images[0]?.url ?? null,
        },
        trustItems: [
          { title: 'Lab-Tested & Certified', body: 'All products are independently lab-tested for purity, potency, and safety from registered manufacturers.' },
          { title: 'Discreet Next-Day UK Shipping', body: 'Orders are dispatched in plain, secure packaging with tracking provided for 100% peace of mind.' },
          { title: 'Convenient Payment Methods', body: 'Flexible and secure payments including bank transfers and crypto with verification.' },
          { title: 'Leading Verified Brands', body: 'Official stockist for Pharmaqo Labs, Proper Labs, IMUSCLE SARMs, Beligas Pharmaceuticals, and more.' },
          { title: 'Expert Guidance & Support', body: 'Transparent composition details and responsive customer support.' },
        ],
        shipping: {
          currency: CURRENCY,
          free_shipping_threshold: money(FREE_SHIPPING_THRESHOLD),
          methods: computeShippingRates(0, 'GB'),
        },
        faqs,
        reviews: [],
        newsletter: {
          heading: 'Catalogue updates',
          body: 'Receive occasional emails about published products and store information. Consent is required.',
        },
        answer_capsule:
          'Supreme Steroids is a UK online storefront listing compliance-reviewed catalogue products, brands, and educational guides. Shop published items with clear specifications, UK shipping options, and discreet fulfilment.',
        sections: [
          { key: 'hero', enabled: true, position: 10 },
          { key: 'featured', enabled: true, position: 20 },
          { key: 'new', enabled: true, position: 30 },
          { key: 'offers', enabled: true, position: 40 },
          { key: 'categories', enabled: true, position: 50 },
          { key: 'intent', enabled: true, position: 60 },
          { key: 'brands', enabled: true, position: 70 },
          { key: 'editorial', enabled: true, position: 80 },
          { key: 'trust', enabled: true, position: 90 },
          { key: 'shipping', enabled: true, position: 100 },
          { key: 'faq', enabled: true, position: 110 },
          { key: 'newsletter', enabled: true, position: 120 },
        ],
      },
      featuredProducts: featured.map(toProductCard),
      structured_data: [],
      seo: {
        title: 'Supreme Steroids: Buy Oral and Injectable Steroids Online',
        description:
          'Buy oral and injectable Supreme Steroids online in the UK. SupremeSteroids offers Testosterone, bulking, cutting, and PCT with fast delivery.',
        canonical: 'https://supremesteroid.uk/',
      },
    });
  });

  // -------------------------------------------------------------------------
  // Catalogue Listings
  // -------------------------------------------------------------------------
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

    if (availability === 'in_stock') {
      filtered = filtered.filter((p) => p.stock_qty > 0);
    }
    if (minPrice !== null && Number.isFinite(minPrice)) {
      filtered = filtered.filter((p) => p.price >= minPrice);
    }
    if (maxPrice !== null && Number.isFinite(maxPrice)) {
      filtered = filtered.filter((p) => p.price <= maxPrice);
    }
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

    await renderInertia(req, res, 'Catalogue/Index', {
      heading,
      listing_kind: listingKind,
      listing_path: basePath,
      result_count: paginated.total,
      breadcrumbs,
      structured_data: [],
      context: contextObj
        ? {
            type: listingKind,
            name: contextObj.name,
            description: contextObj.description,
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
      answer_capsule: `${heading} — browse ${paginated.total} published catalogue listings from Supreme Steroids UK with confirmed pricing and stock status.`,
      seo: {
        title: `${heading} | Supreme Steroids`,
        description: contextObj?.description || `Shop ${heading} at Supreme Steroids UK.`,
      },
    });
  }

  app.get('/catalogue', (_req, res) => res.redirect(301, '/shop'));
  app.get('/shop', (req, res) => renderListing(req, res, 'Shop', 'shop'));
  app.get('/search', (req, res) => {
    const term = String(req.query.q ?? req.query.search ?? '').trim();
    renderListing(req, res, term ? `Search results for “${term}”` : 'Search', 'search');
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
      seo: { title: 'Compare products', description: 'Compare catalogue items.' },
    });
  });

  app.get('/product/:slug', async (req, res) => {
    const prod = productBySlug.get(req.params.slug);
    if (!prod) {
      await renderInertia(req, res, 'Errors/NotFound', { seo: { title: 'Not Found', description: 'Product not found.' } }, 404);
      return;
    }
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    const sameCategory = products.filter((p) => p.id !== prod.id && p.category_id === prod.category_id);
    const sameBrand = products.filter((p) => p.id !== prod.id && p.brand_id === prod.brand_id && p.category_id !== prod.category_id);
    const fallback = products.filter((p) => p.id !== prod.id && p.is_featured);

    await renderInertia(req, res, 'Catalogue/Show', {
      product: toProductDetail(prod),
      related_groups: {
        related: sameCategory.slice(0, 4).map(toProductCard),
        alternative: sameBrand.slice(0, 4).map(toProductCard),
        complementary: fallback.slice(0, 4).map(toProductCard),
      },
      wishlistProductIds: user ? Array.from(user.wishlist) : [],
      preview: false,
      seo: {
        title: `${prod.name} | Supreme Steroids`,
        description: prod.short_description,
        og_image: prod.images[0]?.url ?? null,
      },
    });
  });

  app.post('/product/:slug/notify', (req, res) => {
    const session = getSession(req, res);
    const email = String(req.body?.email ?? '').trim();
    if (!email) {
      session.errors = { email: 'Please enter a valid email address.' };
    } else {
      stockAlerts.push({ email, slug: req.params.slug });
      session.flash = { success: 'We will email that address if this item becomes available.' };
    }
    res.redirect(303, `/product/${req.params.slug}`);
  });

  app.post('/product/:slug/reviews', (req, res) => {
    const session = getSession(req, res);
    session.flash = { success: 'Your review was submitted and is awaiting moderation.' };
    res.redirect(303, `/product/${req.params.slug}`);
  });

  // -------------------------------------------------------------------------
  // Cart
  // -------------------------------------------------------------------------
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
    res.json({ message: 'Added to cart.', cart: buildCartPayload(session.cart, session.id) });
  });

  app.patch('/cart/items/:id', (req, res) => {
    const session = getSession(req, res);
    const qty = Math.max(0, Number(req.body?.quantity ?? 1) || 0);
    const idx = session.cart.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ message: 'Cart item not found.' });
      return;
    }
    if (qty <= 0) {
      session.cart.splice(idx, 1);
    } else {
      session.cart[idx].quantity = qty;
    }
    res.json({ message: 'Cart updated.', cart: buildCartPayload(session.cart, session.id) });
  });

  app.delete('/cart/items/:id', (req, res) => {
    const session = getSession(req, res);
    session.cart = session.cart.filter((i) => i.id !== req.params.id);
    res.json({ message: 'Removed from cart.', cart: buildCartPayload(session.cart, session.id) });
  });

  app.delete('/cart', (req, res) => {
    const session = getSession(req, res);
    session.cart = [];
    res.json({ message: 'Cart cleared.', cart: buildCartPayload(session.cart, session.id) });
  });

  // -------------------------------------------------------------------------
  // Checkout Pipeline
  // -------------------------------------------------------------------------
  app.post('/checkout/buy-now', (req, res) => {
    const session = getSession(req, res);
    const productId = String(req.body?.product_id ?? '');
    const qty = Math.max(1, Number(req.body?.quantity ?? 1) || 1);
    if (!productById.has(productId)) {
      res.status(422).json({ message: 'Product unavailable.' });
      return;
    }
    session.checkout.buy_now_items = [{ id: 'buy-now', product_id: productId, variant_id: null, quantity: qty }];
    if (req.get('Accept')?.includes('application/json') && req.get('X-Inertia') !== 'true') {
      res.json({ ok: true, redirect: '/checkout' });
      return;
    }
    res.redirect(303, '/checkout');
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
    const email = user?.email || String(req.body?.email ?? '').trim();
    const dest = req.body?.shipping_destination ?? {};
    const errors: Record<string, string> = {};
    if (!email) errors.email = 'Please enter your email.';
    if (!dest.full_name) errors['shipping_destination.full_name'] = 'Please enter the delivery name.';
    if (!dest.address_line_1) errors['shipping_destination.address_line_1'] = 'Please enter the first line of the delivery address.';
    if (!dest.city) errors['shipping_destination.city'] = 'Please enter the delivery city.';
    if (!dest.postal_code) errors['shipping_destination.postal_code'] = 'Please enter the delivery postcode.';
    if (!dest.phone) errors['shipping_destination.phone'] = 'Please enter a phone number for delivery.';

    if (Object.keys(errors).length > 0) {
      session.errors = errors;
      res.redirect(303, '/checkout');
      return;
    }

    session.checkout.email = email;
    session.checkout.shipping_destination = {
      id: 'dest-1',
      full_name: String(dest.full_name),
      address_line_1: String(dest.address_line_1),
      address_line_2: dest.address_line_2 ? String(dest.address_line_2) : '',
      city: String(dest.city),
      postal_code: String(dest.postal_code),
      country_code: String(dest.country_code || 'GB'),
      phone: String(dest.phone),
    };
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
    session.checkout.shipping_method_code = String(req.body?.shipping_method_code || 'UK_STANDARD');
    res.redirect(303, '/checkout/payment');
  });

  app.get('/checkout/payment', async (req, res) => {
    const session = getSession(req, res);
    const { cart, selected, preview } = buildCheckoutPreview(session);
    if (cart.items.length === 0) {
      res.redirect(303, '/shop');
      return;
    }
    const grandTotal = Number(preview.grand_total);
    const paymentMethods = [
      ...(grandTotal >= BANK_TRANSFER_MINIMUM
        ? [
            {
              code: 'BANK_TRANSFER',
              name: 'Manual Bank Transfer',
              description: 'Pay by bank transfer using the account details shown after you place the order.',
            },
          ]
        : []),
      {
        code: 'CRYPTOCURRENCY',
        name: 'Manual Cryptocurrency',
        description: 'Pay using a supported cryptocurrency network. Settlement is reviewed before dispatch.',
      },
    ];
    await renderInertia(req, res, 'Checkout/Payment', {
      paymentMethods,
      payment_method_notice:
        grandTotal < BANK_TRANSFER_MINIMUM
          ? `Bank transfer is available on orders of £${BANK_TRANSFER_MINIMUM.toFixed(0)} or more. Select cryptocurrency below.`
          : null,
      paymentInstructions: PAYMENT_INSTRUCTIONS,
      selectedShippingMethod: selected,
      checkoutPreview: preview,
      checkout: {
        items: cart.items,
        shipping_destination: session.checkout.shipping_destination,
        payment_method: session.checkout.payment_method ?? paymentMethods[0]?.code,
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

  app.post('/checkout/payment', (req, res) => {
    const session = getSession(req, res);
    session.checkout.payment_method = String(req.body?.payment_method || 'CRYPTOCURRENCY');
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
    const { cart, selected, preview } = buildCheckoutPreview(session);
    if (cart.items.length === 0) {
      res.redirect(303, '/shop');
      return;
    }

    const method = String(req.body?.payment_method || session.checkout.payment_method || 'CRYPTOCURRENCY');
    const orderId = `ord-${crypto.randomBytes(6).toString('hex')}`;
    const orderNumber = `SS-${orderSequence++}`;
    const nowIso = new Date().toISOString();

    const order: OrderRecord = {
      id: orderId,
      order_number: orderNumber,
      user_id: user?.id ?? null,
      email: session.checkout.email || user?.email || 'guest@example.com',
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
      shipping_method: selected?.name ?? 'UK Standard Delivery',
      shipping_method_code: selected?.code ?? 'UK_STANDARD',
      shipping_address: session.checkout.shipping_destination ?? {
        id: 'dest-1',
        full_name: 'Guest Customer',
        address_line_1: 'N/A',
        city: 'London',
        postal_code: 'W6 9HW',
        country_code: 'GB',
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
          method_label: method === 'BANK_TRANSFER' ? 'Manual Bank Transfer' : 'Manual Cryptocurrency',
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
        { key: 'dispatched', label: 'Dispatched', reached: false, at: null },
      ],
      tracking: { available: false, message: 'Tracking details appear once your order is dispatched.' },
    };

    orders.set(order.id, order);
    session.guest_order_ids.unshift(order.id);
    if (session.checkout.buy_now_items) {
      session.checkout.buy_now_items = null;
    } else {
      session.cart = [];
    }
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
      paymentInstructions: PAYMENT_INSTRUCTIONS,
      checkout_step: 'confirmation',
      checkout_steps: buildCheckoutSteps('confirmation'),
    });
  });

  // -------------------------------------------------------------------------
  // Auth & Account
  // -------------------------------------------------------------------------
  app.get('/login', async (req, res) => {
    await renderInertia(req, res, 'Auth/Login', { seo: { title: 'Sign in', description: 'Sign in to your account.' } });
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
    await renderInertia(req, res, 'Auth/Register', { seo: { title: 'Create account', description: 'Register an account.' } });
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
    await renderInertia(req, res, 'Auth/ForgotPassword', { seo: { title: 'Forgot password', description: 'Reset password.' } });
  });

  app.post('/forgot-password', (req, res) => {
    const session = getSession(req, res);
    session.flash = { success: 'If that email exists, a reset link would be sent in production.' };
    res.redirect(303, '/forgot-password');
  });

  app.get('/account', async (req, res) => {
    const session = getSession(req, res);
    const user = getCurrentUser(session);
    if (!user) {
      res.redirect(303, '/login');
      return;
    }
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
      country_code: String(req.body?.country_code ?? 'GB'),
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
    if (!user) {
      res.redirect(303, '/login');
      return;
    }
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
    await renderInertia(req, res, 'Orders/Show', { order, paymentInstructions: PAYMENT_INSTRUCTIONS });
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
  });

  // -------------------------------------------------------------------------
  // Newsletter, Announcement, Design System
  // -------------------------------------------------------------------------
  app.post('/newsletter', (req, res) => {
    const session = getSession(req, res);
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!email.includes('@')) {
      session.errors = { email: 'Please enter a valid email address.' };
    } else {
      newsletterEmails.add(email);
      session.flash = { success: 'Thank you for subscribing to catalogue updates.' };
    }
    res.redirect(303, req.get('Referer') || '/');
  });

  app.post('/announcement/dismiss', (req, res) => {
    const session = getSession(req, res);
    session.announcement_dismissed = getAnnouncement().signature;
    res.json({ ok: true });
  });

  app.get('/design-system', async (req, res) => {
    await renderInertia(req, res, 'DesignSystem', { seo: { title: 'Design System', description: 'Storefront UI components.' } });
  });

  // -------------------------------------------------------------------------
  // Blog
  // -------------------------------------------------------------------------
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
      answer_capsule: 'Educational guides and reference articles from Supreme Steroids UK covering catalogue topics, shipping, and store information.',
      seo: {
        title: 'Guides & Articles | Supreme Steroids',
        description: 'Educational guides and reference articles from Supreme Steroids UK.',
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
      structured_data: [],
      answer_capsule: `${post.title} is an educational article from Supreme Steroids UK.`,
      seo: { title: `${post.title} | Supreme Steroids`, description: post.excerpt },
    });
  });

  // Static files for production (placed AFTER dynamic routes so `/` uses Inertia HTML injection)
  if (isProd) {
    app.use(express.static(path.join(__dirname, 'dist'), { index: false }));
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
    await renderInertia(req, res, 'Content/Show', {
      page,
      answer_capsule: `${page.title} — official Supreme Steroids UK store information.`,
      seo: { title: `${page.seo_title} | Supreme Steroids`, description: page.seo_description },
    });
  });

  // Error middleware
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server Error]', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Supreme Steroids server running at http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'}) — ${products.length} products, ${categories.length} categories, ${brands.length} brands, ${blogPosts.length} articles`,
    );
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
