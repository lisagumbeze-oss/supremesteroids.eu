#!/usr/bin/env node
/**
 * Product Image Recovery Script
 *
 * Audits all 466 products in storage/app/catalogue-import/reference-full-catalogue.json.
 * For every product missing an image or whose image URL returns non-200:
 *   1. Checks supremesteroids.co.uk/product/<slug>
 *   2. Checks supremesteroids.to/product/<slug>
 *   3. Searches supremesteroids.to/?s=<name>&post_type=product for slug-mismatched items
 *   4. Verifies the candidate image URL returns HTTP 200 + image/*
 *   5. Updates reference-full-catalogue.json and uploads the binary image to Neon PostgreSQL
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CATALOGUE_PATH = path.join(ROOT, 'storage/app/catalogue-import/reference-full-catalogue.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const CONCURRENCY = 12;

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}
loadDotEnv();

function encodeImageUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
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

async function fetchWithTimeout(url, opts = {}, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...opts,
      signal: controller.signal,
      headers: { 'User-Agent': UA, ...(opts.headers || {}) },
      redirect: 'follow',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function verifyAndDownloadImage(rawUrl) {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return null;
  if (/logo|favicon|placeholder|woocommerce-placeholder|avatar|flag|badge|icon-/i.test(rawUrl)) return null;
  const encoded = encodeImageUrl(rawUrl);
  try {
    const res = await fetchWithTimeout(encoded, { headers: { Accept: 'image/*,*/*;q=0.8' } }, 18000);
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!ct.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500) return null; // skip tiny 1x1 pixels / icons
    return { url: encoded, rawUrl, buf, mimeType: ct };
  } catch {
    return null;
  }
}

async function checkImageAlive(rawUrl) {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return false;
  const encoded = encodeImageUrl(rawUrl);
  try {
    const res = await fetchWithTimeout(encoded, { method: 'HEAD' }, 12000);
    if (res.ok) {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct || ct.startsWith('image/')) return true;
    }
    if (res.status === 405) {
      const r2 = await verifyAndDownloadImage(rawUrl);
      return Boolean(r2);
    }
    return false;
  } catch {
    return false;
  }
}

function extractProductImageCandidates(html) {
  const candidates = [];
  // 1. og:image
  const og1 = html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i)?.[1];
  const og2 = html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i)?.[1];
  if (og1) candidates.push(og1);
  if (og2) candidates.push(og2);

  // 2. WooCommerce gallery / main product image
  const galMatches = [...html.matchAll(/data-large_image=["']([^"']+)["']|data-src=["']([^"']+)["']/gi)];
  for (const m of galMatches) {
    const u = m[1] || m[2];
    if (u && /\.(?:jpe?g|png|webp)/i.test(u)) candidates.push(u);
  }

  // 3. JSON-LD Product image
  const ldMatches = [...html.matchAll(/"image"\s*:\s*"(https?:\/\/[^"]+\.(?:jpe?g|png|webp)[^"]*)"/gi)];
  for (const m of ldMatches) {
    if (m[1]) candidates.push(m[1].replace(/\\\//g, '/'));
  }

  return [...new Set(candidates)].filter(
    (u) => !/logo|favicon|placeholder|woocommerce-placeholder|avatar|flag|banner/i.test(u),
  );
}

async function tryPageForImage(pageUrl) {
  try {
    const res = await fetchWithTimeout(pageUrl, { headers: { Accept: 'text/html,*/*;q=0.8' } }, 18000);
    if (!res.ok) return null;
    const html = await res.text();
    const candidates = extractProductImageCandidates(html);
    for (const c of candidates) {
      const img = await verifyAndDownloadImage(c);
      if (img) return img;
    }
    return null;
  } catch {
    return null;
  }
}

function tokenize(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !['mg', 'ml', 'tabs', 'caps', 'iu', 'labs', 'pharma', 'the', 'and', 'for'].includes(w));
}

async function searchSiteForImage(baseUrl, productName) {
  // Build a clean short query (first 4 meaningful tokens)
  const cleanName = String(productName || '')
    .replace(/[–—|[\]()/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const q = cleanName.split(' ').slice(0, 5).join(' ');
  const searchUrl = `${baseUrl}/?s=${encodeURIComponent(q)}&post_type=product`;
  try {
    const res = await fetchWithTimeout(searchUrl, { headers: { Accept: 'text/html,*/*;q=0.8' } }, 18000);
    if (!res.ok) return null;
    const html = await res.text();

    // If WooCommerce redirected straight to the single product page
    if (res.url.includes('/product/')) {
      const candidates = extractProductImageCandidates(html);
      for (const c of candidates) {
        const img = await verifyAndDownloadImage(c);
        if (img) return img;
      }
      return null;
    }

    // Extract product links from search results
    const linkMatches = [...html.matchAll(/href=["'](https?:\/\/[^"']+\/product\/[^"'/?#]+)\/?["']/gi)].map((m) => m[1]);
    const uniqueLinks = [...new Set(linkMatches)];
    if (uniqueLinks.length === 0) return null;

    const targetTokens = new Set(tokenize(productName));
    // Rank candidate product links by token overlap
    const ranked = uniqueLinks
      .map((link) => {
        const slugPart = link.split('/product/')[1] || '';
        const slugTokens = tokenize(slugPart);
        let overlap = 0;
        for (const t of slugTokens) {
          if (targetTokens.has(t)) overlap++;
        }
        return { link, overlap };
      })
      .sort((a, b) => b.overlap - a.overlap);

    // Require at least 2 matching tokens (or 1 if product name is short)
    const minOverlap = targetTokens.size <= 2 ? 1 : 2;
    for (const item of ranked.slice(0, 3)) {
      if (item.overlap < minOverlap) break;
      const img = await tryPageForImage(item.link);
      if (img) return img;
    }
    return null;
  } catch {
    return null;
  }
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  async function runner() {
    while (true) {
      const i = idx++;
      if (i >= items.length) break;
      await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runner()));
}

async function main() {
  const cat = JSON.parse(fs.readFileSync(CATALOGUE_PATH, 'utf8'));
  const products = cat.products || [];
  console.log(`1/4 Auditing image health across all ${products.length} products...`);

  const broken = [];
  let checked = 0;
  await runPool(products, 20, async (p) => {
    const primaryUrl = p.images?.[0]?.url;
    const alive = primaryUrl ? await checkImageAlive(primaryUrl) : false;
    if (!alive) broken.push(p);
    checked++;
    if (checked % 100 === 0 || checked === products.length) {
      console.log(`    Checked ${checked}/${products.length} (${broken.length} missing/broken so far)`);
    }
  });

  console.log(`2/4 Recovering images for ${broken.length} products from supremesteroids.co.uk & supremesteroids.to...`);
  const recovered = [];
  const stillMissing = [];
  let done = 0;

  await runPool(broken, CONCURRENCY, async (p) => {
    let found = null;
    // 1. Try supremesteroids.co.uk/product/<slug>
    found = await tryPageForImage(`https://supremesteroids.co.uk/product/${p.slug}`);
    // 2. Try supremesteroids.to/product/<slug>
    if (!found) {
      found = await tryPageForImage(`https://supremesteroids.to/product/${p.slug}`);
    }
    // 3. Search supremesteroids.to by product name
    if (!found) {
      found = await searchSiteForImage('https://supremesteroids.to', p.name);
    }
    // 4. Search supremesteroids.co.uk by product name
    if (!found) {
      found = await searchSiteForImage('https://supremesteroids.co.uk', p.name);
    }

    if (found) {
      p.images = [{ url: found.url, alt: p.name, is_primary: true }];
      recovered.push({ product: p, ...found });
    } else {
      stillMissing.push({ slug: p.slug, name: p.name, brand: p.brand, category: p.category });
    }

    done++;
    if (done % 20 === 0 || done === broken.length) {
      console.log(`    Progress: ${done}/${broken.length} (${recovered.length} recovered, ${stillMissing.length} still missing)`);
    }
  });

  console.log(`3/4 Writing updated catalogue JSON (${recovered.length} products updated)...`);
  fs.writeFileSync(CATALOGUE_PATH, JSON.stringify(cat, null, 2), 'utf8');

  const connStr = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (connStr && recovered.length > 0) {
    console.log(`4/4 Uploading ${recovered.length} recovered product image binaries to Neon PostgreSQL...`);
    const pool = new pg.Pool({ connectionString: connStr, ssl: { rejectUnauthorized: false }, max: 6 });
    try {
      let uploaded = 0;
      for (const item of recovered) {
        const assetId = `prod-${crypto.createHash('sha256').update(item.url).digest('hex').slice(0, 16)}`;
        const hash = crypto.createHash('sha256').update(item.buf).digest('hex');
        const filename = path.basename(new URL(item.url).pathname) || `${assetId}.jpg`;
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
          [assetId, decodeURIComponent(filename), item.url, item.mimeType, item.buf.length, hash, item.buf],
        );
        await pool.query(
          `INSERT INTO product_images (product_slug, media_asset_id, original_url, alt_text, is_primary, sort_order)
           VALUES ($1, $2, $3, $4, TRUE, 0)
           ON CONFLICT (product_slug, media_asset_id) DO UPDATE SET
             original_url = EXCLUDED.original_url,
             alt_text = EXCLUDED.alt_text,
             is_primary = TRUE`,
          [item.product.slug, assetId, item.url, item.product.name],
        );
        uploaded++;
      }
      const counts = await pool.query(`SELECT COUNT(DISTINCT product_slug)::int AS covered FROM product_images`);
      console.log(`    Uploaded ${uploaded} images to Neon. Total products with Neon images: ${counts.rows[0].covered}/466`);
    } finally {
      await pool.end();
    }
  }

  console.log('\n================ IMAGE RECOVERY SUMMARY ================');
  console.log(`  Total products       : ${products.length}`);
  console.log(`  Previously broken    : ${broken.length}`);
  console.log(`  Recovered live       : ${recovered.length}`);
  console.log(`  Still missing        : ${stillMissing.length}`);
  if (stillMissing.length > 0) {
    console.log('  Still missing sample:');
    for (const m of stillMissing.slice(0, 25)) {
      console.log(`    - ${m.slug} (${m.name})`);
    }
  }
  console.log('========================================================');
}

main().catch((err) => {
  console.error('RECOVERY FAILED:', err);
  process.exit(1);
});
