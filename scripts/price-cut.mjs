#!/usr/bin/env node
/**
 * Deterministic Catalog Price Cut Engine — Supreme Steroids EU (Round 2)
 *
 * Usage:
 *   node scripts/price-cut.mjs --dry-run
 *   node scripts/price-cut.mjs --apply
 *   node scripts/price-cut.mjs --rollback <backupFile>
 *
 * Covers BOTH:
 *   1. Neon PostgreSQL `products` table (`price_gbp`, `price_eur`, `compare_at_price_gbp`, `compare_at_price_eur`)
 *   2. Local reference catalogue (`storage/app/catalogue-import/reference-full-catalogue.json`)
 *
 * Idempotent via `seo/price-adjustments-round2.json` (never double-cuts the same seed).
 * Preserves all Round-1 backup/ledger files untouched.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CONFIG_PATH = path.join(ROOT, 'seo', 'price-cut.config.json');
const CATALOG_PATH = path.join(ROOT, 'storage', 'app', 'catalogue-import', 'reference-full-catalogue.json');
const ADJUSTMENTS_PATH = path.join(ROOT, 'seo', 'price-adjustments-round2.json');
const BACKUP_PATH = path.join(ROOT, 'seo', 'price-backup-round2-2027-01-01.json');
const PREVIEW_CSV_PATH = path.join(ROOT, 'seo', 'price-cut-preview-round2-2027-01-01.csv');
const ENV_PATH = path.join(ROOT, '.env');

function loadEnv(filePath) {
  const env = { ...process.env };
  if (!fs.existsSync(filePath)) return env;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return env;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function toMinor(amount) {
  return Math.round(Number(amount) * 100);
}

function fromMinor(minor) {
  return Number((Math.round(minor) / 100).toFixed(2));
}

function gbpToEur(gbp, rate) {
  return Number((Math.round(Math.round(Number(gbp) * 100) * rate) / 100).toFixed(2));
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function deriveFamilyKey(product) {
  const brand = String(product.brand || product.brand_name || 'generic').trim().toLowerCase();
  const baseSlug = String(product.slug || product.sku || '')
    .toLowerCase()
    .replace(/-\d+(mg|mcg|iu|ml|g|tabs?|caps?|amps?|x\d+)\b/g, '')
    .replace(/-(10|20|25|40|50|100|150|200|250|300|400|500|5000)\b/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${brand}::${baseSlug || product.slug}`;
}

function pickDeterministicPercent(seed, groupKey, minPercent, maxPercent, stepPercent) {
  const digest = crypto.createHash('sha256').update(`${seed}::${groupKey}`).digest();
  const u = digest.readUInt32BE(0) / 0x100000000;
  const steps = Math.round((maxPercent - minPercent) / stepPercent);
  const chosenStep = Math.round(u * steps);
  const pct = minPercent + chosenStep * stepPercent;
  return Number(Math.min(maxPercent, Math.max(minPercent, pct)).toFixed(1));
}

function applyPercentMinor(originalMinor, percent, minMinor, minPercent, maxPercent) {
  let discounted = Math.round(originalMinor * (1 - percent / 100));
  const minAllowed = Math.ceil(originalMinor * (1 - maxPercent / 100));
  const maxAllowed = Math.floor(originalMinor * (1 - minPercent / 100));
  if (minAllowed <= maxAllowed) {
    discounted = Math.min(maxAllowed, Math.max(minAllowed, discounted));
  }
  const floorLimited = discounted < minMinor;
  return { newMinor: Math.max(minMinor, discounted), floorLimited };
}

async function fetchNeonProducts(env) {
  if (!env.DATABASE_URL) return { reachable: false, error: 'Missing DATABASE_URL', rows: [] };
  const client = new pg.Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const res = await client.query(
      'SELECT slug, sku, name, brand_name, category_name, price_gbp, price_eur, compare_at_price_gbp, compare_at_price_eur, updated_at FROM products ORDER BY sort_order ASC, slug ASC',
    );
    return { reachable: true, error: null, rows: res.rows };
  } catch (err) {
    return { reachable: false, error: err.message, rows: [] };
  } finally {
    await client.end().catch(() => {});
  }
}

function buildPlan({ config, catalog, dbState, existingLedger }) {
  const rate = Number(config.gbpToEurRate || 1.17);
  const minMinor = toMinor(Number(config.minimumPriceGbp || 0.5));
  const excludeCats = new Set((config.excludeCategories || []).map((s) => String(s).toLowerCase()));
  const excludeProds = new Set((config.excludeProducts || []).map((s) => String(s).toLowerCase()));
  const adjustCompare = config.onSaleProducts === 'adjustBoth';

  const prevBySlug = new Map();
  if (existingLedger && existingLedger.seed === config.seed && Array.isArray(existingLedger.adjustments)) {
    for (const a of existingLedger.adjustments) {
      prevBySlug.set(a.slug, a);
    }
  }
  const dbBySlug = new Map((dbState.rows || []).map((r) => [r.slug, r]));

  const rows = [];
  const histogram = {};
  let pendingChangeCount = 0;
  let alreadyAppliedCount = 0;
  let dbSyncedCount = 0;
  let skippedCount = 0;
  let floorLimitedCount = 0;
  const skipReasons = {};
  let beforeSumEur = 0;
  let afterSumEur = 0;
  let beforeSumGbp = 0;
  let afterSumGbp = 0;
  const effectivePercents = [];
  const effectivePercentsChangedOnly = [];

  for (const prod of catalog.products || []) {
    const prev = prevBySlug.get(prod.slug);
    const dbRow = dbBySlug.get(prod.slug);

    const origGbp = prev ? Number(prev.originalPriceGbp) : Number(prod.price);
    const origEur = prev
      ? Number(prev.originalPriceEur)
      : dbRow
        ? Number(dbRow.price_eur)
        : gbpToEur(origGbp, rate);

    const origCompareGbp =
      prev && prev.originalCompareAtGbp !== undefined
        ? prev.originalCompareAtGbp
        : prod.compare_at_price != null
          ? Number(prod.compare_at_price)
          : dbRow && dbRow.compare_at_price_gbp != null
            ? Number(dbRow.compare_at_price_gbp)
            : null;
    const origCompareEur =
      prev && prev.originalCompareAtEur !== undefined
        ? prev.originalCompareAtEur
        : dbRow && dbRow.compare_at_price_eur != null
          ? Number(dbRow.compare_at_price_eur)
          : origCompareGbp != null
            ? gbpToEur(origCompareGbp, rate)
            : null;

    const flags = [];
    if (origCompareGbp !== null && origCompareGbp > origGbp) flags.push('on_sale');
    flags.push('no_cost_data');

    let skipReason = null;
    if (!Number.isFinite(origGbp) || origGbp <= 0) skipReason = 'invalid_or_zero_price';
    else if (
      excludeProds.has(String(prod.slug || '').toLowerCase()) ||
      excludeProds.has(String(prod.sku || '').toLowerCase())
    ) {
      skipReason = 'excluded_product';
    } else if (excludeCats.has(String(prod.category || '').toLowerCase())) {
      skipReason = 'excluded_category';
    }

    const familyKey = deriveFamilyKey(prod);

    if (skipReason) {
      skippedCount++;
      skipReasons[skipReason] = (skipReasons[skipReason] || 0) + 1;
      flags.push(`skipped:${skipReason}`);
      rows.push({
        sku: prod.sku,
        slug: prod.slug,
        name: prod.name,
        category: prod.category || '',
        brand: prod.brand || '',
        familyKey,
        origEur: 0,
        newEur: 0,
        origGbp: 0,
        newGbp: 0,
        origCompareGbp: null,
        newCompareGbp: null,
        origCompareEur: null,
        newCompareEur: null,
        targetPercent: 0,
        effectivePercent: 0,
        flags: flags.join('; '),
        skipped: true,
        floorLimited: false,
        alreadyApplied: false,
      });
      continue;
    }

    const targetPercent = pickDeterministicPercent(
      config.seed,
      familyKey,
      config.minPercent,
      config.maxPercent,
      config.stepPercent,
    );
    const origMinor = toMinor(origGbp);
    const { newMinor, floorLimited } = applyPercentMinor(
      origMinor,
      targetPercent,
      minMinor,
      config.minPercent,
      config.maxPercent,
    );
    const newGbp = fromMinor(newMinor);
    const newEur = gbpToEur(newGbp, rate);
    const effectivePercent = Number((((origMinor - newMinor) / origMinor) * 100).toFixed(2));

    let newCompareGbp = origCompareGbp;
    let newCompareEur = origCompareEur;
    if (adjustCompare && origCompareGbp !== null && origCompareGbp > 0) {
      const origCompareMinor = toMinor(origCompareGbp);
      const cmpCalc = applyPercentMinor(
        origCompareMinor,
        targetPercent,
        minMinor,
        config.minPercent,
        config.maxPercent,
      );
      newCompareGbp = fromMinor(cmpCalc.newMinor);
      newCompareEur = gbpToEur(newCompareGbp, rate);
    }

    if (floorLimited) {
      floorLimitedCount++;
      flags.push('floor_limited');
    }

    const jsonApplied = Boolean(
      prev && existingLedger.seed === config.seed && Math.abs(Number(prod.price) - newGbp) < 0.005,
    );
    const dbApplied = Boolean(dbRow && Math.abs(Number(dbRow.price_gbp) - newGbp) < 0.005);

    if (jsonApplied) {
      alreadyAppliedCount++;
      flags.push(`already_applied:${existingLedger.appliedAt}`);
      if (dbApplied) {
        dbSyncedCount++;
        flags.push('neon_db_synced');
      } else if (dbState.reachable) {
        flags.push('neon_db_mismatch');
      }
    } else {
      pendingChangeCount++;
    }

    beforeSumEur += origEur;
    afterSumEur += newEur;
    beforeSumGbp += origGbp;
    afterSumGbp += newGbp;
    effectivePercents.push(effectivePercent);
    if (!floorLimited) effectivePercentsChangedOnly.push(effectivePercent);
    const b = targetPercent.toFixed(1);
    histogram[b] = (histogram[b] || 0) + 1;

    rows.push({
      sku: prod.sku,
      slug: prod.slug,
      name: prod.name,
      category: prod.category || '',
      brand: prod.brand || '',
      familyKey,
      origEur,
      newEur,
      origGbp,
      newGbp,
      origCompareGbp,
      newCompareGbp,
      origCompareEur,
      newCompareEur,
      targetPercent,
      effectivePercent,
      flags: flags.join('; '),
      skipped: false,
      floorLimited,
      alreadyApplied: jsonApplied && (!dbState.reachable || dbApplied),
    });
  }

  const sortedAll = [...effectivePercents].sort((a, b) => a - b);
  const sortedChanged = [...effectivePercentsChangedOnly].sort((a, b) => a - b);
  const minEff = sortedChanged.length ? sortedChanged[0] : 0;
  const maxEff = sortedChanged.length ? sortedChanged[sortedChanged.length - 1] : 0;
  const avgEff = sortedChanged.length
    ? Number((sortedChanged.reduce((s, n) => s + n, 0) / sortedChanged.length).toFixed(2))
    : 0;
  const avgEffAll = sortedAll.length
    ? Number((sortedAll.reduce((s, n) => s + n, 0) / sortedAll.length).toFixed(2))
    : 0;
  const medianEff =
    sortedChanged.length === 0
      ? 0
      : sortedChanged.length % 2 === 1
        ? sortedChanged[(sortedChanged.length - 1) / 2]
        : Number(((sortedChanged[sortedChanged.length / 2 - 1] + sortedChanged[sortedChanged.length / 2]) / 2).toFixed(2));

  return {
    rows,
    summary: {
      seed: config.seed,
      mode: config.mode,
      currencies: ['GBP (base)', 'EUR (1.17x)'],
      dbReachable: dbState.reachable,
      dbProductCount: dbState.rows.length,
      dbSyncedWithCut: dbSyncedCount,
      totalProducts: (catalog.products || []).length,
      pendingProductsToChange: pendingChangeCount,
      alreadyAppliedProducts: alreadyAppliedCount,
      skippedCount,
      skipReasons,
      floorLimitedCount,
      minEffectivePercentNonFloor: minEff,
      avgEffectivePercentNonFloor: avgEff,
      avgEffectivePercentAll: avgEffAll,
      medianEffectivePercentNonFloor: medianEff,
      maxEffectivePercentNonFloor: maxEff,
      catalogValueBeforeEur: Number(beforeSumEur.toFixed(2)),
      catalogValueAfterEur: Number(afterSumEur.toFixed(2)),
      catalogValueBeforeGbp: Number(beforeSumGbp.toFixed(2)),
      catalogValueAfterGbp: Number(afterSumGbp.toFixed(2)),
      histogram,
    },
  };
}

function writePreviewCsv(rows) {
  const header = [
    'SKU',
    'Slug',
    'Product Name',
    'Category',
    'Brand',
    'Family Key',
    'Old Price (EUR)',
    'Target Cut (%)',
    'New Price (EUR)',
    'Effective Cut (%)',
    'Old Price (GBP)',
    'New Price (GBP)',
    'Old CompareAt (GBP)',
    'New CompareAt (GBP)',
    'Old CompareAt (EUR)',
    'New CompareAt (EUR)',
    'Flags',
  ];
  const lines = [
    header.map(csvEscape).join(','),
    ...rows.map((r) =>
      [
        r.sku,
        r.slug,
        r.name,
        r.category,
        r.brand,
        r.familyKey,
        r.origEur.toFixed(2),
        r.targetPercent.toFixed(1),
        r.newEur.toFixed(2),
        r.effectivePercent.toFixed(2),
        r.origGbp.toFixed(2),
        r.newGbp.toFixed(2),
        r.origCompareGbp != null ? r.origCompareGbp.toFixed(2) : '',
        r.newCompareGbp != null ? r.newCompareGbp.toFixed(2) : '',
        r.origCompareEur != null ? r.origCompareEur.toFixed(2) : '',
        r.newCompareEur != null ? r.newCompareEur.toFixed(2) : '',
        r.flags,
      ]
        .map(csvEscape)
        .join(','),
    ),
  ];
  fs.writeFileSync(PREVIEW_CSV_PATH, `${lines.join('\n')}\n`, 'utf8');
  return PREVIEW_CSV_PATH;
}

async function runDryRun() {
  const env = loadEnv(ENV_PATH);
  const config = readJson(CONFIG_PATH);
  const catalog = readJson(CATALOG_PATH);
  const existingLedger = fs.existsSync(ADJUSTMENTS_PATH) ? readJson(ADJUSTMENTS_PATH) : null;
  const dbState = await fetchNeonProducts(env);

  const { rows, summary } = buildPlan({ config, catalog, dbState, existingLedger });
  const csvPath = writePreviewCsv(rows);

  console.log('=== DRY-RUN PREVIEW COMPLETE (NO PRICES MODIFIED) ===');
  console.log('Preview CSV:', csvPath);
  console.log(JSON.stringify(summary, null, 2));
  console.log('\nSample products:');
  for (const r of rows.slice(0, 3)) {
    console.log(
      `- ${r.name} (${r.sku}): €${r.origEur.toFixed(2)} -> €${r.newEur.toFixed(2)} / £${r.origGbp.toFixed(2)} -> £${r.newGbp.toFixed(2)} (effective ${r.effectivePercent}%) [${r.flags}]`,
    );
  }
  const floorRow = rows.find((r) => r.flags.includes('floor_limited'));
  if (floorRow) {
    console.log('\nFloor-limited item:', floorRow);
  }
}

async function runApply() {
  const env = loadEnv(ENV_PATH);
  const config = readJson(CONFIG_PATH);
  const catalog = readJson(CATALOG_PATH);
  const existingLedger = fs.existsSync(ADJUSTMENTS_PATH) ? readJson(ADJUSTMENTS_PATH) : null;
  const dbState = await fetchNeonProducts(env);
  if (!dbState.reachable) {
    throw new Error(`Neon PostgreSQL DB not reachable: ${dbState.error}`);
  }
  const { rows, summary } = buildPlan({ config, catalog, dbState, existingLedger });

  if (summary.pendingProductsToChange === 0) {
    console.log(
      `NO-OP (idempotency guard): All ${summary.alreadyAppliedProducts} products are already adjusted for seed "${config.seed}" (applied ${existingLedger?.appliedAt}). Run --rollback "${path.relative(ROOT, BACKUP_PATH)}" first.`,
    );
    return;
  }

  // Write preview CSV before applying
  writePreviewCsv(rows);

  // 1. Backup BOTH local JSON and live Neon DB BEFORE modifying anything
  const adjustmentId = 'adj-round2-2027-01-01';
  writeJson(BACKUP_PATH, {
    adjustmentId,
    round: 2,
    createdAt: new Date().toISOString(),
    seed: config.seed,
    mode: config.mode,
    products: catalog.products.map((p) => ({
      sku: p.sku,
      slug: p.slug,
      price: p.price,
      compare_at_price: p.compare_at_price ?? null,
    })),
    dbSnapshot: {
      count: dbState.rows.length,
      rows: dbState.rows.map((r) => ({
        slug: r.slug,
        sku: r.sku,
        price_gbp: Number(r.price_gbp),
        price_eur: Number(r.price_eur),
        compare_at_price_gbp: r.compare_at_price_gbp != null ? Number(r.compare_at_price_gbp) : null,
        compare_at_price_eur: r.compare_at_price_eur != null ? Number(r.compare_at_price_eur) : null,
      })),
    },
  });

  // 2. Update local catalogue JSON
  const rowMap = new Map(rows.map((r) => [r.slug, r]));
  for (const p of catalog.products) {
    const r = rowMap.get(p.slug);
    if (!r || r.skipped || r.alreadyApplied) continue;
    p.price = r.newGbp;
    if (r.newCompareGbp !== null) p.compare_at_price = r.newCompareGbp;
  }
  writeJson(CATALOG_PATH, catalog);

  // 3. Update live Neon PostgreSQL `products` table in a single transaction
  let dbUpdated = 0;
  const client = new pg.Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query('BEGIN');
    for (const r of rows) {
      if (r.skipped || r.alreadyApplied) continue;
      await client.query(
        'UPDATE products SET price_gbp = $1, price_eur = $2, compare_at_price_gbp = $3, compare_at_price_eur = $4, updated_at = NOW() WHERE slug = $5',
        [r.newGbp, r.newEur, r.newCompareGbp, r.newCompareEur, r.slug],
      );
      dbUpdated++;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }

  writeJson(ADJUSTMENTS_PATH, {
    adjustmentId,
    round: 2,
    appliedAt: new Date().toISOString(),
    backupFile: path.relative(ROOT, BACKUP_PATH),
    seed: config.seed,
    mode: config.mode,
    summary,
    adjustments: rows
      .filter((r) => !r.skipped)
      .map((r) => ({
        sku: r.sku,
        slug: r.slug,
        originalPriceGbp: r.origGbp,
        newPriceGbp: r.newGbp,
        originalPriceEur: r.origEur,
        newPriceEur: r.newEur,
        originalCompareAtGbp: r.origCompareGbp,
        newCompareAtGbp: r.newCompareGbp,
        originalCompareAtEur: r.origCompareEur,
        newCompareAtEur: r.newCompareEur,
        targetPercent: r.targetPercent,
        effectivePercent: r.effectivePercent,
        floorLimited: r.floorLimited,
      })),
  });
  console.log('APPLIED SUCCESSFULLY.');
  console.log('Backup:', BACKUP_PATH);
  console.log('Ledger:', ADJUSTMENTS_PATH);
  console.log('Preview CSV:', PREVIEW_CSV_PATH);
  console.log('DB Updated rows:', dbUpdated);
  console.log(JSON.stringify(summary, null, 2));
}

async function runRollback(backupArg) {
  if (!backupArg) {
    console.error('Usage: node scripts/price-cut.mjs --rollback <backupFile>');
    process.exit(1);
  }
  const backupPath = path.isAbsolute(backupArg) ? backupArg : path.join(ROOT, backupArg);
  if (!fs.existsSync(backupPath)) {
    console.error(`Backup file not found: ${backupPath}`);
    process.exit(1);
  }
  const env = loadEnv(ENV_PATH);
  const config = readJson(CONFIG_PATH);
  const rate = Number(config.gbpToEurRate || 1.17);
  const backup = readJson(backupPath);
  const catalog = readJson(CATALOG_PATH);
  const bMap = new Map((backup.products || []).map((p) => [p.slug, p]));

  for (const p of catalog.products) {
    const bp = bMap.get(p.slug);
    if (!bp) continue;
    p.price = bp.price;
    if ('compare_at_price' in bp) p.compare_at_price = bp.compare_at_price;
  }
  writeJson(CATALOG_PATH, catalog);

  if (env.DATABASE_URL) {
    const dbRows = backup.dbSnapshot?.rows || null;
    const dbBySlug = dbRows ? new Map(dbRows.map((r) => [r.slug, r])) : null;
    const client = new pg.Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
    await client.connect();
    try {
      await client.query('BEGIN');
      for (const bp of backup.products || []) {
        const dbOrig = dbBySlug ? dbBySlug.get(bp.slug) : null;
        const priceGbp = dbOrig ? dbOrig.price_gbp : Number(bp.price);
        const priceEur = dbOrig ? dbOrig.price_eur : gbpToEur(priceGbp, rate);
        const cmpGbp = dbOrig
          ? dbOrig.compare_at_price_gbp
          : bp.compare_at_price != null
            ? Number(bp.compare_at_price)
            : null;
        const cmpEur = dbOrig
          ? dbOrig.compare_at_price_eur
          : cmpGbp != null
            ? gbpToEur(cmpGbp, rate)
            : null;
        await client.query(
          'UPDATE products SET price_gbp = $1, price_eur = $2, compare_at_price_gbp = $3, compare_at_price_eur = $4, updated_at = NOW() WHERE slug = $5',
          [priceGbp, priceEur, cmpGbp, cmpEur, bp.slug],
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      await client.end();
    }
  }

  if (backup.round === 2) {
    if (fs.existsSync(ADJUSTMENTS_PATH)) fs.unlinkSync(ADJUSTMENTS_PATH);
  } else {
    const r1Path = path.join(ROOT, 'seo', 'price-adjustments.json');
    if (fs.existsSync(r1Path)) fs.unlinkSync(r1Path);
  }
  console.log('ROLLBACK COMPLETE from', backupPath);
}

const args = process.argv.slice(2);
if (args.includes('--dry-run')) {
  await runDryRun();
} else if (args.includes('--apply')) {
  await runApply();
} else if (args.includes('--rollback')) {
  const idx = args.indexOf('--rollback');
  await runRollback(args[idx + 1]);
} else {
  console.log('Usage: node scripts/price-cut.mjs --dry-run | --apply | --rollback <backupFile>');
  process.exit(1);
}
