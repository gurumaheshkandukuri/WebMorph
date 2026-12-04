import { beforeEach, describe, expect, it } from 'vitest';
import fuzzyMatcherRaw from '../fuzzyMatcher.ts?raw';
import nlpEngineRaw from '../nlpIntentEngine.ts?raw';
import {
  damerauLevenshteinDistance,
  jaroWinklerSimilarity,
  phoneticCode,
} from '../fuzzyMatcher';
import { parseIntent } from '../compiler';
import { getTypeaheadSuggestions } from '../nlpIntentEngine';
import { useWebMorphStore } from '../../store/useWebMorphStore';

describe('Tier 1 NLP Intent & Entity Extraction Engine', () => {
  beforeEach(() => {
    useWebMorphStore.getState().resetDashboard();
    useWebMorphStore.getState().setPlayhead('10:30');
  });

  it('N-NLP-1: NLP engine file contains zero non-deterministic calls', () => {
    expect(nlpEngineRaw).not.toMatch(/performance\.now|Date\.now|new Date|Math\.random|localeCompare/);
  });

  it('N-NLP-2: Classifies natural-language variations, synonyms, and multi-clause queries accurately', () => {
    const q1 = parseIntent('why are PayNova UPI payments timing out since 11am?');
    expect(q1.playbook_id).toBe('A');
    expect(q1.confidence).toBeGreaterThanOrEqual(0.6);
    expect(q1.extracted_filters?.gateways).toContain('PayNova');
    expect(q1.extracted_filters?.error_codes).toContain('GW_TIMEOUT');
    expect(q1.extracted_filters?.payment_rails).toContain('UPI');
    expect(q1.extracted_filters?.time_hint).toBe('since 11am');

    const q2 = parseIntent('show me Meridian bank declines');
    expect(q2.playbook_id).toBe('A');
    expect(q2.confidence).toBeGreaterThanOrEqual(0.6);
    expect(q2.extracted_filters?.issuers).toContain('Meridian Bank');

    const q3 = parseIntent('check checkout errors fast');
    expect(q3.playbook_id).toBe('A');
    expect(q3.urgency_level).toBe('high');
    expect(q3.extracted_filters?.urgency_cues).toContain('fast');

    const q4 = parseIntent('exec deck for leadership');
    expect(q4.playbook_id).toBe('C');
    expect(q4.confidence).toBeGreaterThanOrEqual(0.6);
  });

  it('N-NLP-3: Tolerates typos via Fuse.js fuzzy matching on intent & entity terms', () => {
    const typoQuery = parseIntent('invesigate PayNva faield payments');
    expect(typoQuery.playbook_id).toBe('A');
    expect(typoQuery.confidence).toBeGreaterThanOrEqual(0.6);
    expect(typoQuery.extracted_filters?.gateways).toContain('PayNova');

    const typoIssuer = parseIntent('diagnose Meridan Bank code 91');
    expect(typoIssuer.playbook_id).toBe('A');
    expect(typoIssuer.extracted_filters?.issuers).toContain('Meridian Bank');
    expect(typoIssuer.extracted_filters?.error_codes).toContain('91');
  });

  it('N-NLP-4: Preserves S1 > S2 > S3 precedence and keeps genuinely ambiguous queries below 0.60', () => {
    expect(parseIntent('weekly incident report').playbook_id).toBe('C');
    expect(parseIntent('investigate incident outage').playbook_id).toBe('B');
    expect(parseIntent('investigate failed payments').playbook_id).toBe('A');

    const amb = parseIntent('check weird checkout behavior');
    expect(amb.playbook_id).toBe('AMBIGUOUS');
    expect(amb.confidence).toBeLessThan(0.6);
  });

  it('N-NLP-5: Auto-applies extracted entity filters to investigationContext.cluster in store', () => {
    const store = useWebMorphStore.getState();
    store.setIntent('Investigate PayNova GW_TIMEOUT failures');

    const state = useWebMorphStore.getState();
    expect(state.plan.playbook_id).toBe('A');
    expect(state.investigationContext.cluster.provenance).toBe('user');
    expect(state.investigationContext.cluster.value.gateway).toBe('PayNova');
    expect(state.investigationContext.cluster.value.error_code).toBe('GW_TIMEOUT');
    expect(state.investigationContext.cluster.value.refinement_chips).toEqual(
      expect.arrayContaining(['PayNova', 'GW_TIMEOUT'])
    );

    // Quick-prompt queries extract entities & apply filters
    store.setIntent('Check Meridian Bank failures');
    const meridianState = useWebMorphStore.getState();
    expect(meridianState.plan.playbook_id).toBe('A');
    expect(meridianState.investigationContext.cluster.provenance).toBe('user');
    expect(meridianState.investigationContext.cluster.value.issuer).toBe('Meridian Bank');

    // Clearing filters resets provenance back to default
    state.clearClusterFilters();
    expect(useWebMorphStore.getState().investigationContext.cluster.provenance).toBe('default');
    expect(useWebMorphStore.getState().investigationContext.cluster.value.refinement_chips).toEqual([]);
  });

  it('N-NLP-6: Live typeahead suggestions & TXN- ID fallback search', () => {
    const paySuggestions = getTypeaheadSuggestions('pay');
    expect(paySuggestions.some((s) => s.label === 'PayNova' && s.category === 'Gateway')).toBe(true);

    const merSuggestions = getTypeaheadSuggestions('merid');
    expect(merSuggestions.some((s) => s.label === 'Meridian Bank' && s.category === 'Issuer')).toBe(true);

    const txnSuggestions = getTypeaheadSuggestions('TXN-10');
    expect(txnSuggestions[0]?.category).toBe('Transaction');

    // Direct TXN- ID query morphs to Investigate (A) and sets searchTextFilter
    const store = useWebMorphStore.getState();
    store.setIntent('TXN-1002');
    const txnState = useWebMorphStore.getState();
    expect(txnState.plan.playbook_id).toBe('A');
    expect(txnState.searchTextFilter).toBe('TXN-1002');
  });

  it('N-NLP-7: Multi-algorithm fuzzy matcher (Damerau-Levenshtein, Jaro-Winkler, Phonetic) & determinism', () => {
    expect(fuzzyMatcherRaw).not.toMatch(/performance\.now|Date\.now|new Date|Math\.random|localeCompare/);
    expect(damerauLevenshteinDistance('PyaNova', 'PayNova')).toBe(1);
    expect(jaroWinklerSimilarity('payn', 'PayNova')).toBeGreaterThan(0.8);
    expect(phoneticCode('Zefir')).toBe(phoneticCode('Zephyr'));

    const transposition = parseIntent('PyaNova failures');
    expect(transposition.playbook_id).toBe('A');
    expect(transposition.extracted_filters?.gateways).toContain('PayNova');

    const phonetic = parseIntent('Zefir declines');
    expect(phonetic.playbook_id).toBe('A');
    expect(phonetic.extracted_filters?.gateways).toContain('Zephyr');

    const didYouMeanHits = getTypeaheadSuggestions('PyaNova');
    expect(didYouMeanHits[0]?.label).toBe('PayNova');
    expect(didYouMeanHits[0]?.didYouMean).toBe('PayNova');
  });

  it('N-NLP-8: Negations, multi-entity filters, and numeric thresholds', () => {
    const negQuery = parseIntent('failed transactions excluding PayNova and amount > 5000');
    expect(negQuery.playbook_id).toBe('A');
    expect(negQuery.extracted_filters?.excluded_gateways).toContain('PayNova');
    expect(negQuery.extracted_filters?.gateways).not.toContain('PayNova');
    expect(negQuery.extracted_filters?.min_amount_inr).toBe(5000);

    const store = useWebMorphStore.getState();
    store.setIntent('failed transactions excluding PayNova and amount > 5000');
    const state = useWebMorphStore.getState();
    expect(state.investigationContext.cluster.value.excluded_gateways).toContain('PayNova');
    expect(state.investigationContext.cluster.value.min_amount_inr).toBe(5000);
    expect(state.investigationContext.cluster.value.refinement_chips).toEqual(
      expect.arrayContaining(['Not PayNova', 'Amount > ₹5000'])
    );
  });

  it('N-NLP-9: BM25 utterance prototypes handle zero-keyword paraphrases', () => {
    const checkout = parseIntent('customers cannot complete checkout');
    expect(checkout.playbook_id).toBe('A');
    expect(checkout.confidence).toBeGreaterThanOrEqual(0.6);

    const leadership = parseIntent('numbers for leadership');
    expect(leadership.playbook_id).toBe('C');
    expect(leadership.confidence).toBeGreaterThanOrEqual(0.6);
  });
});
