import { describe, expect, it, vi } from 'vitest';
import { getPlayheadSnapshot } from '../../data/mockDataset';
import { WIDGET_REGISTRY } from '../../data/widgetRegistry';
import { clampAffinity } from '../../store/learningStorage';
import { useWebMorphStore } from '../../store/useWebMorphStore';
import { compilePlan, getUrgencyBand, parseIntent } from '../compiler';
import compilerRaw from '../compiler.ts?raw';
import { CloudLLMIntentSchema, parseIntentWithCloudLLM } from '../llmIntentParser';
import playbooksRaw from '../playbooks.ts?raw';

describe('WebMorph Milestone 2 Features', () => {
  it('CloudLLMIntentSchema validates closed enums strictly', () => {
    const valid = CloudLLMIntentSchema.parse({
      task_type: 'investigate',
      entities: ['gateway', 'transactions'],
      time_scope: 'today',
      urgency_level: 'high',
      confidence: 0.88,
    });
    expect(valid.task_type).toBe('investigate');

    expect(() =>
      CloudLLMIntentSchema.parse({
        task_type: 'freeform_unknown',
        entities: [],
        time_scope: 'today',
        urgency_level: 'calm',
        confidence: 0.5,
      })
    ).toThrow();
  });

  it('parseIntentWithCloudLLM falls back gracefully when no API key is configured', async () => {
    const res = await parseIntentWithCloudLLM('check weird checkout behavior');
    expect(res.intent).toBeNull();
    expect(res.usedCloudLLM).toBe(false);
    expect(res.fallbackReason).toBeDefined();
  });

  it('Tier 1 local rules populate parse_tier badge and ambiguous intent falls back to chooser', () => {
    const store = useWebMorphStore.getState();
    store.setIntent("Investigate today's failed transactions");
    expect(useWebMorphStore.getState().trace.header.parse_tier).toBe(
      'TIER 1: LOCAL RULES (LLM: NOT USED)'
    );

    store.setIntent('xyzzy unrecognized gibberish');
    expect(useWebMorphStore.getState().plan.is_ambiguous).toBe(true);
  });

  it('Affinity weights stay bounded [0.2, 0.8] and resetLearnedWeights clears them', () => {
    expect(clampAffinity(0.05)).toBe(0.2);
    expect(clampAffinity(0.95)).toBe(0.8);

    const store = useWebMorphStore.getState();
    store.recordWidgetFeedback('W02', 1);
    expect(useWebMorphStore.getState().contextVector.affinity_weights['W02']).toBe(0.6);

    store.resetLearnedWeights();
    expect(useWebMorphStore.getState().contextVector.affinity_weights).toEqual({});
  });

  it('getUrgencyBand enforces 0.05 downward hysteresis', () => {
    expect(getUrgencyBand(0.86, 'calm')).toBe('critical');
    expect(getUrgencyBand(0.82, 'critical')).toBe('critical');
    expect(getUrgencyBand(0.79, 'critical')).toBe('high');
    expect(getUrgencyBand(0.56, 'high')).toBe('high');
    expect(getUrgencyBand(0.54, 'high')).toBe('elevated');
  });

  it('E8 blocks empty cluster, E3 drops out-of-window focus_event, and exitWorkflow restores prior snapshot', () => {
    const store = useWebMorphStore.getState();
    store.resetDashboard();
    store.setIntent("Investigate today's failed transactions");
    expect(useWebMorphStore.getState().plan.playbook_id).toBe('A');

    // E8: empty cluster blocked
    const prevLabel = useWebMorphStore.getState().investigationContext.cluster.value.label;
    store.selectCluster({ failure_count: 0, member_ids: [] });
    expect(useWebMorphStore.getState().investigationContext.cluster.value.label).toBe(prevLabel);

    // E3: focus_event outside new window dropped
    store.selectFocusEvent({ id: 'EV-01', time: '09:58', title: 'Early event' });
    expect(useWebMorphStore.getState().investigationContext.focus_event.value?.id).toBe('EV-01');
    store.selectCluster({ start_time: '11:30', end_time: '12:15', failure_count: 500 });
    expect(useWebMorphStore.getState().investigationContext.focus_event.value).toBeNull();

    // Exit investigation restores default dashboard
    store.exitWorkflow();
    expect(useWebMorphStore.getState().plan.playbook_id).toBe('DEFAULT');
  });

  it('N-3: Gate codes G6/G7 and Override Log rule IDs map to real executed branches', () => {
    const store = useWebMorphStore.getState();
    store.setPlayhead('12:15');
    if (!useWebMorphStore.getState().contextVector.large_targets) {
      store.toggleAccessibility('large_targets');
    }
    store.setIntent('Monitor during the incident');

    const trace = useWebMorphStore.getState().trace;
    expect(trace.constraints.gate_results['W08'].codes).toContain('G7');
    expect(trace.constraints.gate_results['W04'].codes).toContain('G6');
    const firedIds = trace.override_log.map((o) => o.rule_id);
    expect(firedIds).toContain('A3');
    expect(firedIds).toContain('U3');
    expect(firedIds.every((id) => ['A1', 'A2', 'A3', 'A4', 'A6', 'U2', 'U3', 'U4', 'V2', 'V5'].includes(id))).toBe(true);
  });

  it('N-4: Pure engine files contain zero non-deterministic calls', () => {
    for (const content of [compilerRaw, playbooksRaw]) {
      expect(content).not.toMatch(/performance\.now|Date\.now|new Date|Math\.random|localeCompare/);
    }
  });

  it('N-6: Rules S1-S3, U2, U3, V5, A6, G4, 20s dwell, and dataset scale', () => {
    // S1 > S2 > S3
    expect(parseIntent('weekly incident report').playbook_id).toBe('C');
    expect(parseIntent('investigate incident outage').playbook_id).toBe('B');
    expect(parseIntent('investigate failed payments').playbook_id).toBe('A');

    // U2: Elevated urgency offers Switch to incident mode chip in Investigate
    const store = useWebMorphStore.getState();
    store.setPlayhead('10:30');
    store.setIntent("Investigate today's failed transactions");
    expect(useWebMorphStore.getState().plan.navigation.switch_to_incident_chip).toBe(true);

    // U3: High urgency (11:50) hides u <= -0.5 widgets (W11, W13)
    store.setPlayhead('11:50');
    const highTrace = useWebMorphStore.getState().trace;
    expect(highTrace.constraints.gate_results['W11'].codes).toContain('G7');
    expect(highTrace.constraints.gate_results['W13'].codes).toContain('G7');

    // A6: Low cognitive load caps max_visible to 2
    const cv = useWebMorphStore.getState().contextVector;
    const a6Out = compilePlan('Monitor during the incident', { ...cv, low_cognitive_load: true }, WIDGET_REGISTRY);
    expect(a6Out.plan.arrangement.max_visible).toBe(2);
    expect(a6Out.trace.override_log.some((o) => o.rule_id === 'A6')).toBe(true);

    // V5: Coarse pointer enforces 44px minimum target
    const v5Out = compilePlan('Monitor during the incident', { ...cv, pointer_type: 'touch', large_targets: false }, WIDGET_REGISTRY);
    expect(v5Out.plan.density_controls.min_target_px).toBeGreaterThanOrEqual(44);
    expect(v5Out.trace.override_log.some((o) => o.rule_id === 'V5')).toBe(true);

    // G4: Missing data produces placeholder
    const g4Out = compilePlan("Investigate today's failed transactions", { ...cv, x_data: 0.21, missing_data_widgets: ['W02'] }, WIDGET_REGISTRY);
    expect(g4Out.trace.constraints.gate_results['W02'].codes).toContain('G4');
    expect(g4Out.plan.arrangement.missing_role_placeholders?.some((p) => p.role === 'detect-list')).toBe(true);

    // F-02: 20s auto-urgency dwell cooldown
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'));
    expect(store.applyAutoUrgency(0.4)).toBe(true);
    expect(store.applyAutoUrgency(0.9)).toBe(false);
    vi.advanceTimersByTime(21_000);
    expect(store.applyAutoUrgency(0.9)).toBe(true);
    vi.useRealTimers();

    // F-04/F-06: Dataset scale at 12:15 Critical
    const snap = getPlayheadSnapshot('12:15');
    expect(snap.settlements.length).toBe(10);
    expect(snap.settlements.filter((s) => s.status === 'delayed').length).toBe(1);
    expect(snap.chargebacks.length).toBe(26);
    expect(snap.chargebacks.filter((c) => c.dueWithin48h).length).toBe(7);
    expect(snap.fraudAlerts.length).toBe(12);
    expect(snap.totalTxns).toBe(41_120);
    expect(snap.failedTxns).toBe(1_500);
  });
});
