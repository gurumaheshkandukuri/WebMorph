import { beforeEach, describe, expect, it } from 'vitest';
import { getPlayheadSnapshot } from '../../data/mockDataset';
import { WIDGET_REGISTRY } from '../../data/widgetRegistry';
import { useWebMorphStore } from '../../store/useWebMorphStore';
import { compilePlan } from '../compiler';

describe('WebMorph Milestone 1 Acceptance Tests', () => {
  beforeEach(() => {
    useWebMorphStore.getState().resetDashboard();
    useWebMorphStore.getState().setPlayhead('10:30');
    useWebMorphStore.getState().setViewport('desktop');
    const cv = useWebMorphStore.getState().contextVector;
    if (cv.screen_reader) useWebMorphStore.getState().toggleAccessibility('screen_reader');
    if (cv.large_targets) useWebMorphStore.getState().toggleAccessibility('large_targets');
    if (cv.high_contrast) useWebMorphStore.getState().toggleAccessibility('high_contrast');
    if (cv.reduced_motion) useWebMorphStore.getState().toggleAccessibility('reduced_motion');
  });

  it('Test 1: Investigate today\'s failed transactions on Desktop at 10:30 Mild (x=0.21) -> Stepper, H3, Retry batch*, parked tray', () => {
    const store = useWebMorphStore.getState();
    store.setPlayhead('10:30');
    store.setViewport('desktop');
    store.setIntent("Investigate today's failed transactions");

    const state = useWebMorphStore.getState();
    expect(state.contextVector.x_data).toBe(0.21);
    expect(state.plan.archetype).toBe('stepper');
    expect(state.plan.navigation.step_order).toEqual(['Detect', 'Diagnose', 'Correlate', 'Resolve']);
    expect(state.investigationContext.hypothesis.value.id).toBe('H3');
    expect(state.investigationContext.resolution_draft.value.primary_action).toBe('Retry batch*');
    expect(state.investigationContext.resolution_draft.value.excluded_actions).toContain('Reroute*');
    expect(state.plan.arrangement.parked.length).toBeGreaterThan(0);
    expect(state.trace.validation.all_passed).toBe(true);

    // Check primaries across all 4 steps: W02, W04, W05, W07
    const primaries: string[] = [];
    for (let s = 0; s < 4; s++) {
      state.setActiveStep(s);
      const p = useWebMorphStore.getState().plan.arrangement.slots.find((sl) => sl.is_primary);
      if (p) primaries.push(p.widget_id);
    }
    expect(primaries).toEqual(['W02', 'W04', 'W05', 'W07']);
  });

  it('Test 2: Same intent on Mobile (4 cols) -> 1 widget per screen, only W02/W05/W07 allowed at L', () => {
    const store = useWebMorphStore.getState();
    store.setPlayhead('10:30');
    store.setViewport('mobile');
    store.setIntent("Investigate today's failed transactions");

    let state = useWebMorphStore.getState();
    expect(state.plan.arrangement.columns).toBe(4);
    expect(state.plan.arrangement.max_visible).toBe(1);
    expect(state.plan.arrangement.slots.length).toBe(1);
    expect(state.plan.arrangement.slots[0].size).toBe('L'); // W02 has mobile_L = true

    // Step 1 (Diagnose): W04 has mobile_L = false, so it must be downgraded to M
    state.setActiveStep(1);
    state = useWebMorphStore.getState();
    expect(state.plan.arrangement.slots[0].widget_id).toBe('W04');
    expect(state.plan.arrangement.slots[0].size).toBe('M');
    expect(state.trace.archetype_slots.size_downgrades.some((d) => d.widget_id === 'W04')).toBe(true);
  });

  it('Test 3: Same intent with Screen Reader mode -> linear stack, polite announcement, G2 gated widgets logged', () => {
    const store = useWebMorphStore.getState();
    store.setPlayhead('10:30');
    store.setIntent("Investigate today's failed transactions");
    store.toggleAccessibility('screen_reader');

    const state = useWebMorphStore.getState();
    expect(state.plan.archetype).toBe('linear_a11y');
    expect(state.plan.aria_announcement).toContain('Linear Accessibility Stack');
    expect(state.trace.constraints.gate_results['W08'].passed).toBe(false);
    expect(state.trace.constraints.gate_results['W08'].codes).toContain('G2');
    expect(state.trace.constraints.gate_results['W09'].passed).toBe(false);
    expect(state.trace.constraints.gate_results['W09'].codes).toContain('G2');
    expect(state.trace.validation.all_passed).toBe(true);
  });

  it('Test 4: Incident intent at 12:15 Critical (x=1.0) + Large Targets -> Triage Board, H2, Reroute to BlueArc, A3 > U3', () => {
    const store = useWebMorphStore.getState();
    store.setPlayhead('12:15');
    store.toggleAccessibility('large_targets');
    store.setIntent('Monitor during the incident');

    const state = useWebMorphStore.getState();
    expect(state.contextVector.x).toBe(1.0);
    expect(state.plan.archetype).toBe('triage_board');
    expect(state.investigationContext.hypothesis.value.id).toBe('H2');
    expect(state.investigationContext.resolution_draft.value.primary_action).toBe('Reroute*');
    expect(state.investigationContext.resolution_draft.value.fallback_gateway).toBe('BlueArc');

    // A3 > U3: comfortable density floor (no compact) and max_visible reduced from 7 to 6
    expect(state.plan.arrangement.max_visible).toBe(6);
    expect(state.plan.density_controls.min_target_px).toBe(48);
    expect(state.plan.arrangement.slots.every((s) => s.density !== 'compact')).toBe(true);
    expect(state.plan.arrangement.slots.some((s) => s.widget_id === 'W07' && s.zone === 'Z4')).toBe(true);
    expect(state.trace.validation.all_passed).toBe(true);
  });

  it('Test 5: Weekly summary for the board at 12:15 Critical -> Read-only Executive Report with urgency banner only', () => {
    const store = useWebMorphStore.getState();
    store.setPlayhead('12:15');
    store.setIntent('Weekly summary for the board');

    const state = useWebMorphStore.getState();
    expect(state.plan.archetype).toBe('executive_report');
    expect(state.plan.navigation.read_only).toBe(true);
    expect(state.plan.navigation.urgency_banner).not.toBeNull();
    // All mutating (*) controls stripped
    const allEligible = Object.values(state.plan.density_controls.eligible_controls).flat();
    expect(allEligible.some((c) => c.mutating)).toBe(false);
    expect(state.trace.validation.all_passed).toBe(true);
  });

  it('100x Determinism Self-Test & Dataset Integrity', () => {
    const snap = getPlayheadSnapshot('12:15');
    expect(snap.gateways.length).toBe(4);
    expect(snap.issuers.length).toBe(8);
    expect(snap.events.length).toBe(10);

    const cv = useWebMorphStore.getState().contextVector;
    const hashes = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const { trace } = compilePlan("Investigate today's failed transactions", cv, WIDGET_REGISTRY);
      hashes.add(trace.header.output_hash);
    }
    expect(hashes.size).toBe(1);
  });

  it('Test 6 (Learning Loop): downvoting W01 updates A in [0.2, 0.8] and lowers W01 score', () => {
    const store = useWebMorphStore.getState();
    store.resetLearnedWeights();
    store.setPlayhead('10:30');
    store.setIntent("Investigate today's failed transactions");

    const beforeScore = useWebMorphStore
      .getState()
      .trace.score_table.find((r) => r.widget_id === 'W01')!.score;

    store.recordWidgetFeedback('W01', 0);
    store.setIntent("Investigate today's failed transactions");

    const w01Row = useWebMorphStore
      .getState()
      .trace.score_table.find((r) => r.widget_id === 'W01')!;
    expect(w01Row.A).toBe(0.4);
    expect(w01Row.A).toBeGreaterThanOrEqual(0.2);
    expect(w01Row.A).toBeLessThanOrEqual(0.8);
    expect(w01Row.score).toBeLessThan(beforeScore);

    store.resetLearnedWeights();
  });
});
