#!/usr/bin/env node
/**
 * Full Neon PostgreSQL Migration Script for Supreme Steroids EU
 *
 * Transfers ALL structured data, configs, pages, blog posts, and binary image assets
 * (both local branding/editorial/aistudio images and all remote product images) into Neon PostgreSQL.
 *
 * Usage:
 *   node scripts/migrate-to-neon.mjs
 *
 * Requires DATABASE_URL or DATABASE_URL_UNPOOLED in environment or local .env file.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const GBP_TO_EUR_RATE = 1.17;
const IMAGE_CONCURRENCY = 12;
const FETCH_TIMEOUT_MS = 25000;
const FETCH_RETRIES = 2;

const POLICY_SLUGS = new Set([
  'faq',
  'bpc-157-uk',
  'thebsl24',
  'terms-conditions',
  'return-policy',
  'xmas-updates',
  'about',
  'contact',
  'shipping',
  'privacy-policy',
]);

// ---------------------------------------------------------------------------
// Load .env if DATABASE_URL not already in process.env
// ---------------------------------------------------------------------------
function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const CONNECTION_STRING = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!CONNECTION_STRING) {
  console.error('ERROR: DATABASE_URL or DATABASE_URL_UNPOOLED is not set in environment or .env');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function convertGbpToEur(gbp) {
  if (gbp === null || gbp === undefined || Number.isNaN(Number(gbp))) return null;
  return Math.round(Number(gbp) * GBP_TO_EUR_RATE * 100) / 100;
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function makeAssetId(prefix, key) {
  const hash = crypto.createHash('sha256').update(String(key)).digest('hex').slice(0, 16);
  return `${prefix}-${hash}`;
}

function guessMimeType(filename, headerContentType) {
  if (headerContentType) {
    const clean = String(headerContentType).split(';')[0].trim().toLowerCase();
    if (clean.startsWith('image/')) return clean;
  }
  const ext = path.extname(filename || '').toLowerCase();
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    case '.ico':
      return 'image/x-icon';
    case '.avif':
      return 'image/avif';
    default:
      return 'application/octet-stream';
  }
}

function encodeImageUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    // Encode each path segment safely without double-encoding already-encoded sequences
    u.pathname = u.pathname
      .split('/')
      .map((seg) => {
        try {
          return encodeURIComponent(decodeURIComponent(seg));
        } catch {
          return encodeURIComponent(seg);
        }
      })
      .join('/');
    return u.toString();
  } catch {
    return encodeURI(rawUrl);
  }
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function walkImages(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkImages(full, out);
    } else if (/\.(png|jpe?g|webp|gif|svg|ico|avif)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

async function fetchImageBuffer(rawUrl) {
  const encoded = encodeImageUrl(rawUrl);
  let lastErr = null;
  for (let attempt = 0; attempt <= FETCH_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(encoded, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; SupremeSteroidsEU-Migrator/1.0)',
          Accept: 'image/*,*/*;q=0.8',
        },
        redirect: 'follow',
      });
      clearTimeout(timer);
      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status}`);
        if (res.status === 404 || res.status === 410) break;
        continue;
      }
      const arr = await res.arrayBuffer();
      const buf = Buffer.from(arr);
      if (buf.length === 0) {
        lastErr = new Error('Empty body');
        continue;
      }
      const contentType = res.headers.get('content-type') || '';
      return { buf, contentType, status: res.status };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
  }
  return { error: lastErr ? String(lastErr.message || lastErr) : 'Unknown error' };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function runner() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => runner());
  await Promise.all(workers);
  return results;
}

// ---------------------------------------------------------------------------
// Schema DDL
// ---------------------------------------------------------------------------
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS categories (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  parent_slug TEXT,
  level INT DEFAULT 1,
  source_url TEXT,
  display_order INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS brands (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_url TEXT,
  display_order INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  slug TEXT PRIMARY KEY,
  sku TEXT,
  source_product_reference TEXT,
  name TEXT NOT NULL,
  brand_name TEXT,
  brand_slug TEXT,
  category_name TEXT,
  category_slug TEXT,
  subcategory TEXT,
  price_gbp NUMERIC(10, 2),
  compare_at_price_gbp NUMERIC(10, 2),
  price_eur NUMERIC(10, 2),
  compare_at_price_eur NUMERIC(10, 2),
  currency TEXT DEFAULT 'EUR',
  classification TEXT,
  source_url TEXT,
  description TEXT,
  stock_qty INT DEFAULT 50,
  sort_order INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category_slug ON products(category_slug);
CREATE INDEX IF NOT EXISTS idx_products_brand_slug ON products(brand_slug);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  filename TEXT NOT NULL,
  original_url TEXT UNIQUE,
  local_path TEXT,
  mime_type TEXT NOT NULL,
  size_bytes INT NOT NULL,
  sha256 TEXT NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_assets_kind ON media_assets(kind);
CREATE INDEX IF NOT EXISTS idx_media_assets_sha256 ON media_assets(sha256);

CREATE TABLE IF NOT EXISTS product_images (
  id SERIAL PRIMARY KEY,
  product_slug TEXT NOT NULL REFERENCES products(slug) ON DELETE CASCADE,
  media_asset_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  original_url TEXT,
  alt_text TEXT,
  is_primary BOOLEAN DEFAULT FALSE,
  sort_order INT DEFAULT 0,
  UNIQUE(product_slug, media_asset_id)
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_slug ON product_images(product_slug);

CREATE TABLE IF NOT EXISTS pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  seo_title TEXT,
  seo_description TEXT,
  excerpt TEXT,
  content_html TEXT,
  source_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blog_posts (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  excerpt TEXT,
  content_html TEXT,
  featured_image_asset_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
  featured_image_url TEXT,
  author TEXT,
  word_count INT DEFAULT 0,
  reading_time TEXT,
  published_at TIMESTAMPTZ,
  source_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_configs (
  key TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'seo',
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Operational persistence tables for live storefront
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  currency TEXT NOT NULL DEFAULT 'EUR',
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  shipping_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total NUMERIC(10, 2) NOT NULL DEFAULT 0,
  customer_email TEXT,
  customer_name TEXT,
  shipping_address JSONB,
  payment_method TEXT,
  tracking_number TEXT,
  notes TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_slug TEXT,
  sku TEXT,
  name TEXT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  line_total NUMERIC(10, 2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS order_updates (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT,
  subject TEXT,
  message_html TEXT,
  sent_to TEXT,
  resend_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS email_logs (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  recipient TEXT NOT NULL,
  subject TEXT,
  template TEXT,
  status TEXT DEFAULT 'sent',
  resend_id TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wholesale_invoices (
  id TEXT PRIMARY KEY,
  reference TEXT UNIQUE,
  customer_email TEXT,
  customer_name TEXT,
  company_name TEXT,
  currency TEXT DEFAULT 'EUR',
  subtotal NUMERIC(10, 2),
  discount_pct NUMERIC(5, 2),
  total NUMERIC(10, 2),
  items JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wholesale_inquiries (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT,
  company TEXT,
  country TEXT,
  message TEXT,
  estimated_volume TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  product_slug TEXT REFERENCES products(slug) ON DELETE CASCADE,
  author_name TEXT,
  rating INT NOT NULL,
  title TEXT,
  body TEXT,
  verified_purchase BOOLEAN DEFAULT FALSE,
  approved BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  email TEXT PRIMARY KEY,
  locale TEXT DEFAULT 'en',
  source TEXT DEFAULT 'storefront',
  subscribed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stock_alerts (
  id SERIAL PRIMARY KEY,
  product_slug TEXT NOT NULL,
  email TEXT NOT NULL,
  notified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(product_slug, email)
);
`;

// ---------------------------------------------------------------------------
// Main Migration
// ---------------------------------------------------------------------------
async function main() {
  const startedAt = Date.now();
  const pool = new pg.Pool({
    connectionString: CONNECTION_STRING,
    ssl: { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 20000,
  });

  try {
    console.log('1/7 Connecting to Neon PostgreSQL & applying schema...');
    const ping = await pool.query('SELECT current_database() AS db, version() AS ver');
    console.log(`    Connected to "${ping.rows[0].db}" (${ping.rows[0].ver.split(',')[0]})`);
    await pool.query(SCHEMA_SQL);
    console.log('    Schema ready.');

    // -----------------------------------------------------------------------
    // 2/7 Load & upsert local images (public/favicon.ico, public/assets, src/assets)
    // -----------------------------------------------------------------------
    console.log('2/7 Uploading local branding, editorial, and UI images to Neon BYTEA...');
    const localFiles = [
      ...(fs.existsSync(path.join(ROOT, 'public/favicon.ico'))
        ? [path.join(ROOT, 'public/favicon.ico')]
        : []),
      ...walkImages(path.join(ROOT, 'public/assets')),
      ...walkImages(path.join(ROOT, 'src/assets')),
    ];

    const localUrlToAssetId = new Map();
    let localBytes = 0;

    for (const absPath of localFiles) {
      const relPath = path.relative(ROOT, absPath).replace(/\\/g, '/');
      const buf = fs.readFileSync(absPath);
      const hash = sha256(buf);
      const filename = path.basename(absPath);
      const mimeType = guessMimeType(filename);
      const publicUrl = relPath.startsWith('public/') ? '/' + relPath.slice('public/'.length) : '/' + relPath;

      let kind = 'other_image';
      if (relPath.includes('/branding/') || filename === 'favicon.ico') kind = 'branding';
      else if (relPath.includes('/editorial/')) kind = 'editorial';
      else if (relPath.includes('/aistudio/')) kind = 'aistudio';
      else if (relPath.startsWith('src/assets/')) kind = 'src_asset';

      const id = makeAssetId('local', relPath);
      await pool.query(
        `INSERT INTO media_assets (id, kind, filename, original_url, local_path, mime_type, size_bytes, sha256, data, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
         ON CONFLICT (id) DO UPDATE SET
           kind = EXCLUDED.kind,
           filename = EXCLUDED.filename,
           original_url = EXCLUDED.original_url,
           local_path = EXCLUDED.local_path,
           mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes,
           sha256 = EXCLUDED.sha256,
           data = EXCLUDED.data,
           updated_at = NOW()`,
        [id, kind, filename, publicUrl, relPath, mimeType, buf.length, hash, buf]
      );
      localUrlToAssetId.set(publicUrl, id);
      localBytes += buf.length;
    }
    console.log(
      `    Uploaded ${localFiles.length} local image files (${(localBytes / (1024 * 1024)).toFixed(2)} MB).`
    );

    // -----------------------------------------------------------------------
    // 3/7 Upsert Categories, Brands, and Products
    // -----------------------------------------------------------------------
    console.log('3/7 Migrating categories, brands, and products...');
    const cataloguePath = path.join(ROOT, 'storage/app/catalogue-import/reference-full-catalogue.json');
    const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));

    const categories = catalogue.categories || [];
    for (let i = 0; i < categories.length; i++) {
      const c = categories[i];
      await pool.query(
        `INSERT INTO categories (slug, name, path, parent_slug, level, source_url, display_order, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           path = EXCLUDED.path,
           parent_slug = EXCLUDED.parent_slug,
           level = EXCLUDED.level,
           source_url = EXCLUDED.source_url,
           display_order = EXCLUDED.display_order,
           updated_at = NOW()`,
        [c.slug, c.name, c.path || c.slug, c.parent_slug || null, c.level || 1, c.url || null, i]
      );
    }

    const brands = catalogue.brands || [];
    for (let i = 0; i < brands.length; i++) {
      const b = brands[i];
      await pool.query(
        `INSERT INTO brands (slug, name, source_url, display_order, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           source_url = EXCLUDED.source_url,
           display_order = EXCLUDED.display_order,
           updated_at = NOW()`,
        [b.slug, b.name, b.url || null, i]
      );
    }

    const products = catalogue.products || [];
    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      const priceGbp = p.price !== null && p.price !== undefined ? Number(p.price) : null;
      const compareGbp =
        p.compare_at_price !== null && p.compare_at_price !== undefined ? Number(p.compare_at_price) : null;
      const priceEur = convertGbpToEur(priceGbp);
      const compareEur = convertGbpToEur(compareGbp);
      const brandSlug = p.brand ? slugify(p.brand) : null;
      const categorySlug = p.category ? slugify(p.category) : null;

      await pool.query(
        `INSERT INTO products (
           slug, sku, source_product_reference, name, brand_name, brand_slug,
           category_name, category_slug, subcategory,
           price_gbp, compare_at_price_gbp, price_eur, compare_at_price_eur,
           currency, classification, source_url, description, sort_order, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NOW())
         ON CONFLICT (slug) DO UPDATE SET
           sku = EXCLUDED.sku,
           source_product_reference = EXCLUDED.source_product_reference,
           name = EXCLUDED.name,
           brand_name = EXCLUDED.brand_name,
           brand_slug = EXCLUDED.brand_slug,
           category_name = EXCLUDED.category_name,
           category_slug = EXCLUDED.category_slug,
           subcategory = EXCLUDED.subcategory,
           price_gbp = EXCLUDED.price_gbp,
           compare_at_price_gbp = EXCLUDED.compare_at_price_gbp,
           price_eur = EXCLUDED.price_eur,
           compare_at_price_eur = EXCLUDED.compare_at_price_eur,
           currency = EXCLUDED.currency,
           classification = EXCLUDED.classification,
           source_url = EXCLUDED.source_url,
           description = EXCLUDED.description,
           sort_order = EXCLUDED.sort_order,
           updated_at = NOW()`,
        [
          p.slug,
          p.sku || null,
          p.source_product_reference || null,
          p.name,
          p.brand || null,
          brandSlug,
          p.category || null,
          categorySlug,
          p.subcategory || null,
          priceGbp,
          compareGbp,
          priceEur,
          compareEur,
          'EUR',
          p.classification || null,
          p.source_url || null,
          p.description || null,
          i,
        ]
      );
    }
    console.log(
      `    Upserted ${categories.length} categories, ${brands.length} brands, ${products.length} products.`
    );

    // -----------------------------------------------------------------------
    // 4/7 Download & Store ALL Remote Product Images into Neon BYTEA
    // -----------------------------------------------------------------------
    const uniqueRemoteUrls = new Map();
    const productImageLinks = [];
    for (const p of products) {
      const imgs = Array.isArray(p.images) ? p.images : [];
      imgs.forEach((img, idx) => {
        const url = String(img?.url || '').trim();
        if (!url) return;
        const assetId = makeAssetId('prod', url);
        if (!uniqueRemoteUrls.has(url)) {
          uniqueRemoteUrls.set(url, assetId);
        }
        productImageLinks.push({
          product_slug: p.slug,
          media_asset_id: assetId,
          original_url: url,
          alt_text: img.alt || p.name || '',
          is_primary: Boolean(img.is_primary) || idx === 0,
          sort_order: idx,
        });
      });
    }

    // Check which remote URLs are already stored in Neon (for fast idempotent re-runs)
    const existingRes = await pool.query(
      `SELECT original_url, id FROM media_assets WHERE kind = 'product_image' AND octet_length(data) > 0`
    );
    const existingUrls = new Set(existingRes.rows.map((r) => r.original_url));
    const urlsToFetch = [...uniqueRemoteUrls.entries()].filter(([url]) => !existingUrls.has(url));

    console.log(
      `4/7 Fetching & storing ${urlsToFetch.length} remote product images (${existingUrls.size} already in Neon, ${uniqueRemoteUrls.size} total unique)...`
    );

    let downloadedCount = 0;
    let downloadedBytes = 0;
    const failedUrls = [];

    await runPool(urlsToFetch, IMAGE_CONCURRENCY, async ([url, assetId], idx) => {
      const res = await fetchImageBuffer(url);
      if (res.error || !res.buf) {
        failedUrls.push({ url, error: res.error || 'Failed' });
        return;
      }
      const filename = path.basename(new URL(encodeImageUrl(url)).pathname) || `${assetId}.jpg`;
      const mimeType = guessMimeType(filename, res.contentType);
      const hash = sha256(res.buf);
      await pool.query(
        `INSERT INTO media_assets (id, kind, filename, original_url, local_path, mime_type, size_bytes, sha256, data, updated_at)
         VALUES ($1, 'product_image', $2, $3, NULL, $4, $5, $6, $7, NOW())
         ON CONFLICT (id) DO UPDATE SET
           filename = EXCLUDED.filename,
           original_url = EXCLUDED.original_url,
           mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes,
           sha256 = EXCLUDED.sha256,
           data = EXCLUDED.data,
           updated_at = NOW()`,
        [assetId, decodeURIComponent(filename), url, mimeType, res.buf.length, hash, res.buf]
      );
      downloadedCount++;
      downloadedBytes += res.buf.length;
      if ((downloadedCount + failedUrls.length) % 50 === 0 || idx === urlsToFetch.length - 1) {
        console.log(
          `    Progress: ${downloadedCount + failedUrls.length}/${urlsToFetch.length} (${downloadedCount} ok, ${failedUrls.length} failed, ${(downloadedBytes / (1024 * 1024)).toFixed(2)} MB)`
        );
      }
    });

    // Link product_images for all assets that actually exist in media_assets
    const storedAssetsRes = await pool.query(`SELECT id FROM media_assets`);
    const storedAssetIds = new Set(storedAssetsRes.rows.map((r) => r.id));
    let linkedCount = 0;
    for (const link of productImageLinks) {
      if (!storedAssetIds.has(link.media_asset_id)) continue;
      await pool.query(
        `INSERT INTO product_images (product_slug, media_asset_id, original_url, alt_text, is_primary, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (product_slug, media_asset_id) DO UPDATE SET
           alt_text = EXCLUDED.alt_text,
           is_primary = EXCLUDED.is_primary,
           sort_order = EXCLUDED.sort_order`,
        [
          link.product_slug,
          link.media_asset_id,
          link.original_url,
          link.alt_text,
          link.is_primary,
          link.sort_order,
        ]
      );
      linkedCount++;
    }
    console.log(
      `    Product images done: ${downloadedCount} newly stored (${(downloadedBytes / (1024 * 1024)).toFixed(2)} MB), ${existingUrls.size} pre-existing, ${failedUrls.length} failed, ${linkedCount} product-image links.`
    );

    // -----------------------------------------------------------------------
    // 5/7 Pages & Blog Posts
    // -----------------------------------------------------------------------
    console.log('5/7 Migrating content pages & blog posts...');
    const scrapedPagesPath = path.join(ROOT, 'storage/app/catalogue-import/scraped-reference-pages.json');
    const rawScraped = JSON.parse(fs.readFileSync(scrapedPagesPath, 'utf8'));
    let pagesCount = 0;
    let blogsCount = 0;

    const entries = Object.entries(rawScraped);
    for (let idx = 0; idx < entries.length; idx++) {
      const [key, entry] = entries[idx];
      const slug = entry.slug || key;
      const html = entry.html || '';
      const plain = stripTags(html);
      const words = plain ? plain.split(/\s+/).length : 0;
      const excerpt = plain.slice(0, 240) + (plain.length > 240 ? '…' : '');
      const title = entry.title || slug.replace(/-/g, ' ');
      const seoTitle = entry.seo_title || title;

      if (POLICY_SLUGS.has(slug)) {
        await pool.query(
          `INSERT INTO pages (slug, title, seo_title, seo_description, excerpt, content_html, source_url, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
           ON CONFLICT (slug) DO UPDATE SET
             title = EXCLUDED.title,
             seo_title = EXCLUDED.seo_title,
             seo_description = EXCLUDED.seo_description,
             excerpt = EXCLUDED.excerpt,
             content_html = EXCLUDED.content_html,
             source_url = EXCLUDED.source_url,
             updated_at = NOW()`,
          [slug, title, seoTitle, excerpt, excerpt, html, entry.url || null]
        );
        pagesCount++;
      } else {
        const featuredUrl =
          idx % 2 === 0 ? '/assets/editorial/lab-quality.jpg' : '/assets/editorial/peptides-vials.jpg';
        const featuredAssetId = localUrlToAssetId.get(featuredUrl) || null;
        const readMins = Math.max(2, Math.round(words / 220));
        const publishedAt = new Date(Date.now() - idx * 86400000 * 6).toISOString();

        await pool.query(
          `INSERT INTO blog_posts (
             slug, title, excerpt, content_html, featured_image_asset_id, featured_image_url,
             author, word_count, reading_time, published_at, source_url, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
           ON CONFLICT (slug) DO UPDATE SET
             title = EXCLUDED.title,
             excerpt = EXCLUDED.excerpt,
             content_html = EXCLUDED.content_html,
             featured_image_asset_id = EXCLUDED.featured_image_asset_id,
             featured_image_url = EXCLUDED.featured_image_url,
             author = EXCLUDED.author,
             word_count = EXCLUDED.word_count,
             reading_time = EXCLUDED.reading_time,
             published_at = EXCLUDED.published_at,
             source_url = EXCLUDED.source_url,
             updated_at = NOW()`,
          [
            slug,
            title,
            excerpt,
            html,
            featuredAssetId,
            featuredUrl,
            'Supreme Steroids EU Editorial',
            words,
            `${readMins} min read`,
            publishedAt,
            entry.url || null,
          ]
        );
        blogsCount++;
      }
    }

    // Also import any auto-blog posts if present
    const autoBlogsPath = path.join(ROOT, 'seo/auto-blog-posts.json');
    if (fs.existsSync(autoBlogsPath)) {
      const autoBlogs = JSON.parse(fs.readFileSync(autoBlogsPath, 'utf8'));
      if (Array.isArray(autoBlogs)) {
        for (const ap of autoBlogs) {
          if (!ap?.slug) continue;
          const featuredUrl = ap.featured_image_url || '/assets/editorial/lab-quality.jpg';
          const featuredAssetId = localUrlToAssetId.get(featuredUrl) || null;
          await pool.query(
            `INSERT INTO blog_posts (
               slug, title, excerpt, content_html, featured_image_asset_id, featured_image_url,
               author, word_count, reading_time, published_at, source_url, updated_at
             )
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,NOW())
             ON CONFLICT (slug) DO UPDATE SET
               title = EXCLUDED.title,
               excerpt = EXCLUDED.excerpt,
               content_html = EXCLUDED.content_html,
               featured_image_asset_id = EXCLUDED.featured_image_asset_id,
               featured_image_url = EXCLUDED.featured_image_url,
               author = EXCLUDED.author,
               word_count = EXCLUDED.word_count,
               reading_time = EXCLUDED.reading_time,
               published_at = EXCLUDED.published_at,
               updated_at = NOW()`,
            [
              ap.slug,
              ap.title || ap.slug,
              ap.excerpt || '',
              ap.content || '',
              featuredAssetId,
              featuredUrl,
              ap.author || 'Supreme Editorial Team',
              ap.word_count || 0,
              ap.reading_time || '5 min read',
              ap.published_at_iso || new Date().toISOString(),
            ]
          );
          blogsCount++;
        }
      }
    }
    console.log(`    Upserted ${pagesCount} pages and ${blogsCount} blog posts.`);

    // -----------------------------------------------------------------------
    // 6/7 Site Configs & SEO Manifests
    // -----------------------------------------------------------------------
    console.log('6/7 Migrating all seo/*.json configs & reference manifests to site_configs...');
    const configFiles = [];
    const seoDir = path.join(ROOT, 'seo');
    if (fs.existsSync(seoDir)) {
      for (const fname of fs.readdirSync(seoDir)) {
        if (fname.endsWith('.json')) {
          configFiles.push({
            key: `seo/${fname}`,
            category: 'seo',
            filePath: path.join(seoDir, fname),
          });
        }
      }
    }
    for (const extra of ['discovered-reference-pages.json', 'qa-sample.json']) {
      const fp = path.join(ROOT, 'storage/app/catalogue-import', extra);
      if (fs.existsSync(fp)) {
        configFiles.push({ key: `catalogue/${extra}`, category: 'catalogue', filePath: fp });
      }
    }

    for (const cfg of configFiles) {
      const raw = JSON.parse(fs.readFileSync(cfg.filePath, 'utf8'));
      await pool.query(
        `INSERT INTO site_configs (key, category, value, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET
           category = EXCLUDED.category,
           value = EXCLUDED.value,
           updated_at = NOW()`,
        [cfg.key, cfg.category, JSON.stringify(raw)]
      );
    }
    console.log(`    Upserted ${configFiles.length} JSON configs/manifests.`);

    // -----------------------------------------------------------------------
    // 7/7 Verification Summary from Neon
    // -----------------------------------------------------------------------
    console.log('7/7 Verifying row counts & binary storage in Neon PostgreSQL...');
    const counts = await pool.query(`
      SELECT 'categories' AS tbl, COUNT(*)::int AS cnt FROM categories
      UNION ALL SELECT 'brands', COUNT(*)::int FROM brands
      UNION ALL SELECT 'products', COUNT(*)::int FROM products
      UNION ALL SELECT 'media_assets', COUNT(*)::int FROM media_assets
      UNION ALL SELECT 'product_images', COUNT(*)::int FROM product_images
      UNION ALL SELECT 'pages', COUNT(*)::int FROM pages
      UNION ALL SELECT 'blog_posts', COUNT(*)::int FROM blog_posts
      UNION ALL SELECT 'site_configs', COUNT(*)::int FROM site_configs
    `);
    const mediaBreakdown = await pool.query(`
      SELECT kind, COUNT(*)::int AS files, ROUND(SUM(size_bytes)::numeric / 1048576, 2) AS total_mb
      FROM media_assets
      GROUP BY kind
      ORDER BY kind
    `);

    console.log('\n================ NEON MIGRATION SUMMARY ================');
    for (const r of counts.rows) {
      console.log(`  ${r.tbl.padEnd(18)} : ${r.cnt}`);
    }
    console.log('---------------- MEDIA ASSETS (BYTEA) ------------------');
    let grandTotalMb = 0;
    for (const r of mediaBreakdown.rows) {
      grandTotalMb += Number(r.total_mb || 0);
      console.log(`  ${r.kind.padEnd(18)} : ${String(r.files).padStart(4)} files  (${r.total_mb} MB)`);
    }
    console.log(`  ${'TOTAL MEDIA'.padEnd(18)} : ${grandTotalMb.toFixed(2)} MB stored in Neon`);
    if (failedUrls.length > 0) {
      console.log(`\n  NOTE: ${failedUrls.length} remote product image URL(s) could not be fetched:`);
      for (const f of failedUrls.slice(0, 20)) {
        console.log(`    - ${f.url} (${f.error})`);
      }
      if (failedUrls.length > 20) {
        console.log(`    ... and ${failedUrls.length - 20} more.`);
      }
    }
    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
    console.log(`========================================================`);
    console.log(`Completed in ${elapsedSec}s.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('MIGRATION FAILED:', err);
  process.exit(1);
});
