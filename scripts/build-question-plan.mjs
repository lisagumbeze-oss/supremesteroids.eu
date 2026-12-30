#!/usr/bin/env node
/**
 * Question SEO Plan Builder & Validator for Supreme Steroids EU.
 * Verifies every "ready" question traces to verified facts in seo/facts.json.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const factsRaw = fs.readFileSync(path.join(ROOT, 'seo/facts.json'), 'utf8');
const questionsRaw = fs.readFileSync(path.join(ROOT, 'seo/questions.json'), 'utf8');
const facts = JSON.parse(factsRaw);
const bank = JSON.parse(questionsRaw);

function hasFactPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => (acc && part in acc ? acc[part] : undefined), obj) !== undefined;
}

const byType = {};
let readyCount = 0;
let needsFactCount = 0;

for (const q of bank.questions) {
  byType[q.type] = (byType[q.type] || 0) + 1;
  if (q.status === 'ready') {
    const sources = String(q.answerSource || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allPresent = sources.length > 0 && sources.every((s) => hasFactPath(facts, s));
    if (!allPresent) {
      console.error(`FACT MISSING for ready question ${q.id}: ${q.answerSource}`);
      process.exit(1);
    }
    readyCount += 1;
  } else {
    needsFactCount += 1;
  }
}

const plan = {
  generatedAt: new Date().toISOString(),
  factsHash: crypto.createHash('sha256').update(factsRaw).digest('hex').slice(0, 16),
  questionsHash: crypto.createHash('sha256').update(questionsRaw).digest('hex').slice(0, 16),
  summary: {
    totalQuestions: bank.questions.length,
    readyCount,
    needsFactCount,
    byType,
  },
  readyQuestions: bank.questions.filter((q) => q.status === 'ready'),
};

fs.writeFileSync(path.join(ROOT, 'seo/question-plan.json'), `${JSON.stringify(plan, null, 2)}\n`, 'utf8');
console.log('QUESTION PLAN BUILT:', JSON.stringify(plan.summary));
