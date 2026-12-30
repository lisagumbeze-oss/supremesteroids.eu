#!/usr/bin/env node
/**
 * Auto Blog Engine CLI for Supreme Steroids EU.
 *
 * Commands:
 *   node scripts/auto-blog.mjs plan                (builds 12-week / 36-topic queue & CONTENT_CALENDAR.md)
 *   node scripts/auto-blog.mjs generate [--dry-run] (generates next due post via LLM, runs quality gates, publishes or quarantines)
 *   node scripts/auto-blog.mjs check               (runs automated quality-gate self-tests incl. sensitive-claims quarantine)
 *   node scripts/auto-blog.mjs unpublish <slug>    (cleanly unpublishes an auto-blog post)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CONFIG_PATH = path.join(ROOT, 'seo/blog.config.json');
const KEYWORDS_PATH = path.join(ROOT, 'seo/keywords.json');
const FACTS_PATH = path.join(ROOT, 'seo/facts.json');
const OUTBOUND_PATH = path.join(ROOT, 'seo/outbound-sources.json');
const QUEUE_PATH = path.join(ROOT, 'seo/topic-queue.json');
const CALENDAR_JSON_PATH = path.join(ROOT, 'seo/content-calendar.json');
const CALENDAR_MD_PATH = path.join(ROOT, 'CONTENT_CALENDAR.md');
const POSTS_PATH = path.join(ROOT, 'seo/auto-blog-posts.json');
const KW_LOG_PATH = path.join(ROOT, 'seo/keyword-changes.log');
const PROMPT_PATH = path.join(ROOT, 'seo/prompts/blog-writer.md');

const FALLBACK_IMAGES = [
  '/assets/editorial/lab-quality.jpg',
  '/assets/editorial/hero-clinical.jpg',
  '/assets/editorial/peptides-vials.jpg',
  '/assets/editorial/eu-packaging.jpg',
];

function readJson(p, fallback = null) {
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Mandatory Sensitive-Claims & Quality Gate Suite (Phase 5).
 * Quarantines any post containing medical/dosing/injection instructions or failing SEO/length checks.
 */
function runQualityGates(draft, existingSlugs, config) {
  const failures = [];
  const plain = String(draft.bodyHtml || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = plain.split(' ').filter(Boolean).length;

  if (!draft.title || draft.title.length < 20 || draft.title.length > 78) {
    failures.push(`title_length:${(draft.title || '').length}`);
  }
  if (!draft.metaDescription || draft.metaDescription.length < 80 || draft.metaDescription.length > 175) {
    failures.push(`meta_length:${(draft.metaDescription || '').length}`);
  }
  if (words < (config.minWords || 900) || words > (config.maxWords || 2200)) {
    failures.push(`word_count_out_of_range:${words}`);
  }
  if (existingSlugs.has(draft.slug)) {
    failures.push(`duplicate_slug:${draft.slug}`);
  }
  if (!Array.isArray(draft.faq) || draft.faq.length < 3) {
    failures.push('missing_faq_min_3');
  }
  if (Array.isArray(draft.claimsToVerify) && draft.claimsToVerify.length > 0) {
    failures.push(`unverified_claims:${draft.claimsToVerify.length}`);
  }

  // Strict regulated-niche sensitive claims detector (no medical/dosing/injection instructions)
  const prohibitedPatterns = [
    /\binject\s+\d+\s*(mg|ml|iu)/i,
    /\btake\s+\d+\s*(mg|mcg|tablets?|caps?)\s*(per\s+day|daily|every\s+day|eod)/i,
    /\b(cures?|treats?|prevents?|heals?)\s+(cancer|disease|hypogonadism|infertility|depression)/i,
    /\bguaranteed\s+(results|muscle\s+gain|fat\s+loss|safe)/i,
    /\bpin\s+(into|your)\s+(glute|delt|quad|muscle)/i,
  ];
  for (const rx of prohibitedPatterns) {
    if (rx.test(plain)) {
      failures.push(`sensitive_claim_blocked:${rx.source.slice(0, 32)}`);
    }
  }

  return { passed: failures.length === 0, wordCount: words, failures };
}

function getNextPublishDates(count, startDate = new Date()) {
  // Monday (1), Wednesday (3), Friday (5)
  const targetDays = new Set([1, 3, 5]);
  const dates = [];
  const cursor = new Date(startDate.getTime());
  cursor.setUTCHours(8, 0, 0, 0);
  while (dates.length < count) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (targetDays.has(cursor.getUTCDay())) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
  }
  return dates;
}

function writeCalendarArtifacts(queue) {
  const calendar = {
    updatedAt: new Date().toISOString(),
    postsPerWeek: 3,
    schedule: 'Monday, Wednesday, Friday · 09:00 CET (Europe/Amsterdam)',
    totalTopics: queue.topics.length,
    publishedCount: queue.topics.filter((t) => t.status === 'published').length,
    quarantinedCount: queue.topics.filter((t) => t.status === 'quarantined').length,
    queuedCount: queue.topics.filter((t) => t.status === 'queued' || t.status === 'scheduled').length,
    entries: queue.topics,
  };
  writeJson(CALENDAR_JSON_PATH, calendar);

  const mdLines = [
    '# Supreme Steroids EU — 12-Week Auto-Blog Content Calendar',
    '',
    `- **Cadence:** 3 posts / week (Monday, Wednesday, Friday at 09:00 CET)`,
    `- **Updated:** ${calendar.updatedAt}`,
    `- **Totals:** ${calendar.totalTopics} planned · ${calendar.publishedCount} published · ${calendar.quarantinedCount} quarantined · ${calendar.queuedCount} queued`,
    '',
    '| Week | Publish Date | Primary Keyword | Content Type | Working Title | Target Page | Status |',
    '|---|---|---|---|---|---|---|',
    ...queue.topics.map(
      (t) =>
        `| W${t.week} | ${t.publishAt} | ${t.keyword} | ${t.contentType} | ${t.workingTitle} | \`${t.targetPage}\` | **${t.status}** |`,
    ),
    '',
  ];
  fs.writeFileSync(CALENDAR_MD_PATH, mdLines.join('\n'), 'utf8');
}

function runPlan() {
  const rawKw = fs.readFileSync(KEYWORDS_PATH, 'utf8');
  const kwHash = crypto.createHash('sha256').update(rawKw).digest('hex').slice(0, 16);
  const kwRegistry = JSON.parse(rawKw);
  const existingQueue = readJson(QUEUE_PATH, { keywordsHash: null, topics: [] });

  const existingById = new Map(existingQueue.topics.map((t) => [t.id, t]));
  const dates = getNextPublishDates(36);

  const angleTemplates = [
    {
      slot: 0,
      contentType: 'buying-guide',
      intent: 'commercial',
      titleFn: (kw) => `${kw}: European Buying & Batch Verification Guide`,
      angle: 'EUR pricing, sealed lab verification, and discreet EU delivery checklist',
    },
    {
      slot: 1,
      contentType: 'explainer',
      intent: 'informational',
      titleFn: (kw) => `How to Verify Authenticity & Specs for ${kw} in the EU`,
      angle: 'Lot codes, packaging standards, and transparent commercial specifications',
    },
    {
      slot: 2,
      contentType: 'faq-comparison',
      intent: 'commercial',
      titleFn: (kw) => `${kw} in Europe: Wholesale Tiers, Shipping & Top Questions`,
      angle: 'Mix-and-match bulk savings, SEPA vs crypto settlement, and EU FAQ',
    },
  ];

  const sortedKeywords = [...(kwRegistry.keywords || [])].sort((a, b) => (a.priority ?? 5) - (b.priority ?? 5));
  const nextTopics = [];

  for (let i = 0; i < 36; i += 1) {
    const kwEntry = sortedKeywords[i % sortedKeywords.length];
    const tpl = angleTemplates[i % 3];
    const cycleNum = Math.floor(i / sortedKeywords.length) + 1;
    const id = `topic-${slugify(kwEntry.keyword)}-${tpl.contentType}-c${cycleNum}`;
    const prev = existingById.get(id);

    if (prev) {
      nextTopics.push(prev);
      continue;
    }

    const workingTitle = tpl.titleFn(kwEntry.keyword);
    nextTopics.push({
      id,
      week: Math.floor(i / 3) + 1,
      publishAt: dates[i],
      keyword: kwEntry.keyword,
      secondaryKeywords: kwEntry.variants || [],
      intent: tpl.intent,
      contentType: tpl.contentType,
      workingTitle,
      slug: slugify(workingTitle),
      angle: tpl.angle,
      targetPage: kwEntry.target || '/shop',
      priority: kwEntry.priority ?? 2,
      status: 'scheduled',
      url: null,
      wordCount: null,
      gateResult: null,
    });
  }

  if (existingQueue.keywordsHash !== kwHash) {
    fs.appendFileSync(
      KW_LOG_PATH,
      `[${new Date().toISOString()}] Keywords hash updated: ${existingQueue.keywordsHash || 'init'} -> ${kwHash} (${sortedKeywords.length} keywords)\n`,
      'utf8',
    );
  }

  const queue = {
    updatedAt: new Date().toISOString(),
    mode: kwRegistry.mode || 'provided',
    keywordsHash: kwHash,
    topics: nextTopics,
  };
  writeJson(QUEUE_PATH, queue);
  writeCalendarArtifacts(queue);
  console.log(`AUTO-BLOG PLAN BUILT: ${nextTopics.length} topics across 12 weeks -> seo/topic-queue.json & CONTENT_CALENDAR.md`);
}

async function runGenerate(dryRun = false) {
  if (process.env.BLOG_AUTOMATION_ENABLED === 'false') {
    console.log('AUTO-BLOG SKIPPED: BLOG_AUTOMATION_ENABLED=false');
    return;
  }
  const config = readJson(CONFIG_PATH);
  if (!config?.enabled) {
    console.log('AUTO-BLOG SKIPPED: seo/blog.config.json enabled=false');
    return;
  }

  const queue = readJson(QUEUE_PATH);
  if (!queue?.topics?.length) {
    console.error('No topic queue found. Run: node scripts/auto-blog.mjs plan');
    process.exit(1);
  }

  const today = new Date().toISOString().slice(0, 10);
  const due = queue.topics.find((t) => (t.status === 'scheduled' || t.status === 'queued') && (dryRun || t.publishAt <= today));
  if (!due) {
    console.log(`AUTO-BLOG: No topic due on or before ${today}.`);
    return;
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !openaiKey) {
    console.log('AUTO-BLOG: No GEMINI_API_KEY or OPENAI_API_KEY configured in environment; skipping generation cleanly.');
    return;
  }

  const systemPrompt = fs.readFileSync(PROMPT_PATH, 'utf8');
  const facts = readJson(FACTS_PATH, {});
  const outbound = readJson(OUTBOUND_PATH, { sources: [] });
  const userPrompt = JSON.stringify({
    topic: due,
    facts,
    allowedOutboundSources: (outbound.sources || []).slice(0, 5),
  });

  let rawText = '';
  if (geminiKey) {
    const model = config.llmModel || 'gemini-2.5-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      },
    );
    const data = await res.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else if (openaiKey) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_BLOG_MODEL || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  }

  const draft = JSON.parse(rawText);
  draft.slug = slugify(draft.slug || due.slug || draft.title);

  const existingPosts = readJson(POSTS_PATH, []);
  const existingSlugs = new Set(existingPosts.map((p) => p.slug));
  const gate = runQualityGates(draft, existingSlugs, config);

  if (!gate.passed) {
    due.status = 'quarantined';
    due.gateResult = { passed: false, failures: gate.failures };
    if (!dryRun) {
      writeJson(QUEUE_PATH, queue);
      writeCalendarArtifacts(queue);
    }
    console.error('AUTO-BLOG QUARANTINED:', due.id, gate.failures);
    return;
  }

  if (dryRun) {
    console.log('AUTO-BLOG DRY-RUN PASSED:', draft.slug, `(${gate.wordCount} words)`);
    return;
  }

  const featuredImg = FALLBACK_IMAGES[existingPosts.length % FALLBACK_IMAGES.length];
  const nowIso = new Date().toISOString();
  const postRecord = {
    id: `auto-${crypto.randomBytes(5).toString('hex')}`,
    slug: draft.slug,
    title: draft.title,
    metaDescription: draft.metaDescription,
    excerpt: draft.excerpt,
    quickAnswer: draft.quickAnswer,
    content: draft.bodyHtml,
    faq: draft.faq,
    featured_image_url: featuredImg,
    published_at: nowIso.slice(0, 10),
    published_at_iso: nowIso,
    word_count: gate.wordCount,
    reading_time: `${Math.max(1, Math.ceil(gate.wordCount / 200))} min read`,
    author: config.author?.name || 'Supreme Editorial Team',
    keyword: due.keyword,
    targetPage: due.targetPage,
  };

  existingPosts.unshift(postRecord);
  writeJson(POSTS_PATH, existingPosts);

  due.status = 'published';
  due.url = `/blog/${postRecord.slug}`;
  due.wordCount = gate.wordCount;
  due.gateResult = { passed: true, failures: [] };
  writeJson(QUEUE_PATH, queue);
  writeCalendarArtifacts(queue);
  console.log(`AUTO-BLOG PUBLISHED: /blog/${postRecord.slug} (${gate.wordCount} words)`);
}

function runCheck() {
  const config = readJson(CONFIG_PATH);
  // 1. Deliberately flawed post with medical/dosing claim MUST be quarantined
  const badDraft = {
    title: 'How to inject 500mg daily for guaranteed muscle gain',
    slug: 'bad-dosing-post',
    metaDescription: 'A test article with prohibited dosing and medical claims that must be quarantined by the gate.',
    bodyHtml: `<p>${'word '.repeat(950)} inject 500 mg daily and pin into glute for guaranteed muscle gain.</p>`,
    faq: [
      { question: 'Q1', answer: 'A1' },
      { question: 'Q2', answer: 'A2' },
      { question: 'Q3', answer: 'A3' },
    ],
    claimsToVerify: [],
  };
  const badGate = runQualityGates(badDraft, new Set(), config);
  if (badGate.passed) {
    console.error('GATE TEST FAILED: Sensitive dosing claim was not quarantined!');
    process.exit(1);
  }

  // 2. Clean compliant post MUST pass
  const goodDraft = {
    title: 'Anavar (Oxandrolone) EU Batch Verification & Pricing Guide',
    slug: 'anavar-eu-batch-verification-guide',
    metaDescription: 'Compare verified European Anavar listings in EUR, learn how lot code checks work on our Lab Tests page, and review EU shipping.',
    bodyHtml: `<p>${'European batch-verifiable catalogue specifications in EUR. '.repeat(180)}</p>`,
    faq: [
      { question: 'Where to verify batch codes?', answer: 'Use /lab-tests.' },
      { question: 'What currency is used?', answer: 'EUR.' },
      { question: 'Are bulk tiers available?', answer: 'Yes, 6+ units on /wholesale.' },
    ],
    claimsToVerify: [],
  };
  const goodGate = runQualityGates(goodDraft, new Set(), config);
  if (!goodGate.passed) {
    console.error('GATE TEST FAILED: Compliant draft failed gate:', goodGate.failures);
    process.exit(1);
  }
  console.log('AUTO-BLOG GATE SELF-TESTS PASSED:', { badFailures: badGate.failures, goodWords: goodGate.wordCount });
}

function runUnpublish(slug) {
  if (!slug) {
    console.error('Usage: node scripts/auto-blog.mjs unpublish <slug>');
    process.exit(1);
  }
  const posts = readJson(POSTS_PATH, []);
  const next = posts.filter((p) => p.slug !== slug);
  if (next.length === posts.length) {
    console.error(`Auto-blog post not found: ${slug}`);
    process.exit(1);
  }
  writeJson(POSTS_PATH, next);
  console.log(`UNPUBLISHED auto-blog post: ${slug}`);
}

const [, , cmd, arg] = process.argv;
if (cmd === 'plan') runPlan();
else if (cmd === 'generate') await runGenerate(arg === '--dry-run');
else if (cmd === 'check') runCheck();
else if (cmd === 'unpublish') runUnpublish(arg);
else {
  console.log('Usage: node scripts/auto-blog.mjs <plan|generate|check|unpublish <slug>>');
  process.exit(1);
}
