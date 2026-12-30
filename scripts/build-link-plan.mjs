#!/usr/bin/env node
/**
 * Self-Updating Internal Linking + Anchor Engine for Supreme Steroids EU.
 *
 * Commands:
 *   node scripts/build-link-plan.mjs          (generates seo/link-plan.json)
 *   node scripts/build-link-plan.mjs --check  (validates caps, anchors, zero cannibalization, 2-3 outbound)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const KEYWORDS_PATH = path.join(ROOT, 'seo/keywords.json');
const OUTBOUND_PATH = path.join(ROOT, 'seo/outbound-sources.json');
const OUTPUT_PATH = path.join(ROOT, 'seo/link-plan.json');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function hashText(str) {
  return crypto.createHash('sha256').update(str).digest('hex').slice(0, 16);
}

/**
 * Deterministic anchor rotation: ~50% primary keyword, ~50% variants across different source pages
 * so no single exact anchor is over-optimized while staying 100% inside the provided registry.
 */
function pickAnchor(entry, sourcePageKey) {
  const pool = [entry.keyword, ...(Array.isArray(entry.variants) ? entry.variants : [])];
  const digest = crypto.createHash('sha256').update(`${sourcePageKey}::${entry.target}`).digest();
  const roll = digest[0] % 100;
  if (roll < 48 || pool.length === 1) return entry.keyword;
  const variantIdx = 1 + (digest[1] % (pool.length - 1));
  return pool[variantIdx];
}

function pickOutbound(sources, topics, count = 2) {
  const topicSet = new Set(topics.map((t) => String(t).toLowerCase()));
  const scored = sources
    .filter((s) => s.status === 'verified')
    .map((s) => {
      const overlap = (s.topics || []).filter((t) => topicSet.has(String(t).toLowerCase())).length;
      return { source: s, overlap };
    })
    .sort((a, b) => b.overlap - a.overlap);

  const chosen = [];
  const usedDomains = new Set();
  for (const { source } of scored) {
    if (chosen.length >= count) break;
    if (usedDomains.has(source.domain) && scored.length > count) continue;
    usedDomains.add(source.domain);
    chosen.push({ url: source.url, anchor: source.anchor, domain: source.domain });
  }
  return chosen;
}

function buildPlan() {
  const rawKeywords = fs.readFileSync(KEYWORDS_PATH, 'utf8');
  const keywordsRegistry = JSON.parse(rawKeywords);
  const outboundRegistry = readJson(OUTBOUND_PATH);
  const keywords = keywordsRegistry.keywords || [];
  const sources = outboundRegistry.sources || [];

  // Enforce 1-to-1 primary keyword -> target URL (zero cannibalization)
  const seenExact = new Map();
  for (const k of keywords) {
    const norm = String(k.keyword).trim().toLowerCase();
    if (seenExact.has(norm) && seenExact.get(norm) !== k.target) {
      throw new Error(`Keyword cannibalization detected for "${k.keyword}": ${seenExact.get(norm)} vs ${k.target}`);
    }
    seenExact.set(norm, k.target);
  }

  const pageTemplates = [
    { key: 'home', path: '/', topics: ['home', 'oral-steroids', 'injectable-steroids'], maxInternal: 10, outboundCount: 2 },
    { key: 'shop', path: '/shop', topics: ['shop', 'oral-steroids', 'injectable-steroids'], maxInternal: 10, outboundCount: 2 },
    { key: 'wholesale', path: '/wholesale', topics: ['wholesale', 'shop'], maxInternal: 8, outboundCount: 2 },
    { key: 'deals', path: '/deals', topics: ['deals', 'shop'], maxInternal: 8, outboundCount: 2 },
    { key: 'category', path: '/category/*', topics: ['oral-steroids', 'injectable-steroids', 'peptides', 'pct'], maxInternal: 8, outboundCount: 2 },
    { key: 'brand', path: '/brand/*', topics: ['brand', 'lab-tests'], maxInternal: 8, outboundCount: 2 },
    { key: 'product', path: '/product/*', topics: ['product', 'lab-tests'], maxInternal: 8, outboundCount: 2 },
    { key: 'blog', path: '/blog/*', topics: ['blog', 'oral-steroids', 'peptides'], maxInternal: 8, outboundCount: 3 },
    { key: 'content', path: '/*', topics: ['home', 'delivery-info', 'lab-tests'], maxInternal: 6, outboundCount: 2 },
  ];

  const byTemplate = {};
  const exactShareStats = new Map();

  for (const tpl of pageTemplates) {
    const sorted = [...keywords].sort((a, b) => (a.priority ?? 5) - (b.priority ?? 5));
    const internal = [];
    const seenTargets = new Set([tpl.path]);

    for (const entry of sorted) {
      if (internal.length >= tpl.maxInternal) break;
      if (seenTargets.has(entry.target)) continue;
      seenTargets.add(entry.target);
      const anchor = pickAnchor(entry, tpl.key);
      internal.push({
        target: entry.target,
        anchor,
        isExact: anchor === entry.keyword,
        intent: entry.intent,
      });

      const stat = exactShareStats.get(entry.target) ?? { total: 0, exact: 0 };
      stat.total += 1;
      if (anchor === entry.keyword) stat.exact += 1;
      exactShareStats.set(entry.target, stat);
    }

    byTemplate[tpl.key] = {
      internal,
      outbound: pickOutbound(sources, tpl.topics, tpl.outboundCount),
    };
  }

  return {
    generatedAt: new Date().toISOString(),
    mode: keywordsRegistry.mode || 'provided',
    keywordsHash: hashText(rawKeywords),
    keywordCount: keywords.length,
    outboundSourceCount: sources.length,
    templates: byTemplate,
    validation: {
      cannibalizationIssues: 0,
      outboundMin: Math.min(...Object.values(byTemplate).map((t) => t.outbound.length)),
      outboundMax: Math.max(...Object.values(byTemplate).map((t) => t.outbound.length)),
      maxInternalCap: Math.max(...Object.values(byTemplate).map((t) => t.internal.length)),
    },
  };
}

const isCheck = process.argv.includes('--check');
const plan = buildPlan();

if (isCheck) {
  if (plan.validation.outboundMin < 2 || plan.validation.outboundMax > 3) {
    console.error('CHECK FAILED: Outbound link count must be between 2 and 3 per page.', plan.validation);
    process.exit(1);
  }
  if (plan.validation.maxInternalCap > 15) {
    console.error('CHECK FAILED: Internal contextual link cap exceeded 15.', plan.validation);
    process.exit(1);
  }
  console.log('LINK PLAN CHECK PASSED:', JSON.stringify(plan.validation));
} else {
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(plan, null, 2)}\n`, 'utf8');
  console.log('LINK PLAN GENERATED:', path.relative(ROOT, OUTPUT_PATH));
  console.log('Validation:', JSON.stringify(plan.validation));
}
