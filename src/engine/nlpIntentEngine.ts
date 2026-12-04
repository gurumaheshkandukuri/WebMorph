import Fuse from 'fuse.js';
import nlp from 'compromise';
import {
  computeMatchRanges,
  rankFuzzyMatches,
  scoreFuzzyPair,
  type FuzzyMatchResult,
} from './fuzzyMatcher';
import type {
  ExtractedFilters,
  IntentObject,
  NlpSignal,
  PlaybookId,
  UrgencyBand,
} from '../types/webmorph';

interface IntentLexiconEntry {
  term: string;
  playbook: Exclude<PlaybookId, 'AMBIGUOUS' | 'DEFAULT'>;
  weight: number;
  isCanonical?: boolean;
}

interface EntityLexiconEntry {
  alias: string;
  canonical: string;
  kind: 'gateway' | 'issuer' | 'error_code' | 'merchant' | 'payment_rail';
  fuzzyAllowed?: boolean;
}

const INTENT_LEXICON: IntentLexiconEntry[] = [
  // Playbook C: Report / Executive (S1)
  { term: 'report', playbook: 'C', weight: 0.48, isCanonical: true },
  { term: 'summary', playbook: 'C', weight: 0.44, isCanonical: true },
  { term: 'executive', playbook: 'C', weight: 0.45, isCanonical: true },
  { term: 'weekly', playbook: 'C', weight: 0.36, isCanonical: true },
  { term: 'brief', playbook: 'C', weight: 0.42 },
  { term: 'briefing', playbook: 'C', weight: 0.45 },
  { term: 'leadership', playbook: 'C', weight: 0.4 },
  { term: 'exec', playbook: 'C', weight: 0.38 },
  { term: 'deck', playbook: 'C', weight: 0.38 },
  { term: 'board', playbook: 'C', weight: 0.38 },
  { term: 'overview', playbook: 'C', weight: 0.34 },
  { term: 'digest', playbook: 'C', weight: 0.4 },
  { term: 'recap', playbook: 'C', weight: 0.4 },
  { term: 'cfo', playbook: 'C', weight: 0.38 },
  { term: 'stakeholder', playbook: 'C', weight: 0.36 },

  // Playbook B: Monitor Incident (S2)
  { term: 'incident', playbook: 'B', weight: 0.48, isCanonical: true },
  { term: 'monitor', playbook: 'B', weight: 0.45, isCanonical: true },
  { term: 'live', playbook: 'B', weight: 0.36, isCanonical: true },
  { term: 'outage', playbook: 'B', weight: 0.46, isCanonical: true },
  { term: 'triage', playbook: 'B', weight: 0.48, isCanonical: true },
  { term: 'p1', playbook: 'B', weight: 0.46, isCanonical: true },
  { term: 'sev1', playbook: 'B', weight: 0.46 },
  { term: 'command', playbook: 'B', weight: 0.38 },
  { term: 'war room', playbook: 'B', weight: 0.46 },
  { term: 'respond', playbook: 'B', weight: 0.38 },
  { term: 'watch', playbook: 'B', weight: 0.32 },
  { term: 'down', playbook: 'B', weight: 0.38 },

  // Playbook A: Investigate (S3)
  { term: 'investigate', playbook: 'A', weight: 0.5, isCanonical: true },
  { term: 'failed', playbook: 'A', weight: 0.42, isCanonical: true },
  { term: 'failure', playbook: 'A', weight: 0.44, isCanonical: true },
  { term: 'failures', playbook: 'A', weight: 0.44, isCanonical: true },
  { term: 'fail', playbook: 'A', weight: 0.38 },
  { term: 'failing', playbook: 'A', weight: 0.42 },
  { term: 'diagnose', playbook: 'A', weight: 0.48, isCanonical: true },
  { term: 'root cause', playbook: 'A', weight: 0.5, isCanonical: true },
  { term: 'decline', playbook: 'A', weight: 0.42 },
  { term: 'declines', playbook: 'A', weight: 0.42 },
  { term: 'declining', playbook: 'A', weight: 0.42 },
  { term: 'timeout', playbook: 'A', weight: 0.42 },
  { term: 'timeouts', playbook: 'A', weight: 0.42 },
  { term: 'time out', playbook: 'A', weight: 0.42 },
  { term: 'timing out', playbook: 'A', weight: 0.44 },
  { term: 'error', playbook: 'A', weight: 0.38 },
  { term: 'errors', playbook: 'A', weight: 0.38 },
  { term: 'drop', playbook: 'A', weight: 0.35 },
  { term: 'spike', playbook: 'A', weight: 0.36 },
  { term: 'debug', playbook: 'A', weight: 0.44 },
  { term: 'troubleshoot', playbook: 'A', weight: 0.46 },
  { term: 'analyze', playbook: 'A', weight: 0.42 },
  { term: 'inspect', playbook: 'A', weight: 0.4 },
  { term: 'drill', playbook: 'A', weight: 0.38 },
];

const ENTITY_LEXICON: EntityLexiconEntry[] = [
  // Gateways
  { alias: 'paynova', canonical: 'PayNova', kind: 'gateway', fuzzyAllowed: true },
  { alias: 'bluearc', canonical: 'BlueArc', kind: 'gateway', fuzzyAllowed: true },
  { alias: 'zephyr', canonical: 'Zephyr', kind: 'gateway', fuzzyAllowed: true },
  { alias: 'astra', canonical: 'Astra', kind: 'gateway', fuzzyAllowed: true },

  // Issuers
  { alias: 'meridian bank', canonical: 'Meridian Bank', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'meridian', canonical: 'Meridian Bank', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'hdfc retail', canonical: 'HDFC Retail', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'hdfc', canonical: 'HDFC Retail', kind: 'issuer', fuzzyAllowed: false },
  { alias: 'icici prime', canonical: 'ICICI Prime', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'icici', canonical: 'ICICI Prime', kind: 'issuer', fuzzyAllowed: false },
  { alias: 'sbi cards', canonical: 'SBI Cards', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'sbi', canonical: 'SBI Cards', kind: 'issuer', fuzzyAllowed: false },
  { alias: 'axis corp', canonical: 'Axis Corp', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'axis', canonical: 'Axis Corp', kind: 'issuer', fuzzyAllowed: false },
  { alias: 'kotak crest', canonical: 'Kotak Crest', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'kotak', canonical: 'Kotak Crest', kind: 'issuer', fuzzyAllowed: false },
  { alias: 'induspay', canonical: 'IndusPay', kind: 'issuer', fuzzyAllowed: true },
  { alias: 'yesnet', canonical: 'YesNet', kind: 'issuer', fuzzyAllowed: true },

  // Error codes & synonyms
  { alias: 'gw_timeout', canonical: 'GW_TIMEOUT', kind: 'error_code', fuzzyAllowed: true },
  { alias: 'gateway timeout', canonical: 'GW_TIMEOUT', kind: 'error_code', fuzzyAllowed: true },
  { alias: 'timing out', canonical: 'GW_TIMEOUT', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'timed out', canonical: 'GW_TIMEOUT', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'timeout', canonical: 'GW_TIMEOUT', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'timeouts', canonical: 'GW_TIMEOUT', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'issuer unavailable', canonical: '91', kind: 'error_code', fuzzyAllowed: true },
  { alias: 'code 91', canonical: '91', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'error 91', canonical: '91', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'do not honor', canonical: '05', kind: 'error_code', fuzzyAllowed: true },
  { alias: 'code 05', canonical: '05', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'insufficient funds', canonical: '51', kind: 'error_code', fuzzyAllowed: true },
  { alias: 'code 51', canonical: '51', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'risk_decline', canonical: 'RISK_DECLINE', kind: 'error_code', fuzzyAllowed: true },
  { alias: 'risk decline', canonical: 'RISK_DECLINE', kind: 'error_code', fuzzyAllowed: true },
  { alias: 'over-blocking', canonical: 'RISK_DECLINE', kind: 'error_code', fuzzyAllowed: false },
  { alias: '3ds_fail', canonical: '3DS_FAIL', kind: 'error_code', fuzzyAllowed: true },
  { alias: '3ds fail', canonical: '3DS_FAIL', kind: 'error_code', fuzzyAllowed: false },
  { alias: '3ds', canonical: '3DS_FAIL', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'gw_5xx', canonical: 'GW_5XX', kind: 'error_code', fuzzyAllowed: true },
  { alias: '5xx', canonical: 'GW_5XX', kind: 'error_code', fuzzyAllowed: false },
  { alias: 'config_auth_err', canonical: 'CONFIG_AUTH_ERR', kind: 'error_code', fuzzyAllowed: true },

  // Merchants / Verticals
  { alias: 'zestbite', canonical: 'ZestBite Food Delivery', kind: 'merchant', fuzzyAllowed: true },
  { alias: 'food delivery', canonical: 'ZestBite Food Delivery', kind: 'merchant', fuzzyAllowed: true },
  { alias: 'skyhop', canonical: 'SkyHop Travel', kind: 'merchant', fuzzyAllowed: true },
  { alias: 'travel', canonical: 'SkyHop Travel', kind: 'merchant', fuzzyAllowed: false },
  { alias: 'cartwave', canonical: 'CartWave E-Commerce', kind: 'merchant', fuzzyAllowed: true },
  { alias: 'e-commerce', canonical: 'CartWave E-Commerce', kind: 'merchant', fuzzyAllowed: false },
  { alias: 'ecommerce', canonical: 'CartWave E-Commerce', kind: 'merchant', fuzzyAllowed: false },
  { alias: 'learnsphere', canonical: 'LearnSphere EdTech', kind: 'merchant', fuzzyAllowed: true },
  { alias: 'edtech', canonical: 'LearnSphere EdTech', kind: 'merchant', fuzzyAllowed: false },
  { alias: 'gridpulse', canonical: 'GridPulse Utilities', kind: 'merchant', fuzzyAllowed: true },
  { alias: 'utilities', canonical: 'GridPulse Utilities', kind: 'merchant', fuzzyAllowed: false },
  { alias: 'cloudstack', canonical: 'CloudStack SaaS', kind: 'merchant', fuzzyAllowed: true },
  { alias: 'saas', canonical: 'CloudStack SaaS', kind: 'merchant', fuzzyAllowed: false },

  // Payment rails
  { alias: 'upi', canonical: 'UPI', kind: 'payment_rail', fuzzyAllowed: false },
  { alias: 'cards', canonical: 'Cards', kind: 'payment_rail', fuzzyAllowed: false },
  { alias: 'netbanking', canonical: 'NetBanking', kind: 'payment_rail', fuzzyAllowed: false },
  { alias: 'wallet', canonical: 'Wallet', kind: 'payment_rail', fuzzyAllowed: false },
];

const URGENCY_CUES: Array<{ term: string; level: 'high' | 'critical' }> = [
  { term: 'p1', level: 'critical' },
  { term: 'sev1', level: 'critical' },
  { term: 'urgent', level: 'critical' },
  { term: 'asap', level: 'critical' },
  { term: 'critical', level: 'critical' },
  { term: 'outage', level: 'critical' },
  { term: 'down', level: 'critical' },
  { term: 'emergency', level: 'critical' },
  { term: 'fast', level: 'high' },
  { term: 'immediately', level: 'high' },
  { term: 'spike', level: 'high' },
  { term: 'quickly', level: 'high' },
];

const ENTITY_TAG_MAP: Array<{ kw: string; tag: string }> = [
  { kw: 'transaction', tag: 'transactions' },
  { kw: 'payment', tag: 'transactions' },
  { kw: 'checkout', tag: 'transactions' },
  { kw: 'gateway', tag: 'gateway' },
  { kw: 'issuer', tag: 'issuer' },
  { kw: 'bank', tag: 'issuer' },
  { kw: 'merchant', tag: 'merchant' },
  { kw: 'incident', tag: 'incident' },
  { kw: 'outage', tag: 'incident' },
  { kw: 'board', tag: 'board' },
  { kw: 'executive', tag: 'board' },
  { kw: 'leadership', tag: 'board' },
  { kw: 'error', tag: 'error_code' },
  { kw: 'timeout', tag: 'error_code' },
  { kw: 'decline', tag: 'error_code' },
  { kw: 'fraud', tag: 'risk' },
  { kw: 'risk', tag: 'risk' },
];

const intentFuse = new Fuse(INTENT_LEXICON, {
  keys: ['term'],
  threshold: 0.25,
  includeScore: true,
  ignoreLocation: true,
  minMatchCharLength: 4,
});

const entityFuse = new Fuse(
  ENTITY_LEXICON.filter((e) => e.fuzzyAllowed),
  {
    keys: ['alias'],
    threshold: 0.32,
    includeScore: true,
    ignoreLocation: true,
    minMatchCharLength: 4,
  }
);

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholePhrase(text: string, phrase: string): boolean {
  const re = new RegExp(`(?:^|[^a-z0-9_])${escapeRegExp(phrase)}(?:$|[^a-z0-9_])`, 'i');
  return re.test(text);
}

const BM25_PROTOTYPES: Array<{
  playbook: 'A' | 'B' | 'C';
  utterance: string;
}> = [
  { playbook: 'A', utterance: 'customers cannot complete checkout payments' },
  { playbook: 'A', utterance: 'banks are rejecting cards and transactions' },
  { playbook: 'A', utterance: 'why are payments failing or timing out' },
  { playbook: 'A', utterance: 'trace root cause of issuer declines' },
  { playbook: 'B', utterance: 'live war room active outage status' },
  { playbook: 'B', utterance: 'monitor ongoing p1 incident triage' },
  { playbook: 'B', utterance: 'track live spike and alert stream' },
  { playbook: 'C', utterance: 'numbers and metrics for leadership' },
  { playbook: 'C', utterance: 'executive briefing deck for board' },
  { playbook: 'C', utterance: 'weekly payment performance summary' },
];

function scoreBm25Prototypes(normalized: string): Record<'A' | 'B' | 'C', number> {
  const stopWords = new Set(['the', 'for', 'and', 'are', 'with', 'that', 'this', 'from', 'into']);
  const qTokens = Array.from(
    new Set(
      normalized
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !stopWords.has(t))
    )
  );
  const scores: Record<'A' | 'B' | 'C', number> = { A: 0, B: 0, C: 0 };
  if (qTokens.length === 0) return scores;

  for (const proto of BM25_PROTOTYPES) {
    const pTokens = proto.utterance.split(/\s+/);
    const matchedProto = new Set<string>();
    for (const qt of qTokens) {
      const match = pTokens.find(
        (pt) =>
          !matchedProto.has(pt) &&
          (pt === qt || (qt.length >= 5 && scoreFuzzyPair(qt, pt).score >= 0.88))
      );
      if (match) matchedProto.add(match);
    }
    const hits = matchedProto.size;
    if (hits >= 2) {
      const sim = (hits * 1.4) / (pTokens.length * 0.45 + hits);
      scores[proto.playbook] = Math.max(scores[proto.playbook], Number(Math.min(0.92, sim * 0.96).toFixed(2)));
    }
  }
  return scores;
}

export function extractEntitiesFromQuery(rawText: string, normalized: string): ExtractedFilters {
  const gateways = new Set<string>();
  const issuers = new Set<string>();
  const error_codes = new Set<string>();
  const merchants = new Set<string>();
  const payment_rails = new Set<string>();
  const urgency_cues = new Set<string>();
  const excluded_gateways = new Set<string>();
  const excluded_issuers = new Set<string>();
  const excluded_error_codes = new Set<string>();
  const corrections: string[] = [];

  const addByKind = (entry: EntityLexiconEntry, negated = false) => {
    if (negated) {
      if (entry.kind === 'gateway') excluded_gateways.add(entry.canonical);
      else if (entry.kind === 'issuer') excluded_issuers.add(entry.canonical);
      else if (entry.kind === 'error_code') excluded_error_codes.add(entry.canonical);
      return;
    }
    if (entry.kind === 'gateway') gateways.add(entry.canonical);
    else if (entry.kind === 'issuer') issuers.add(entry.canonical);
    else if (entry.kind === 'error_code') error_codes.add(entry.canonical);
    else if (entry.kind === 'merchant') merchants.add(entry.canonical);
    else if (entry.kind === 'payment_rail') payment_rails.add(entry.canonical);
  };

  // 0. Negation / exclusion clauses (e.g. "without PayNova", "exclude code 91", "not Meridian")
  const negationRanges: Array<[number, number]> = [];
  const negRegex = /\b(?:without|exclude|excluding|except|not|non-)\s+([a-z0-9_\s-]{2,28}?)(?=\s+(?:and|or|since|last|between|amount|latency|failures?|declines?)|$|[.,?])/gi;
  let negMatch: RegExpExecArray | null;
  while ((negMatch = negRegex.exec(normalized)) !== null) {
    negationRanges.push([negMatch.index, negMatch.index + negMatch[0].length]);
    const clause = negMatch[1].trim();
    for (const entry of ENTITY_LEXICON) {
      if (hasWholePhrase(clause, entry.alias)) {
        addByKind(entry, true);
      }
    }
    if (/(?:^|\s)(?:code|err|error)?\s*91(?:\s|$)/i.test(clause)) {
      excluded_error_codes.add('91');
    }
  }

  const isInsideNegation = (phrase: string): boolean => {
    const idx = normalized.indexOf(phrase.toLowerCase());
    if (idx === -1) return false;
    return negationRanges.some(([s, e]) => idx >= s && idx < e);
  };

  // 1. Exact phrase matching against ENTITY_LEXICON (respecting negations)
  for (const entry of ENTITY_LEXICON) {
    if (hasWholePhrase(normalized, entry.alias) && !isInsideNegation(entry.alias)) {
      addByKind(entry, false);
    }
  }

  // Standalone numeric code 91 without % sign (respecting negations)
  if (/(?:^|\s)(?:code|err|error)?\s*91(?:\s|$|[?.,!])/i.test(normalized) && !excluded_error_codes.has('91')) {
    error_codes.add('91');
  }

  // 2. Ensemble fuzzy matching (Fuse.js + Damerau-Levenshtein + Jaro-Winkler + Phonetic)
  const tokens = normalized
    .replace(/[^a-z0-9_\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4)
    .slice(0, 24);
  const bigrams: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    bigrams.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  for (const candidate of [...tokens, ...bigrams]) {
    if (isInsideNegation(candidate)) continue;
    const fuseHits = entityFuse.search(candidate, { limit: 1 });
    if (fuseHits.length > 0 && (fuseHits[0].score ?? 1) <= 0.32) {
      const item = fuseHits[0].item;
      addByKind(item, false);
      if (candidate !== item.alias && !corrections.includes(item.canonical)) {
        corrections.push(item.canonical);
      }
      continue;
    }
    // Check Damerau-Levenshtein / Jaro-Winkler / Phonetic ensemble (length-bucketed)
    let bestEntry: EntityLexiconEntry | null = null;
    let bestScore = 0;
    for (const entry of FUZZY_ELIGIBLE_ENTITIES) {
      if (Math.abs(candidate.length - entry.alias.length) > 3) continue;
      const { score } = scoreFuzzyPair(candidate, entry.alias);
      if (score >= 0.78 && score > bestScore) {
        bestScore = score;
        bestEntry = entry;
      }
    }
    if (bestEntry) {
      addByKind(bestEntry, false);
      if (candidate !== bestEntry.alias && !corrections.includes(bestEntry.canonical)) {
        corrections.push(bestEntry.canonical);
      }
    }
  }

  // 3. Urgency cues
  for (const cue of URGENCY_CUES) {
    if (hasWholePhrase(normalized, cue.term)) {
      urgency_cues.add(cue.term);
    }
  }

  // 4. Numeric thresholds (e.g. "amount > 5000", "over ₹5000", "latency > 1000ms")
  const amountMatch = rawText.match(
    /\b(?:amount|value)\s*(?:>|>=|over|above)?\s*₹?\s*(\d{3,7})\b|(?:over|above|>)\s*₹?\s*(\d{3,7})\b/i
  );
  const latencyMatch = rawText.match(
    /\b(?:latency)\s*(?:>|>=|slower than|above)?\s*(\d{3,5})\s*ms\b|(?:slower than|>)\s*(\d{3,5})\s*ms\b/i
  );

  // 5. Time hint extraction (e.g. "since 11am", "last 2 hours", "between 10am and 11:30", "this morning")
  const timeMatch = rawText.match(
    /\b(between\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s+and\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|since\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|last\s+\d+\s*(?:m|min|h|hr|hours?|days?)|this\s+morning)\b/i
  );

  for (const g of excluded_gateways) gateways.delete(g);
  for (const iss of excluded_issuers) issuers.delete(iss);
  for (const ec of excluded_error_codes) error_codes.delete(ec);

  return {
    gateways: Array.from(gateways),
    issuers: Array.from(issuers),
    error_codes: Array.from(error_codes),
    merchants: Array.from(merchants),
    payment_rails: Array.from(payment_rails),
    urgency_cues: Array.from(urgency_cues),
    excluded_gateways: excluded_gateways.size > 0 ? Array.from(excluded_gateways) : undefined,
    excluded_issuers: excluded_issuers.size > 0 ? Array.from(excluded_issuers) : undefined,
    excluded_error_codes:
      excluded_error_codes.size > 0 ? Array.from(excluded_error_codes) : undefined,
    min_amount_inr: amountMatch ? Number(amountMatch[1] ?? amountMatch[2]) : undefined,
    min_latency_ms: latencyMatch ? Number(latencyMatch[1] ?? latencyMatch[2]) : undefined,
    spell_correction: corrections.length > 0 ? corrections.join(', ') : undefined,
    time_hint: timeMatch ? timeMatch[1] : undefined,
  };
}

const FUZZY_ELIGIBLE_ENTITIES = ENTITY_LEXICON.filter((e) => e.fuzzyAllowed);
const NLP_PARSE_CACHE = new Map<string, IntentObject>();
const TYPEAHEAD_CACHE = new Map<string, TypeaheadSuggestion[]>();

export function parseIntentWithNLP(rawText: string): IntentObject {
  const normalized = rawText.trim().toLowerCase().replace(/\s+/g, ' ');
  const cached = NLP_PARSE_CACHE.get(normalized);
  if (cached) {
    return { ...cached, raw_text: rawText };
  }

  const result = parseIntentWithNLPUncached(rawText, normalized);
  if (NLP_PARSE_CACHE.size >= 256) {
    const oldest = NLP_PARSE_CACHE.keys().next().value;
    if (oldest !== undefined) NLP_PARSE_CACHE.delete(oldest);
  }
  NLP_PARSE_CACHE.set(normalized, result);
  return result;
}

function parseIntentWithNLPUncached(rawText: string, normalized: string): IntentObject {

  if (
    normalized === '' ||
    normalized === 'reset' ||
    normalized === 'default' ||
    normalized === 'default dashboard'
  ) {
    return {
      raw_text: rawText,
      normalized_text: normalized || 'default',
      task_type: 'default',
      entities: [],
      time_scope: 'today',
      urgency_level: 'calm',
      confidence: 1.0,
      matched_keywords: ['default'],
      playbook_id: 'DEFAULT',
    };
  }

  const extracted_filters = extractEntitiesFromQuery(rawText, normalized);
  const signals: NlpSignal[] = [];
  const scores: Record<'A' | 'B' | 'C', number> = { A: 0, B: 0, C: 0 };
  const canonicalHits: Record<'A' | 'B' | 'C', string[]> = { A: [], B: [], C: [] };

  // 1. compromise POS / verb-noun / question-word analysis
  const doc = nlp(rawText);
  const verbInfinitives = doc.verbs().toInfinitive().out('array') as string[];
  const searchSpace = `${normalized} ${verbInfinitives.join(' ').toLowerCase()}`.trim();

  if (
    /^(why|what|how)\b/i.test(normalized) &&
    (extracted_filters.gateways.length > 0 ||
      extracted_filters.issuers.length > 0 ||
      extracted_filters.error_codes.length > 0 ||
      /(fail|declin|timeout|time out|error|drop|slow|block)/i.test(searchSpace))
  ) {
    scores.A += 0.34;
    signals.push({
      term: normalized.split(' ')[0] ?? 'why',
      matched_to: 'interrogative_root_cause',
      playbook: 'A',
      match_type: 'pos_pattern',
      score: 0.34,
    });
  }

  if (
    /\b(check|look|review|find|show)\b/i.test(normalized) &&
    /(fail|declin|timeout|time out|error|drop|issue)/i.test(searchSpace)
  ) {
    scores.A += 0.28;
    signals.push({
      term: 'verb+error_pattern',
      matched_to: 'investigate_action',
      playbook: 'A',
      match_type: 'pos_pattern',
      score: 0.28,
    });
  }

  // 2. Exact & synonym lexicon matching
  const seenLexiconKeys = new Set<string>();
  for (const entry of INTENT_LEXICON) {
    if (hasWholePhrase(searchSpace, entry.term)) {
      const key = `${entry.playbook}:${entry.term}`;
      if (seenLexiconKeys.has(key)) continue;
      seenLexiconKeys.add(key);
      scores[entry.playbook] += entry.weight;
      if (entry.isCanonical) {
        canonicalHits[entry.playbook].push(entry.term);
      }
      signals.push({
        term: entry.term,
        matched_to: entry.term,
        playbook: entry.playbook,
        match_type: entry.isCanonical ? 'exact' : 'synonym',
        score: Number(entry.weight.toFixed(2)),
      });
    }
  }

  // 3. Fuse.js fuzzy matching on tokens & bigrams not already matched
  const tokens = normalized
    .replace(/[^a-z0-9_\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4);
  const bigrams: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    bigrams.push(`${tokens[i]} ${tokens[i + 1]}`);
  }

  for (const token of [...tokens, ...bigrams]) {
    const hits = intentFuse.search(token, { limit: 1 });
    if (hits.length > 0) {
      const hit = hits[0];
      const fuseDist = hit.score ?? 1;
      const entry = hit.item;
      const key = `${entry.playbook}:${entry.term}`;
      if (!seenLexiconKeys.has(key) && fuseDist <= 0.25) {
        seenLexiconKeys.add(key);
        const fuzzyScore = Number((entry.weight * (1 - fuseDist)).toFixed(2));
        scores[entry.playbook] += fuzzyScore;
        if (entry.isCanonical) {
          canonicalHits[entry.playbook].push(entry.term);
        }
        signals.push({
          term: token,
          matched_to: entry.term,
          playbook: entry.playbook,
          match_type: 'fuzzy',
          score: fuzzyScore,
        });
      }
    }
  }

  // 3b. BM25 utterance prototype similarity for zero-keyword paraphrases
  const bm25 = scoreBm25Prototypes(normalized);
  for (const pb of ['A', 'B', 'C'] as const) {
    if (bm25[pb] >= 0.45 && scores[pb] < 0.6) {
      scores[pb] = Math.max(scores[pb], bm25[pb]);
      signals.push({
        term: 'semantic_phrase',
        matched_to: `bm25_playbook_${pb}`,
        playbook: pb,
        match_type: 'bm25_prototype',
        score: bm25[pb],
      });
    }
  }

  // 4. Domain entity presence or TXN- ID reinforces Investigation (A) if no Report/Incident cues dominate
  const txnIdMatch = rawText.match(/\b(txn-[a-z0-9-]*)\b/i);
  if (txnIdMatch) {
    scores.A += 0.72;
    signals.push({
      term: txnIdMatch[1].toUpperCase(),
      matched_to: 'transaction_id_lookup',
      playbook: 'A',
      match_type: 'exact',
      score: 0.72,
    });
  }

  const entityCount =
    extracted_filters.gateways.length +
    extracted_filters.issuers.length +
    extracted_filters.error_codes.length +
    extracted_filters.merchants.length +
    (extracted_filters.excluded_gateways?.length ?? 0) +
    (extracted_filters.excluded_issuers?.length ?? 0) +
    (extracted_filters.excluded_error_codes?.length ?? 0);
  if (entityCount > 0 && scores.C < 0.45 && scores.B < 0.45) {
    const entityBoost = Math.max(0.64, Math.min(0.85, entityCount * 0.34));
    scores.A += entityBoost;
    signals.push({
      term: [
        ...extracted_filters.gateways,
        ...extracted_filters.issuers,
        ...extracted_filters.error_codes,
        ...extracted_filters.merchants,
      ].join(', '),
      matched_to: 'domain_entity_context',
      playbook: 'A',
      match_type: 'pos_pattern',
      score: Number(entityBoost.toFixed(2)),
    });
  }

  // 5. Playbook selection with S1 (C) > S2 (B) > S3 (A) canonical precedence
  let playbook_id: PlaybookId = 'AMBIGUOUS';
  let task_type: IntentObject['task_type'] = 'default';
  let confidence = 0.25;

  if (canonicalHits.C.length > 0 && scores.C >= 0.45) {
    playbook_id = 'C';
    task_type = 'report';
    confidence = Math.min(0.98, 0.72 + scores.C * 0.22);
  } else if (canonicalHits.B.length > 0 && scores.B >= 0.45) {
    playbook_id = 'B';
    task_type = 'monitor';
    confidence = Math.min(0.98, 0.72 + scores.B * 0.22);
  } else if (canonicalHits.A.length > 0 && scores.A >= 0.45) {
    playbook_id = 'A';
    task_type = 'investigate';
    confidence = Math.min(0.98, 0.72 + scores.A * 0.22);
  } else {
    // Score-based winner across A / B / C when synonyms/fuzzy/POS patterns matched
    const ranked = (['C', 'B', 'A'] as const)
      .map((pb) => ({ pb, score: scores[pb] }))
      .sort((x, y) => y.score - x.score);
    const top = ranked[0];
    if (top.score >= 0.6) {
      playbook_id = top.pb;
      task_type = top.pb === 'C' ? 'report' : top.pb === 'B' ? 'monitor' : 'investigate';
      confidence = Math.min(0.95, 0.6 + (top.score - 0.6) * 0.35);
    } else {
      playbook_id = 'AMBIGUOUS';
      task_type = 'default';
      confidence = Math.min(0.55, Math.max(0.25, Number(top.score.toFixed(2))));
    }
  }

  // 6. Semantic entity tags
  const entityTags = new Set<string>();
  for (const { kw, tag } of ENTITY_TAG_MAP) {
    if (normalized.includes(kw)) entityTags.add(tag);
  }
  if (extracted_filters.gateways.length > 0) entityTags.add('gateway');
  if (extracted_filters.issuers.length > 0) entityTags.add('issuer');
  if (extracted_filters.error_codes.length > 0) entityTags.add('error_code');
  if (extracted_filters.merchants.length > 0) entityTags.add('merchant');

  // 7. Time scope & urgency calibration
  const time_scope: IntentObject['time_scope'] = normalized.includes('weekly')
    ? 'weekly'
    : normalized.includes('live') || playbook_id === 'B'
    ? 'live'
    : extracted_filters.time_hint
    ? 'custom'
    : 'today';

  const hasCriticalCue = extracted_filters.urgency_cues.some((c) =>
    ['p1', 'sev1', 'urgent', 'asap', 'critical', 'outage', 'down', 'emergency'].includes(c)
  );
  const hasHighCue = extracted_filters.urgency_cues.some((c) =>
    ['fast', 'immediately', 'spike', 'quickly'].includes(c)
  );

  const urgency_level: UrgencyBand = hasCriticalCue
    ? 'critical'
    : hasHighCue || playbook_id === 'B'
    ? 'high'
    : playbook_id === 'A'
    ? 'elevated'
    : 'calm';

  const matched_keywords =
    signals.length > 0
      ? Array.from(new Set(signals.map((s) => s.term)))
      : [];

  return {
    raw_text: rawText,
    normalized_text: normalized,
    task_type,
    entities: Array.from(entityTags),
    time_scope,
    urgency_level,
    confidence: Number(confidence.toFixed(2)),
    matched_keywords,
    playbook_id,
    extracted_filters,
    nlp_signals: signals,
  };
}

export interface TypeaheadSuggestion {
  id: string;
  label: string;
  category: 'Gateway' | 'Issuer' | 'Merchant' | 'Error Code' | 'Workflow' | 'Transaction';
  query: string;
  playbookLabel: 'Investigate' | 'Monitor Incident' | 'Executive Report';
  description: string;
  matchedRanges?: Array<[number, number]>;
  matchMethod?: FuzzyMatchResult<TypeaheadSuggestion>['method'];
  didYouMean?: string;
}

const TYPEAHEAD_CATALOG: TypeaheadSuggestion[] = [
  // Gateways
  {
    id: 'gw-paynova',
    label: 'PayNova',
    category: 'Gateway',
    query: 'Investigate PayNova failures',
    playbookLabel: 'Investigate',
    description: 'Filter failures and latency by PayNova gateway',
  },
  {
    id: 'gw-bluearc',
    label: 'BlueArc',
    category: 'Gateway',
    query: 'Investigate BlueArc failures',
    playbookLabel: 'Investigate',
    description: 'Filter failures and latency by BlueArc gateway',
  },
  {
    id: 'gw-zephyr',
    label: 'Zephyr',
    category: 'Gateway',
    query: 'Investigate Zephyr failures',
    playbookLabel: 'Investigate',
    description: 'Filter failures and latency by Zephyr gateway',
  },
  {
    id: 'gw-astra',
    label: 'Astra',
    category: 'Gateway',
    query: 'Investigate Astra failures',
    playbookLabel: 'Investigate',
    description: 'Filter failures and latency by Astra gateway',
  },
  // Issuers
  {
    id: 'iss-meridian',
    label: 'Meridian Bank',
    category: 'Issuer',
    query: 'Check Meridian Bank failures',
    playbookLabel: 'Investigate',
    description: 'Scope to Meridian Bank BINs and code 91 declines',
  },
  {
    id: 'iss-hdfc',
    label: 'HDFC Retail',
    category: 'Issuer',
    query: 'Check HDFC Retail failures',
    playbookLabel: 'Investigate',
    description: 'Scope to HDFC Retail issuer declines',
  },
  {
    id: 'iss-icici',
    label: 'ICICI Prime',
    category: 'Issuer',
    query: 'Check ICICI Prime failures',
    playbookLabel: 'Investigate',
    description: 'Scope to ICICI Prime issuer declines',
  },
  {
    id: 'iss-sbi',
    label: 'SBI Cards',
    category: 'Issuer',
    query: 'Check SBI Cards failures',
    playbookLabel: 'Investigate',
    description: 'Scope to SBI Cards issuer declines',
  },
  // Merchants / Verticals
  {
    id: 'mer-food',
    label: 'ZestBite Food Delivery',
    category: 'Merchant',
    query: 'Investigate Food Delivery failures',
    playbookLabel: 'Investigate',
    description: 'Filter to Food Delivery merchant impact and transactions',
  },
  {
    id: 'mer-travel',
    label: 'SkyHop Travel',
    category: 'Merchant',
    query: 'Investigate Travel failures',
    playbookLabel: 'Investigate',
    description: 'Filter to Travel merchant impact and transactions',
  },
  {
    id: 'mer-ecom',
    label: 'CartWave E-Commerce',
    category: 'Merchant',
    query: 'Investigate E-Commerce failures',
    playbookLabel: 'Investigate',
    description: 'Filter to E-Commerce merchant impact and transactions',
  },
  {
    id: 'mer-edtech',
    label: 'LearnSphere EdTech',
    category: 'Merchant',
    query: 'Investigate EdTech failures',
    playbookLabel: 'Investigate',
    description: 'Filter to EdTech merchant impact and transactions',
  },
  {
    id: 'mer-util',
    label: 'GridPulse Utilities',
    category: 'Merchant',
    query: 'Investigate Utilities failures',
    playbookLabel: 'Investigate',
    description: 'Filter to Utilities merchant impact and transactions',
  },
  {
    id: 'mer-saas',
    label: 'CloudStack SaaS',
    category: 'Merchant',
    query: 'Investigate SaaS failures',
    playbookLabel: 'Investigate',
    description: 'Filter to SaaS merchant impact and transactions',
  },
  // Error codes
  {
    id: 'err-timeout',
    label: 'GW_TIMEOUT (Gateway Timeout)',
    category: 'Error Code',
    query: 'Investigate GW_TIMEOUT failures',
    playbookLabel: 'Investigate',
    description: 'Filter transactions with gateway timeout errors',
  },
  {
    id: 'err-91',
    label: 'Code 91 (Issuer Unavailable)',
    category: 'Error Code',
    query: 'Investigate code 91 failures',
    playbookLabel: 'Investigate',
    description: 'Filter transactions with issuer code 91 declines',
  },
  {
    id: 'err-risk',
    label: 'RISK_DECLINE (Risk Rule)',
    category: 'Error Code',
    query: 'Investigate RISK_DECLINE failures',
    playbookLabel: 'Investigate',
    description: 'Filter transactions blocked by risk rules',
  },
  {
    id: 'err-5xx',
    label: 'GW_5XX (Gateway 5xx Error)',
    category: 'Error Code',
    query: 'Investigate GW_5XX failures',
    playbookLabel: 'Investigate',
    description: 'Filter transactions with gateway 5xx errors',
  },
  // Workflows
  {
    id: 'wf-investigate',
    label: "Investigate today's failed transactions",
    category: 'Workflow',
    query: "Investigate today's failed transactions",
    playbookLabel: 'Investigate',
    description: 'Guided 4-step root-cause investigation',
  },
  {
    id: 'wf-incident',
    label: 'Monitor live outage / incident',
    category: 'Workflow',
    query: 'Monitor during the incident',
    playbookLabel: 'Monitor Incident',
    description: 'Live incident triage board with action rail',
  },
  {
    id: 'wf-report',
    label: 'Weekly summary for the board',
    category: 'Workflow',
    query: 'Weekly summary for the board',
    playbookLabel: 'Executive Report',
    description: 'Read-only executive briefing for leadership',
  },
];

const typeaheadFuse = new Fuse(TYPEAHEAD_CATALOG, {
  keys: ['label', 'category', 'query', 'description'],
  threshold: 0.35,
  includeScore: true,
  ignoreLocation: true,
  minMatchCharLength: 2,
});

export function getTypeaheadSuggestions(query: string): TypeaheadSuggestion[] {
  const trimmed = query.trim();
  const cacheKey = trimmed.toLowerCase();
  const cached = TYPEAHEAD_CACHE.get(cacheKey);
  if (cached) return cached;

  if (trimmed.length < 2) {
    return TYPEAHEAD_CATALOG.filter((item) => item.category === 'Workflow');
  }

  const results: TypeaheadSuggestion[] = [];
  const seen = new Set<string>();

  if (/^txn-/i.test(trimmed)) {
    const upper = trimmed.toUpperCase();
    results.push({
      id: `txn-${upper}`,
      label: `Transaction ${upper}`,
      category: 'Transaction',
      query: upper,
      playbookLabel: 'Investigate',
      description: `Open investigation and filter failed transactions matching ${upper}`,
      matchedRanges: computeMatchRanges(`Transaction ${upper}`, upper),
      matchMethod: 'prefix',
    });
  }

  // 1. Multi-algorithm fuzzy ranking (Exact, Prefix, Damerau-Levenshtein, Jaro-Winkler, Phonetic)
  const ensembleHits = rankFuzzyMatches(
    trimmed,
    TYPEAHEAD_CATALOG,
    (item) => [item.label, item.query, item.category],
    0.66,
    6
  );

  for (const hit of ensembleHits) {
    if (!seen.has(hit.item.id)) {
      seen.add(hit.item.id);
      const isCorrection =
        hit.method !== 'exact' &&
        hit.method !== 'prefix' &&
        !hit.item.label.toLowerCase().includes(trimmed.toLowerCase());
      results.push({
        ...hit.item,
        matchedRanges: hit.matchedRanges,
        matchMethod: hit.method,
        didYouMean: isCorrection ? hit.item.label : undefined,
      });
    }
  }

  // 2. Fuse.js fallback for multi-word description matches
  for (const hit of typeaheadFuse.search(trimmed, { limit: 6 })) {
    if (!seen.has(hit.item.id)) {
      seen.add(hit.item.id);
      results.push({
        ...hit.item,
        matchedRanges: computeMatchRanges(hit.item.label, trimmed),
        matchMethod: 'jaro_winkler',
      });
    }
  }

  const finalResults = results.slice(0, 6);
  if (TYPEAHEAD_CACHE.size >= 256) {
    const oldest = TYPEAHEAD_CACHE.keys().next().value;
    if (oldest !== undefined) TYPEAHEAD_CACHE.delete(oldest);
  }
  TYPEAHEAD_CACHE.set(cacheKey, finalResults);
  return finalResults;
}
