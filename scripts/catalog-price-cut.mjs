#!/usr/bin/env node
/**
 * Deterministic Catalog Price Cut CLI for Supreme Steroids EU.
 *
 * Commands:
 *   node scripts/catalog-price-cut.mjs preview
 *   node scripts/catalog-price-cut.mjs apply
 *   node scripts/catalog-price-cut.mjs rollback <backup-file>
 *
 * Safety guarantees:
 * - Seeded SHA-256 randomization per product family (never per visitor/session)
 * - Integer minor-unit math (pence/cents)
 * - Idempotent apply (never cuts an already-adjusted catalog twice)
 * - Automatic full JSON backup before any write
 * - One-command rollback
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CATALOG_PATH = path.join(ROOT, 'storage/app/catalogue-import/reference-full-catalogue.json');
const CONFIG_PATH = path.join(ROOT, 'seo/price-cut.config.json');
const ADJUSTMENTS_PATH = path.join(ROOT, 'seo/price-adjustments.json');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function toMinor(amount) {
  return Math.round(amount * 100);
}

function fromMinor(minor) {
  return Math.round(minor) / 100;
}

function gbpToEur(gbp, rate) {
  return Math.round(gbp * rate * 100) / 100;
}

/**
 * Group closely related variants/pack sizes into the same family key
 * so a larger pack never becomes cheaper per unit due to random differences.
 */
function deriveFamilyKey(product) {
  const brand = String(product.brand || 'generic').trim().toLowerCase();
  const baseSlug = String(product.slug || product.sku || '')
    .toLowerCase()
    .replace(/-\d+(mg|mcg|iu|ml|g|tabs?|caps?|amps?|x\d+)\b/g, '')
    .replace(/-(10|20|25|40|50|100|150|200|250|300|400|500|5000)\b/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${brand}::${baseSlug || product.slug}`;
}

/**
 * Deterministic hash(seed + groupKey) -> percentage in [minPercent, maxPercent] in stepPercent increments.
 */
function pickDeterministicPercent(seed, groupKey, minPercent, maxPercent, stepPercent) {
  const digest = crypto.createHash('sha256').update(`${seed}::${groupKey}`).digest();
  // Use first 4 bytes as uint32 in [0, 1)
  const u = digest.readUInt32BE(0) / 0x100000000;
  const steps = Math.round((maxPercent - minPercent) / stepPercent);
  const chosenStep = Math.round(u * steps);
  const pct = minPercent + chosenStep * stepPercent;
  return Math.round(pct * 10) / 10;
}

function applyPercentMinor(originalMinor, percent, minMinor) {
  const discounted = Math.round(originalMinor * (1 - percent / 100));
  return Math.max(minMinor, discounted);
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function computePlan(catalog, config) {
  const rate = Number(config.gbpToEurRate || 1.17);
  const minMinor = toMinor(Number(config.minimumPriceGbp || 0.5));
  const excludedCats = new Set((config.excludeCategories || []).map((s) => String(s).toLowerCase()));
  const excludedProds = new Set((config.excludeProducts || []).map((s) => String(s).toLowerCase()));

  const rows = [];
  const histogram = new Map();
  let changedCount = 0;
  let skippedCount = 0;
  let floorLimitedCount = 0;
  let onSaleCount = 0;
  let beforeSumEur = 0;
  let afterSumEur = 0;
  const effectivePercents = [];

  for (const prod of catalog.products) {
    const origGbp = Number(prod.price);
    const origCompareGbp = typeof prod.compare_at_price === 'number' ? prod.compare_at_price : null;
    const isOnSale = origCompareGbp !== null && origCompareGbp > origGbp;
    const origEur = Number.isFinite(origGbp) && origGbp > 0 ? gbpToEur(origGbp, rate) : 0;
    beforeSumEur += origEur;

    const flags = [];
    if (isOnSale) {
      onSaleCount += 1;
      flags.push('on_sale');
    }

    let skipReason = null;
    if (!Number.isFinite(origGbp) || origGbp <= 0) skipReason = 'invalid_price';
    else if (excludedProds.has(String(prod.slug || '').toLowerCase()) || excludedProds.has(String(prod.sku || '').toLowerCase())) {
      skipReason = 'excluded_product';
    } else if (prod.category && excludedCats.has(String(prod.category).toLowerCase())) {
      skipReason = 'excluded_category';
    } else if (isOnSale && config.onSaleProducts === 'skip') {
      skipReason = 'on_sale_skipped';
    }

    if (skipReason) {
      skippedCount += 1;
      afterSumEur += origEur;
      flags.push(`skipped:${skipReason}`);
      rows.push({
        sku: prod.sku,
        slug: prod.slug,
        name: prod.name,
        category: prod.category || '',
        brand: prod.brand || '',
        familyKey: deriveFamilyKey(prod),
        oldPriceGbp: origGbp,
        oldPriceEur: origEur,
        oldCompareGbp: origCompareGbp,
        targetPercent: 0,
        newPriceGbp: origGbp,
        newPriceEur: origEur,
        newCompareGbp: origCompareGbp,
        effectivePercent: 0,
        flags: flags.join(';'),
        skipped: true,
      });
      continue;
    }

    const familyKey = config.groupBy === 'familyKey' ? deriveFamilyKey(prod) : prod.slug;
    const targetPercent = pickDeterministicPercent(
      config.seed,
      familyKey,
      config.minPercent,
      config.maxPercent,
      config.stepPercent,
    );

    const origMinor = toMinor(origGbp);
    const rawNewMinor = Math.round(origMinor * (1 - targetPercent / 100));
    let newMinor = applyPercentMinor(origMinor, targetPercent, minMinor);
    if (newMinor > rawNewMinor) {
      floorLimitedCount += 1;
      flags.push('price_floor_limited');
    }

    // Re-check effective EUR reduction after rounding; keep strictly <= maxPercent
    let newGbp = fromMinor(newMinor);
    let newEur = gbpToEur(newGbp, rate);
    let effectivePercent = origEur > 0 ? Math.round(((origEur - newEur) / origEur) * 10000) / 100 : 0;
    while (effectivePercent > config.maxPercent && newMinor < origMinor) {
      newMinor += 1;
      newGbp = fromMinor(newMinor);
      newEur = gbpToEur(newGbp, rate);
      effectivePercent = origEur > 0 ? Math.round(((origEur - newEur) / origEur) * 10000) / 100 : 0;
    }

    let newCompareGbp = origCompareGbp;
    if (isOnSale && config.onSaleProducts === 'adjustBoth' && origCompareGbp !== null) {
      const compareMinor = applyPercentMinor(toMinor(origCompareGbp), targetPercent, newMinor + 1);
      newCompareGbp = fromMinor(compareMinor);
    }

    changedCount += 1;
    afterSumEur += newEur;
    effectivePercents.push(effectivePercent);
    const histKey = targetPercent.toFixed(1);
    histogram.set(histKey, (histogram.get(histKey) ?? 0) + 1);

    rows.push({
      sku: prod.sku,
      slug: prod.slug,
      name: prod.name,
      category: prod.category || '',
      brand: prod.brand || '',
      familyKey,
      oldPriceGbp: origGbp,
      oldPriceEur: origEur,
      oldCompareGbp: origCompareGbp,
      targetPercent,
      newPriceGbp: newGbp,
      newPriceEur: newEur,
      newCompareGbp,
      effectivePercent,
      flags: flags.join(';'),
      skipped: false,
    });
  }

  const sortedPcts = [...effectivePercents].sort((a, b) => a - b);
  const avgPct =
    sortedPcts.length > 0 ? Math.round((sortedPcts.reduce((a, b) => a + b, 0) / sortedPcts.length) * 100) / 100 : 0;
  const medianPct =
    sortedPcts.length > 0 ? sortedPcts[Math.floor(sortedPcts.length / 2)] : 0;

  return {
    rows,
    summary: {
      seed: config.seed,
      mode: config.mode,
      totalProducts: catalog.products.length,
      changedCount,
      skippedCount,
      floorLimitedCount,
      onSaleCount,
      minEffectivePercent: sortedPcts[0] ?? 0,
      maxEffectivePercent: sortedPcts[sortedPcts.length - 1] ?? 0,
      avgEffectivePercent: avgPct,
      medianEffectivePercent: medianPct,
      catalogValueBeforeEur: Math.round(beforeSumEur * 100) / 100,
      catalogValueAfterEur: Math.round(afterSumEur * 100) / 100,
      totalReductionEur: Math.round((beforeSumEur - afterSumEur) * 100) / 100,
      histogram: Object.fromEntries([...histogram.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))),
    },
  };
}

function runPreview() {
  const catalog = readJson(CATALOG_PATH);
  const config = readJson(CONFIG_PATH);
  const { rows, summary } = computePlan(catalog, config);

  const dateStr = new Date().toISOString().slice(0, 10);
  const csvPath = path.join(ROOT, `seo/price-cut-preview-${dateStr}.csv`);
  const headers = [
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
    'Flags',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.sku,
        r.slug,
        r.name,
        r.category,
        r.brand,
        r.familyKey,
        r.oldPriceEur.toFixed(2),
        r.targetPercent.toFixed(1),
        r.newPriceEur.toFixed(2),
        r.effectivePercent.toFixed(2),
        r.oldPriceGbp.toFixed(2),
        r.newPriceGbp.toFixed(2),
        r.flags,
      ]
        .map(csvEscape)
        .join(','),
    ),
  ];

  fs.mkdirSync(path.dirname(csvPath), { recursive: true });
  fs.writeFileSync(csvPath, `${lines.join('\n')}\n`, 'utf8');

  console.log('DRY-RUN PREVIEW COMPLETE (no prices were modified)');
  console.log('Preview CSV:', path.relative(ROOT, csvPath));
  console.log(JSON.stringify(summary, null, 2));
}

function runApply() {
  if (fs.existsSync(ADJUSTMENTS_PATH)) {
    const existing = readJson(ADJUSTMENTS_PATH);
    console.error(
      `ABORTED (idempotency guard): Catalog was already adjusted on ${existing.appliedAt} (adjustmentId: ${existing.adjustmentId}). Run rollback first before re-applying.`,
    );
    process.exit(1);
  }

  const catalog = readJson(CATALOG_PATH);
  const config = readJson(CONFIG_PATH);
  const { rows, summary } = computePlan(catalog, config);

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const adjustmentId = `adj-${timestamp}`;
  const backupPath = path.join(ROOT, `seo/price-backup-${timestamp}.json`);

  // 1. Write full price snapshot backup BEFORE modifying anything
  const backup = {
    adjustmentId,
    createdAt: new Date().toISOString(),
    seed: config.seed,
    mode: config.mode,
    products: catalog.products.map((p) => ({
      sku: p.sku,
      slug: p.slug,
      price: p.price,
      compare_at_price: p.compare_at_price ?? null,
    })),
  };
  writeJson(backupPath, backup);

  // 2. Apply changes strictly to price & compare_at_price only
  const rowBySlug = new Map(rows.map((r) => [r.slug, r]));
  for (const prod of catalog.products) {
    const row = rowBySlug.get(prod.slug);
    if (!row || row.skipped) continue;
    prod.price = row.newPriceGbp;
    if (row.newCompareGbp !== null) {
      prod.compare_at_price = row.newCompareGbp;
    }
  }
  writeJson(CATALOG_PATH, catalog);

  // 3. Persist idempotency & audit ledger
  writeJson(ADJUSTMENTS_PATH, {
    adjustmentId,
    appliedAt: new Date().toISOString(),
    backupFile: path.relative(ROOT, backupPath),
    seed: config.seed,
    mode: config.mode,
    summary,
    adjustments: rows
      .filter((r) => !r.skipped)
      .map((r) => ({
        sku: r.sku,
        slug: r.slug,
        originalPriceGbp: r.oldPriceGbp,
        newPriceGbp: r.newPriceGbp,
        originalPriceEur: r.oldPriceEur,
        newPriceEur: r.newPriceEur,
        targetPercent: r.targetPercent,
        effectivePercent: r.effectivePercent,
      })),
  });

  console.log('APPLIED SUCCESSFULLY');
  console.log('Backup:', path.relative(ROOT, backupPath));
  console.log('Ledger:', path.relative(ROOT, ADJUSTMENTS_PATH));
  console.log(JSON.stringify(summary, null, 2));
}

function runRollback(backupArg) {
  if (!backupArg) {
    console.error('Usage: node scripts/catalog-price-cut.mjs rollback <backup-file>');
    process.exit(1);
  }
  const backupPath = path.isAbsolute(backupArg) ? backupArg : path.join(ROOT, backupArg);
  if (!fs.existsSync(backupPath)) {
    console.error(`Backup file not found: ${backupPath}`);
    process.exit(1);
  }

  const backup = readJson(backupPath);
  const catalog = readJson(CATALOG_PATH);
  const origBySlug = new Map(backup.products.map((p) => [p.slug, p]));

  let restored = 0;
  for (const prod of catalog.products) {
    const orig = origBySlug.get(prod.slug);
    if (!orig) continue;
    prod.price = orig.price;
    prod.compare_at_price = orig.compare_at_price;
    restored += 1;
  }

  writeJson(CATALOG_PATH, catalog);
  if (fs.existsSync(ADJUSTMENTS_PATH)) {
    fs.unlinkSync(ADJUSTMENTS_PATH);
  }

  console.log(`ROLLBACK COMPLETE: Restored ${restored} products from ${path.relative(ROOT, backupPath)}`);
}

const [, , cmd, arg] = process.argv;
if (cmd === 'preview') runPreview();
else if (cmd === 'apply') runApply();
else if (cmd === 'rollback') runRollback(arg);
else {
  console.log('Usage: node scripts/catalog-price-cut.mjs <preview|apply|rollback <backup-file>>');
  process.exit(1);
}
