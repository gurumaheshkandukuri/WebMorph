import { create } from 'zustand';
import { getPlayheadSnapshot, type PlayheadSnapshot } from '../data/mockDataset';
import { WIDGET_REGISTRY } from '../data/widgetRegistry';
import { compilePlan, fnv1aHash, getUrgencyBand, parseIntent } from '../engine/compiler';
import { parseIntentWithCloudLLM } from '../engine/llmIntentParser';
import {
  clampAffinity,
  clearAffinityWeights,
  loadAffinityWeights,
  saveAffinityWeights,
  saveIntentCacheEntry,
} from './learningStorage';
import type {
  ClusterSelection,
  ContextVector,
  ExtractedFilters,
  HypothesisId,
  HypothesisResult,
  InvestigationContext,
  PlanTrace,
  PlayheadId,
  ResolutionDraft,
  UIPlan,
  ViewportClass,
} from '../types/webmorph';

export function evaluateHypothesis(
  snapshot: PlayheadSnapshot,
  cluster: ClusterSelection
): HypothesisResult {
  const paynova = snapshot.gateways.find((g) => g.name === 'PayNova')!;
  const meridian = snapshot.issuers.find((i) => i.name === 'Meridian Bank')!;

  const gwTimeoutShare =
    snapshot.errorBreakdown.find((e) => e.code === 'GW_TIMEOUT')?.sharePct ?? 0;
  const gw5xxShare =
    snapshot.errorBreakdown.find((e) => e.code === 'GW_5XX')?.sharePct ?? 0;
  const paynovaFailureShare =
    cluster.gateway === 'PayNova'
      ? 0.82
      : snapshot.playhead === '12:15'
      ? 0.74
      : snapshot.playhead === '11:50'
      ? 0.73
      : 0.35;

  const riskDeclineShare =
    (snapshot.errorBreakdown.find((e) => e.code === 'RISK_DECLINE')?.sharePct ?? 0) / 100;
  const meridianShare =
    cluster.issuer === 'Meridian Bank'
      ? 0.85
      : (snapshot.errorBreakdown.find((e) => e.code === '91')?.sharePct ?? 0) / 100;

  const hasGatewayAnomaly =
    paynovaFailureShare >= 0.7 &&
    paynova.failRatePct >= 3 * snapshot.baselineFailRatePct &&
    paynova.currentLatencyP95Ms >= 3 * paynova.baselineLatencyMs;

  const hasRecentChangeOnPayNova = snapshot.events.some(
    (e) =>
      e.entity === 'PayNova' &&
      (e.type === 'config_change' || e.type === 'deploy') &&
      !e.isDecoy
  );

  // H2: Change-induced regression
  if (hasGatewayAnomaly && hasRecentChangeOnPayNova) {
    return {
      id: 'H2',
      label: 'H2 — Change-Induced Regression',
      title: 'PayNova connection pool reduction (400 -> 120) saturated worker pool',
      description: `PayNova accounts for ${Math.round(paynovaFailureShare * 100)}% of failures (${gwTimeoutShare}% GW_TIMEOUT, ${gw5xxShare}% GW_5XX) with p95 at ${paynova.currentLatencyP95Ms}ms (${(paynova.currentLatencyP95Ms / paynova.baselineLatencyMs).toFixed(1)}x baseline) starting 5 min after config change PR #4821 at 11:39.`,
      confidence: 0.94,
      evidence: [
        `PayNova failure share: ${Math.round(paynovaFailureShare * 100)}% (>= 70% threshold)`,
        `PayNova p95 latency: ${paynova.currentLatencyP95Ms}ms vs ${paynova.baselineLatencyMs}ms baseline`,
        'Config change at 11:39 (pool 400 -> 120) within 15 min of 11:44 onset',
        'BlueArc has 35% spare headroom for immediate failover',
      ],
      dominant_entity: { type: 'gateway', name: 'PayNova', share: paynovaFailureShare },
      recommended_primary: 'Reroute*',
      recommended_secondary: ['Escalate*', 'Retry batch*'],
      excluded_actions: ['Refund*'],
    };
  }

  // H1: Gateway degradation (no recent change)
  if (hasGatewayAnomaly) {
    return {
      id: 'H1',
      label: 'H1 — Gateway Degradation',
      title: 'PayNova upstream gateway degradation',
      description: `PayNova accounts for ${Math.round(paynovaFailureShare * 100)}% of failures with elevated latency and timeout rates.`,
      confidence: 0.87,
      evidence: [
        `PayNova failure share: ${Math.round(paynovaFailureShare * 100)}%`,
        `Fail rate: ${paynova.failRatePct}% (>= 3x baseline)`,
      ],
      dominant_entity: { type: 'gateway', name: 'PayNova', share: paynovaFailureShare },
      recommended_primary: 'Reroute*',
      recommended_secondary: ['Retry batch*', 'Escalate*'],
      excluded_actions: [],
    };
  }

  // H3: Issuer-side outage
  if (
    meridianShare >= 0.4 &&
    meridian.failRatePct >= 4 * meridian.baselineFailRatePct
  ) {
    return {
      id: 'H3',
      label: 'H3 — Issuer-Side Outage',
      title: 'Meridian Bank scheduled maintenance causing code 91 declines',
      description: `Meridian Bank accounts for ${Math.round(meridianShare * 100)}% of failures (code 91: Issuer Unavailable) at ${meridian.failRatePct}% fail rate (${(meridian.failRatePct / meridian.baselineFailRatePct).toFixed(1)}x baseline) with all gateways healthy.`,
      confidence: 0.91,
      evidence: [
        `Meridian Bank failure share: ${Math.round(meridianShare * 100)}% (>= 40% threshold)`,
        `Meridian fail rate: ${meridian.failRatePct}% (>= 4x baseline ${meridian.baselineFailRatePct}%)`,
        'Provider notice 09:58: Meridian Bank maintenance 10:00–11:30',
        'All 4 gateways within normal p95 latency (< 1.1x baseline)',
      ],
      dominant_entity: { type: 'issuer', name: 'Meridian Bank', share: meridianShare },
      recommended_primary: 'Retry batch*',
      recommended_secondary: ['Notify merchant*'],
      excluded_actions: ['Reroute*'],
    };
  }

  // H4: Risk-rule over-blocking
  if (riskDeclineShare >= 0.4) {
    return {
      id: 'H4',
      label: 'H4 — Risk-Rule Over-Blocking',
      title: 'RISK_DECLINE threshold spiking false positives',
      description: `RISK_DECLINE represents ${Math.round(riskDeclineShare * 100)}% of failures.`,
      confidence: 0.84,
      evidence: [`RISK_DECLINE share >= 40%`],
      dominant_entity: { type: 'error_code', name: 'RISK_DECLINE', share: riskDeclineShare },
      recommended_primary: 'Escalate*',
      recommended_secondary: ['Review in W12'],
      excluded_actions: ['Retry batch*'],
    };
  }

  // H5: Merchant integration error fallback
  return {
    id: 'H5',
    label: 'H5 — Merchant Integration Error',
    title: 'Single-merchant CONFIG_AUTH_ERR spike',
    description: 'Isolated merchant credential/auth misconfiguration.',
    confidence: 0.78,
    evidence: ['Merchant config/auth error concentration >= 80%'],
    dominant_entity: { type: 'merchant', name: cluster.merchant ?? 'ZestBite Food Delivery', share: 0.82 },
    recommended_primary: 'Notify merchant*',
    recommended_secondary: ['Retry batch*'],
    excluded_actions: ['Escalate*'],
  };
}

export function deriveResolutionDraft(
  hypothesis: HypothesisResult,
  cluster: ClusterSelection,
  step2Skipped: boolean,
  diagnosisConfirmed: boolean,
  hasStaleUpstream: boolean
): ResolutionDraft {
  const blockedReason = hasStaleUpstream
    ? 'Upstream context key is stale — re-verify diagnosis or reset stale keys before executing.'
    : step2Skipped && !diagnosisConfirmed
    ? 'Step 2 was skipped ("Unconfirmed auto"). Click "Confirm diagnosis" to unlock mutating actions.'
    : undefined;

  const isH2OrH1 = hypothesis.id === 'H2' || hypothesis.id === 'H1';
  const isH3 = hypothesis.id === 'H3';

  const statusNoteTemplate = isH2OrH1
    ? `[INC-2041] Investigating elevated GW_TIMEOUT on PayNova (${cluster.failure_count} failed txns). Mitigation: shifting eligible traffic to BlueArc (35% spare capacity); ZestBite Food Delivery pinned to PayNova.`
    : isH3
    ? `[Advisory] Meridian Bank undergoing maintenance (10:00–11:30 IST), causing elevated code 91 declines. Eligible retries queued for post-maintenance window.`
    : `[Ops Update] Addressing ${hypothesis.label} for ${cluster.label}.`;

  return {
    primary_action: hypothesis.recommended_primary,
    secondary_actions: hypothesis.recommended_secondary,
    excluded_actions: hypothesis.excluded_actions,
    target_gateway: isH2OrH1 ? 'PayNova' : undefined,
    fallback_gateway: isH2OrH1 ? 'BlueArc' : undefined,
    status_note_template: statusNoteTemplate,
    requires_confirmation: true,
    blocked_reason: blockedReason,
  };
}

function buildInitialInvestigationContext(playhead: PlayheadId): InvestigationContext {
  const snapshot = getPlayheadSnapshot(playhead);
  const defaultCluster: ClusterSelection = {
    id: playhead === '10:30' ? 'CLU-MERIDIAN-91' : 'CLU-PAYNOVA-TIMEOUT',
    label:
      playhead === '10:30'
        ? 'All failures (Meridian code 91 dominant)'
        : 'All failures (PayNova GW_TIMEOUT dominant)',
    refinement_chips: [],
    start_time: playhead === '10:30' ? '10:00' : '11:39',
    end_time: playhead,
    failure_count: snapshot.failedTxns,
    failed_value_inr: snapshot.failedValueInr,
  };
  const hyp = evaluateHypothesis(snapshot, defaultCluster);
  const res = deriveResolutionDraft(hyp, defaultCluster, false, false, false);
  const base = {
    version: 1,
    time_window: {
      value: { label: `Today 00:00 to ${playhead}`, start: '00:00', end: playhead },
      provenance: 'default' as const,
      stale: false,
      updated_at_version: 1,
    },
    cluster: {
      value: defaultCluster,
      provenance: 'default' as const,
      stale: false,
      updated_at_version: 1,
    },
    hypothesis: {
      value: hyp,
      provenance: 'auto' as const,
      stale: false,
      updated_at_version: 1,
    },
    focus_event: {
      value: null,
      provenance: 'default' as const,
      stale: false,
      updated_at_version: 1,
    },
    resolution_draft: {
      value: res,
      provenance: 'auto' as const,
      stale: false,
      updated_at_version: 1,
    },
    step2_skipped: false,
    diagnosis_confirmed: false,
    propagation_rules_fired: ['P2', 'P3', 'P4', 'P5', 'P6'],
  };
  return {
    ...base,
    hash: fnv1aHash(JSON.stringify(base)),
  };
}

function applyExtractedFiltersToContext(
  prevCtx: InvestigationContext,
  playhead: PlayheadId,
  extracted?: ExtractedFilters
): InvestigationContext {
  const hasEntities = Boolean(
    extracted &&
      (extracted.gateways.length > 0 ||
        extracted.issuers.length > 0 ||
        extracted.error_codes.length > 0 ||
        extracted.merchants.length > 0 ||
        extracted.payment_rails.length > 0 ||
        (extracted.excluded_gateways?.length ?? 0) > 0 ||
        (extracted.excluded_issuers?.length ?? 0) > 0 ||
        (extracted.excluded_error_codes?.length ?? 0) > 0 ||
        extracted.min_amount_inr !== undefined ||
        extracted.min_latency_ms !== undefined)
  );

  if (!hasEntities && !extracted?.time_hint) {
    return prevCtx.cluster.provenance === 'auto' || prevCtx.cluster.value.id === 'CLU-NLP-AUTO'
      ? buildInitialInvestigationContext(playhead)
      : prevCtx;
  }

  const snapshot = getPlayheadSnapshot(playhead);
  const nextVersion = prevCtx.version + 1;
  const gateway = extracted?.gateways[0];
  const issuer = extracted?.issuers[0];
  const error_code = extracted?.error_codes[0];
  const merchant = extracted?.merchants[0];
  const chips = Array.from(
    new Set([
      ...(extracted?.gateways ?? []),
      ...(extracted?.issuers ?? []),
      ...(extracted?.error_codes ?? []),
      ...(extracted?.merchants ?? []),
      ...(extracted?.payment_rails ?? []),
      ...(extracted?.excluded_gateways ?? []).map((g) => `Not ${g}`),
      ...(extracted?.excluded_issuers ?? []).map((i) => `Not ${i}`),
      ...(extracted?.excluded_error_codes ?? []).map((c) => `Not ${c}`),
      ...(extracted?.min_amount_inr !== undefined ? [`Amount > ₹${extracted.min_amount_inr}`] : []),
      ...(extracted?.min_latency_ms !== undefined ? [`Latency > ${extracted.min_latency_ms}ms`] : []),
    ])
  );

  const matchingTxns = snapshot.transactions.filter((t) => {
    if ((extracted?.gateways.length ?? 0) > 0 && !extracted!.gateways.includes(t.gateway)) return false;
    if ((extracted?.issuers.length ?? 0) > 0 && !extracted!.issuers.includes(t.issuer)) return false;
    if ((extracted?.error_codes.length ?? 0) > 0 && !extracted!.error_codes.includes(t.errorCode)) return false;
    if ((extracted?.merchants.length ?? 0) > 0 && !extracted!.merchants.includes(t.merchantName)) return false;
    if (extracted?.excluded_gateways?.includes(t.gateway)) return false;
    if (extracted?.excluded_issuers?.includes(t.issuer)) return false;
    if (extracted?.excluded_error_codes?.includes(t.errorCode)) return false;
    if (extracted?.min_amount_inr !== undefined && t.amountInr < extracted.min_amount_inr) return false;
    if (extracted?.min_latency_ms !== undefined && t.latencyMs < extracted.min_latency_ms) return false;
    return true;
  });

  const nextCluster: ClusterSelection = {
    ...prevCtx.cluster.value,
    id: hasEntities ? 'CLU-NLP-AUTO' : prevCtx.cluster.value.id,
    label: hasEntities ? chips.join(' · ') : prevCtx.cluster.value.label,
    gateway,
    issuer,
    error_code,
    merchant,
    gateways: extracted?.gateways,
    issuers: extracted?.issuers,
    error_codes: extracted?.error_codes,
    merchants: extracted?.merchants,
    excluded_gateways: extracted?.excluded_gateways,
    excluded_issuers: extracted?.excluded_issuers,
    excluded_error_codes: extracted?.excluded_error_codes,
    min_amount_inr: extracted?.min_amount_inr,
    min_latency_ms: extracted?.min_latency_ms,
    refinement_chips: chips,
    failure_count: hasEntities ? matchingTxns.length : prevCtx.cluster.value.failure_count,
    failed_value_inr: hasEntities
      ? matchingTxns.reduce((acc, t) => acc + t.amountInr, 0)
      : prevCtx.cluster.value.failed_value_inr,
  };

  const nextHyp = hasEntities ? evaluateHypothesis(snapshot, nextCluster) : prevCtx.hypothesis.value;
  const nextRes = hasEntities
    ? deriveResolutionDraft(nextHyp, nextCluster, prevCtx.step2_skipped, prevCtx.diagnosis_confirmed, false)
    : prevCtx.resolution_draft.value;

  const nextBase = {
    ...prevCtx,
    version: nextVersion,
    cluster: hasEntities
      ? {
          value: nextCluster,
          provenance: 'user' as const,
          stale: false,
          updated_at_version: nextVersion,
        }
      : prevCtx.cluster,
    time_window: extracted?.time_hint
      ? {
          value: {
            label: `${extracted.time_hint} (to ${playhead})`,
            start: prevCtx.time_window.value.start,
            end: playhead,
          },
          provenance: 'auto' as const,
          stale: false,
          updated_at_version: nextVersion,
        }
      : prevCtx.time_window,
    hypothesis: hasEntities
      ? {
          value: nextHyp,
          provenance: 'auto' as const,
          stale: false,
          updated_at_version: nextVersion,
        }
      : prevCtx.hypothesis,
    resolution_draft: hasEntities
      ? {
          value: nextRes,
          provenance: 'auto' as const,
          stale: false,
          updated_at_version: nextVersion,
        }
      : prevCtx.resolution_draft,
  };

  return {
    ...nextBase,
    hash: fnv1aHash(JSON.stringify(nextBase)),
  };
}

const DEFAULT_CONTEXT_VECTOR: ContextVector = {
  viewport: 'desktop',
  pointer_type: 'mouse',
  reduced_motion: false,
  screen_reader: false,
  large_targets: false,
  high_contrast: false,
  x_intent: 0.15,
  x_data: getPlayheadSnapshot('10:30').x_data,
  x: getPlayheadSnapshot('10:30').x_data,
  urgency_band: 'calm',
  layout_locked: false,
  table_view_w09: false,
  selected_queue_item: false,
  active_step: 0,
  playhead: '10:30',
  low_cognitive_load: false,
  affinity_weights: loadAffinityWeights(),
};

interface WebMorphState {
  intentText: string;
  contextVector: ContextVector;
  investigationContext: InvestigationContext;
  plan: UIPlan;
  trace: PlanTrace;
  undoStack: InvestigationContext[];
  redoStack: InvestigationContext[];
  hoveredWidgetId: string | null;
  selectedTxnId: string | null;
  searchTextFilter: string;
  inspectorOpen: boolean;
  parkedTrayOpen: boolean;
  compareModalOpen: boolean;
  priorSnapshot: { intentText: string; active_step: number } | null;
  lastAutoMorphTs: number;
  actionLog: Array<{ id: string; time: string; action: string; target: string; status: string }>;
  determinismResult: { runs: number; allIdentical: boolean; hash: string } | null;

  // Actions
  setIntent: (text: string, trigger?: string) => void;
  setPlayhead: (playhead: PlayheadId) => void;
  setViewport: (viewport: ViewportClass) => void;
  toggleAccessibility: (
    key: 'reduced_motion' | 'screen_reader' | 'large_targets' | 'high_contrast' | 'low_cognitive_load'
  ) => void;
  setActiveStep: (step: number, skippedFromStep2?: boolean) => void;
  setTableViewW09: (enabled: boolean) => void;
  setLayoutLocked: (locked: boolean) => void;
  selectTransaction: (txnId: string | null) => void;
  selectCluster: (cluster: Partial<ClusterSelection>, provenance?: 'user' | 'auto') => void;
  addRefinementChip: (chip: string, gateway?: string, issuer?: string, errorCode?: string) => void;
  clearClusterFilters: () => void;
  setSearchTextFilter: (q: string) => void;
  pinHypothesis: (hypId: HypothesisId) => void;
  confirmDiagnosis: () => void;
  selectFocusEvent: (event: { id: string; time: string; title: string } | null) => void;
  executeMutatingAction: (action: string, target: string) => void;
  recordWidgetFeedback: (widgetId: string, feedback: 0 | 1) => void;
  resetLearnedWeights: () => void;
  undo: () => void;
  redo: () => void;
  resetDashboard: () => void;
  setHoveredWidgetId: (id: string | null) => void;
  setInspectorOpen: (open: boolean) => void;
  setParkedTrayOpen: (open: boolean) => void;
  setCompareModalOpen: (open: boolean) => void;
  exitWorkflow: () => void;
  replayCompile: () => void;
  runDeterminismSelfTest: () => void;
  applyWhatIf: (patch: Partial<Pick<ContextVector, 'x_data' | 'viewport' | 'large_targets' | 'screen_reader'>>) => void;
  applyAutoUrgency: (xData: number) => boolean;
}

const initialInvCtx = buildInitialInvestigationContext('10:30');
const initialCompile = compilePlan('', DEFAULT_CONTEXT_VECTOR, WIDGET_REGISTRY, {
  investigationContext: initialInvCtx,
  trigger: 'initial_boot',
});

export const useWebMorphStore = create<WebMorphState>((set, get) => {
  const recompile = (
    nextIntent: string,
    nextVec: ContextVector,
    nextInv: InvestigationContext,
    trigger: string,
    pushUndo = false
  ) => {
    const prevPlan = get().plan;
    const prevInv = get().investigationContext;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const { plan, trace } = compilePlan(nextIntent, nextVec, WIDGET_REGISTRY, {
      previousPlan: prevPlan,
      investigationContext: nextInv,
      trigger,
    });
    if (typeof performance !== 'undefined') {
      trace.header.compile_time_ms = Number(Math.max(0.1, performance.now() - t0).toFixed(2));
    }
    const undoStack = pushUndo
      ? [...get().undoStack.slice(-19), prevInv]
      : get().undoStack;
    const redoStack = pushUndo ? [] : get().redoStack;

    plan.navigation.can_undo = undoStack.length > 0;
    plan.navigation.can_redo = redoStack.length > 0;

    set({
      intentText: nextIntent,
      contextVector: nextVec,
      investigationContext: nextInv,
      plan,
      trace,
      undoStack,
      redoStack,
    });
  };

  return {
    intentText: '',
    contextVector: DEFAULT_CONTEXT_VECTOR,
    investigationContext: initialInvCtx,
    plan: initialCompile.plan,
    trace: initialCompile.trace,
    undoStack: [],
    redoStack: [],
    hoveredWidgetId: null,
    selectedTxnId: null,
    searchTextFilter: '',
    inspectorOpen: false,
    parkedTrayOpen: false,
    compareModalOpen: false,
    priorSnapshot: null,
    lastAutoMorphTs: 0,
    actionLog: [],
    determinismResult: null,

    setIntent: (text, trigger = 'intent_submit') => {
      const parsed = parseIntent(text);
      const currPlan = get().plan;
      if (
        (parsed.playbook_id === 'A' || parsed.playbook_id === 'B') &&
        currPlan.playbook_id !== parsed.playbook_id
      ) {
        set({
          priorSnapshot: {
            intentText: get().intentText,
            active_step: get().contextVector.active_step,
          },
        });
      }
      const x_intent =
        parsed.urgency_level === 'critical'
          ? 0.9
          : parsed.urgency_level === 'high'
          ? 0.72
          : parsed.urgency_level === 'elevated'
          ? 0.4
          : 0.15;
      const nextVec: ContextVector = {
        ...get().contextVector,
        x_intent,
        x: Math.max(x_intent, get().contextVector.x_data),
        urgency_band: getUrgencyBand(Math.max(x_intent, get().contextVector.x_data)),
        active_step: parsed.playbook_id === 'A' ? 0 : get().contextVector.active_step,
      };
      const nextInvCtx = applyExtractedFiltersToContext(
        get().investigationContext,
        nextVec.playhead,
        parsed.extracted_filters
      );
      const txnMatch = text.match(/\b(txn-[a-z0-9-]*)\b/i);
      set({ searchTextFilter: txnMatch ? txnMatch[1] : '' });
      recompile(text, nextVec, nextInvCtx, trigger);

      if (parsed.playbook_id !== 'AMBIGUOUS' && parsed.confidence >= 0.6) {
        saveIntentCacheEntry({
          normalized_intent: parsed.normalized_text,
          playbook_id: parsed.playbook_id,
          confidence: parsed.confidence,
          cached_at: new Date().toISOString(),
        });
      } else if (text.trim().length > 0) {
        // Tier 2 Cloud LLM fallback when Tier 1 local NLP returns AMBIGUOUS or confidence < 0.60
        void parseIntentWithCloudLLM(text, parsed.extracted_filters).then((res) => {
          if (!res.intent || get().intentText !== text) return;
          const llmIntent = res.intent;
          const llmXIntent =
            llmIntent.urgency_level === 'critical'
              ? 0.9
              : llmIntent.urgency_level === 'high'
              ? 0.72
              : llmIntent.urgency_level === 'elevated'
              ? 0.4
              : 0.15;
          const llmVec: ContextVector = {
            ...get().contextVector,
            x_intent: llmXIntent,
            x: Math.max(llmXIntent, get().contextVector.x_data),
            urgency_band: getUrgencyBand(Math.max(llmXIntent, get().contextVector.x_data)),
            active_step: llmIntent.playbook_id === 'A' ? 0 : get().contextVector.active_step,
          };
          const prevPlan = get().plan;
          const { plan, trace } = compilePlan(text, llmVec, WIDGET_REGISTRY, {
            previousPlan: prevPlan,
            investigationContext: get().investigationContext,
            trigger: `cloud_llm_${res.provider}`,
            overrideIntent: llmIntent,
            parseTier: 'TIER 2: CLOUD LLM ENUM PARSE (ZOD VERIFIED)',
          });
          if (llmIntent.playbook_id !== 'AMBIGUOUS') {
            saveIntentCacheEntry({
              normalized_intent: llmIntent.normalized_text,
              playbook_id: llmIntent.playbook_id,
              confidence: llmIntent.confidence,
              cached_at: new Date().toISOString(),
            });
          }
          set({ contextVector: llmVec, plan, trace });
        });
      }
    },

    setPlayhead: (playhead) => {
      const snapshot = getPlayheadSnapshot(playhead);
      const nextVec: ContextVector = {
        ...get().contextVector,
        playhead,
        x_data: snapshot.x_data,
        x: Math.max(get().contextVector.x_intent, snapshot.x_data),
        urgency_band: getUrgencyBand(Math.max(get().contextVector.x_intent, snapshot.x_data)),
      };
      const nextInv = buildInitialInvestigationContext(playhead);
      recompile(get().intentText, nextVec, nextInv, `playhead_${playhead}`, true);
    },

    setViewport: (viewport) => {
      const nextVec: ContextVector = {
        ...get().contextVector,
        viewport,
        pointer_type: viewport === 'mobile' ? 'touch' : 'mouse',
      };
      recompile(get().intentText, nextVec, get().investigationContext, `viewport_${viewport}`);
    },

    toggleAccessibility: (key) => {
      const curr = get().contextVector;
      const nextVec: ContextVector = {
        ...curr,
        [key]: !curr[key],
      };
      recompile(get().intentText, nextVec, get().investigationContext, `a11y_${key}`);
    },

    setActiveStep: (step, skippedFromStep2 = false) => {
      const currInv = get().investigationContext;
      const nextStep = Math.max(0, Math.min(3, step));
      let nextInv = currInv;

      if (skippedFromStep2 && currInv.hypothesis.provenance === 'auto') {
        const nextVersion = currInv.version + 1;
        const res = deriveResolutionDraft(
          currInv.hypothesis.value,
          currInv.cluster.value,
          true,
          false,
          currInv.cluster.stale || currInv.time_window.stale
        );
        const updated = {
          ...currInv,
          version: nextVersion,
          step2_skipped: true,
          diagnosis_confirmed: false,
          resolution_draft: {
            value: res,
            provenance: 'auto' as const,
            stale: false,
            updated_at_version: nextVersion,
          },
          propagation_rules_fired: ['K1', 'P5'],
        };
        nextInv = { ...updated, hash: fnv1aHash(JSON.stringify(updated)) };
      }

      const nextVec: ContextVector = {
        ...get().contextVector,
        active_step: nextStep,
      };
      recompile(get().intentText, nextVec, nextInv, `stepper_step_${nextStep}`, skippedFromStep2);
    },

    setTableViewW09: (enabled) => {
      const nextVec: ContextVector = {
        ...get().contextVector,
        table_view_w09: enabled,
      };
      recompile(get().intentText, nextVec, get().investigationContext, 'w09_table_view');
    },

    setLayoutLocked: (locked) => {
      const nextVec: ContextVector = {
        ...get().contextVector,
        layout_locked: locked,
      };
      recompile(get().intentText, nextVec, get().investigationContext, 'layout_lock');
    },

    selectTransaction: (txnId) => {
      const nextVec: ContextVector = {
        ...get().contextVector,
        selected_queue_item: txnId !== null,
      };
      set({ selectedTxnId: txnId });
      recompile(get().intentText, nextVec, get().investigationContext, 'queue_item_select');
    },

    selectCluster: (patch, provenance = 'user') => {
      // E8: Block and revert empty cluster
      if (patch.failure_count === 0 || (patch.member_ids && patch.member_ids.length === 0)) {
        return;
      }
      const currInv = get().investigationContext;
      const snapshot = getPlayheadSnapshot(get().contextVector.playhead);
      const matchingIds = snapshot.transactions
        .filter(
          (t) =>
            (!patch.gateway || t.gateway === patch.gateway) &&
            (!patch.issuer || t.issuer === patch.issuer) &&
            (!patch.error_code || t.errorCode === patch.error_code)
        )
        .map((t) => t.id);

      const nextCluster: ClusterSelection = {
        ...currInv.cluster.value,
        ...patch,
        member_ids: patch.member_ids ?? matchingIds,
      };
      const nextVersion = currInv.version + 1;
      const autoHyp = evaluateHypothesis(snapshot, nextCluster);

      // E3: Drop focus_event if outside new cluster window
      const currFocus = currInv.focus_event.value;
      const focusOutOfWindow =
        currFocus !== null &&
        (currFocus.time < nextCluster.start_time || currFocus.time > nextCluster.end_time);
      const nextFocus = focusOutOfWindow
        ? { value: null, provenance: 'auto' as const, stale: false, updated_at_version: nextVersion }
        : currInv.focus_event;

      // E2: If hypothesis was pinned by user and contradicts new auto hypothesis, mark stale
      const hypContradicted =
        currInv.hypothesis.provenance === 'user' &&
        currInv.hypothesis.value.id !== autoHyp.id;

      const nextHyp =
        currInv.hypothesis.provenance === 'user'
          ? { ...currInv.hypothesis, stale: hypContradicted }
          : {
              value: autoHyp,
              provenance: 'auto' as const,
              stale: false,
              updated_at_version: nextVersion,
            };

      const res = deriveResolutionDraft(
        nextHyp.value,
        nextCluster,
        currInv.step2_skipped,
        currInv.diagnosis_confirmed,
        nextHyp.stale
      );

      const updated = {
        ...currInv,
        version: nextVersion,
        cluster: {
          value: nextCluster,
          provenance,
          stale: false,
          updated_at_version: nextVersion,
        },
        hypothesis: nextHyp,
        focus_event: nextFocus,
        resolution_draft: {
          value: res,
          provenance: 'auto' as const,
          stale: false,
          updated_at_version: nextVersion,
        },
        propagation_rules_fired: [
          'E1',
          'P1',
          'P2',
          'P3',
          'P4',
          'P5',
          'P6',
          ...(hypContradicted ? ['E2'] : []),
          ...(focusOutOfWindow ? ['E3'] : []),
        ],
      };
      const nextInv = { ...updated, hash: fnv1aHash(JSON.stringify(updated)) };
      recompile(get().intentText, get().contextVector, nextInv, 'cluster_update', true);
    },

    addRefinementChip: (chip, gateway, issuer, errorCode) => {
      const curr = get().investigationContext.cluster.value;
      if (curr.refinement_chips.includes(chip)) return;
      get().selectCluster(
        {
          gateway: gateway ?? curr.gateway,
          issuer: issuer ?? curr.issuer,
          error_code: errorCode ?? curr.error_code,
          refinement_chips: [...curr.refinement_chips, chip],
          label: `${curr.label} + ${chip}`,
        },
        'user'
      );
    },

    clearClusterFilters: () => {
      const resetCtx = buildInitialInvestigationContext(get().contextVector.playhead);
      set({ investigationContext: resetCtx, selectedTxnId: null, searchTextFilter: '' });
      recompile(get().intentText, get().contextVector, resetCtx, 'clear_cluster_filters');
    },

    setSearchTextFilter: (q) => set({ searchTextFilter: q }),

    pinHypothesis: (hypId) => {
      const currInv = get().investigationContext;
      const snapshot = getPlayheadSnapshot(get().contextVector.playhead);
      const nextVersion = currInv.version + 1;
      const baseHyp = evaluateHypothesis(snapshot, currInv.cluster.value);
      const pinnedHyp: HypothesisResult =
        baseHyp.id === hypId
          ? baseHyp
          : {
              ...baseHyp,
              id: hypId,
              label: `${hypId} — User Pinned Hypothesis`,
              title: `User-selected ${hypId} attribution`,
            };

      const res = deriveResolutionDraft(
        pinnedHyp,
        currInv.cluster.value,
        false,
        true,
        false
      );

      const updated = {
        ...currInv,
        version: nextVersion,
        step2_skipped: false,
        diagnosis_confirmed: true,
        hypothesis: {
          value: pinnedHyp,
          provenance: 'user' as const,
          stale: false,
          updated_at_version: nextVersion,
        },
        resolution_draft: {
          value: res,
          provenance: 'auto' as const,
          stale: false,
          updated_at_version: nextVersion,
        },
        propagation_rules_fired: ['E1', 'P2', 'P5', 'P6'],
      };
      const nextInv = { ...updated, hash: fnv1aHash(JSON.stringify(updated)) };
      recompile(get().intentText, get().contextVector, nextInv, 'pin_hypothesis', true);
    },

    confirmDiagnosis: () => {
      const currInv = get().investigationContext;
      const nextVersion = currInv.version + 1;
      const res = deriveResolutionDraft(
        currInv.hypothesis.value,
        currInv.cluster.value,
        currInv.step2_skipped,
        true,
        false
      );
      const updated = {
        ...currInv,
        version: nextVersion,
        diagnosis_confirmed: true,
        hypothesis: { ...currInv.hypothesis, stale: false },
        resolution_draft: {
          value: res,
          provenance: 'auto' as const,
          stale: false,
          updated_at_version: nextVersion,
        },
        propagation_rules_fired: ['K2', 'P5'],
      };
      const nextInv = { ...updated, hash: fnv1aHash(JSON.stringify(updated)) };
      recompile(get().intentText, get().contextVector, nextInv, 'confirm_diagnosis', true);
    },

    selectFocusEvent: (event) => {
      const currInv = get().investigationContext;
      const nextVersion = currInv.version + 1;
      const updated = {
        ...currInv,
        version: nextVersion,
        focus_event: {
          value: event,
          provenance: 'user' as const,
          stale: false,
          updated_at_version: nextVersion,
        },
        propagation_rules_fired: ['P3'],
      };
      const nextInv = { ...updated, hash: fnv1aHash(JSON.stringify(updated)) };
      recompile(get().intentText, get().contextVector, nextInv, 'focus_event', true);
    },

    executeMutatingAction: (action, target) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      set({
        actionLog: [
          {
            id: `ACT-${Date.now()}`,
            time: timeStr,
            action,
            target,
            status: 'Executed (Confirmed)',
          },
          ...get().actionLog,
        ],
      });
    },

    recordWidgetFeedback: (widgetId, feedback) => {
      const currWeights = { ...get().contextVector.affinity_weights };
      const prevA = currWeights[widgetId] ?? 0.5;
      const nextA = clampAffinity(prevA + 0.2 * (feedback - prevA));
      currWeights[widgetId] = nextA;
      saveAffinityWeights(currWeights);
      const nextVec: ContextVector = {
        ...get().contextVector,
        affinity_weights: currWeights,
      };
      recompile(get().intentText, nextVec, get().investigationContext, `affinity_${widgetId}`);
    },

    resetLearnedWeights: () => {
      clearAffinityWeights();
      const nextVec: ContextVector = {
        ...get().contextVector,
        affinity_weights: {},
      };
      recompile(get().intentText, nextVec, get().investigationContext, 'reset_learned_weights');
    },

    undo: () => {
      const stack = get().undoStack;
      if (stack.length === 0) return;
      const prevInv = stack[stack.length - 1];
      const nextUndo = stack.slice(0, -1);
      const nextRedo = [...get().redoStack.slice(-19), get().investigationContext];

      const { plan, trace } = compilePlan(
        get().intentText,
        get().contextVector,
        WIDGET_REGISTRY,
        {
          previousPlan: get().plan,
          investigationContext: prevInv,
          trigger: 'undo_E7',
        }
      );
      plan.navigation.can_undo = nextUndo.length > 0;
      plan.navigation.can_redo = nextRedo.length > 0;

      set({
        investigationContext: prevInv,
        undoStack: nextUndo,
        redoStack: nextRedo,
        plan,
        trace,
      });
    },

    redo: () => {
      const stack = get().redoStack;
      if (stack.length === 0) return;
      const nextInv = stack[stack.length - 1];
      const nextRedo = stack.slice(0, -1);
      const nextUndo = [...get().undoStack.slice(-19), get().investigationContext];

      const { plan, trace } = compilePlan(
        get().intentText,
        get().contextVector,
        WIDGET_REGISTRY,
        {
          previousPlan: get().plan,
          investigationContext: nextInv,
          trigger: 'redo_E7',
        }
      );
      plan.navigation.can_undo = nextUndo.length > 0;
      plan.navigation.can_redo = nextRedo.length > 0;

      set({
        investigationContext: nextInv,
        undoStack: nextUndo,
        redoStack: nextRedo,
        plan,
        trace,
      });
    },

    resetDashboard: () => {
      const nextVec: ContextVector = {
        ...get().contextVector,
        x_intent: 0.15,
        x: get().contextVector.x_data,
        urgency_band: getUrgencyBand(get().contextVector.x_data),
        active_step: 0,
        selected_queue_item: false,
      };
      set({ selectedTxnId: null });
      recompile('', nextVec, get().investigationContext, 'reset_default_20');
    },

    setHoveredWidgetId: (id) => set({ hoveredWidgetId: id }),
    setInspectorOpen: (open) => set({ inspectorOpen: open }),
    setParkedTrayOpen: (open) => set({ parkedTrayOpen: open }),
    setCompareModalOpen: (open) => set({ compareModalOpen: open }),
    exitWorkflow: () => {
      const prior = get().priorSnapshot;
      set({ priorSnapshot: null });
      if (prior && prior.intentText) {
        get().setIntent(prior.intentText, 'exit_restore_snapshot');
      } else {
        get().resetDashboard();
      }
    },

    replayCompile: () => {
      const { intentText, contextVector, investigationContext, trace: prevTrace } = get();
      const { plan, trace } = compilePlan(intentText, contextVector, WIDGET_REGISTRY, {
        previousPlan: get().plan,
        investigationContext,
        trigger: 'inspector_replay',
      });
      trace.header.replay_verdict =
        trace.header.output_hash === prevTrace.header.output_hash ? 'MATCH' : 'DRIFT';
      set({ plan, trace });
    },

    runDeterminismSelfTest: () => {
      const { intentText, contextVector, investigationContext, plan: prevPlan } = get();
      const hashes = new Set<string>();
      for (let i = 0; i < 100; i++) {
        const { trace } = compilePlan(intentText, contextVector, WIDGET_REGISTRY, {
          previousPlan: prevPlan,
          investigationContext,
          trigger: 'determinism_100x',
        });
        hashes.add(trace.header.output_hash);
      }
      const firstHash = Array.from(hashes)[0];
      set({
        determinismResult: {
          runs: 100,
          allIdentical: hashes.size === 1,
          hash: firstHash,
        },
      });
    },

    applyWhatIf: (patch) => {
      const curr = get().contextVector;
      const nextXData = patch.x_data !== undefined ? patch.x_data : curr.x_data;
      const nextX = Math.max(curr.x_intent, nextXData);
      const nextVec: ContextVector = {
        ...curr,
        ...patch,
        x_data: nextXData,
        x: nextX,
        urgency_band: getUrgencyBand(nextX, curr.urgency_band),
      };
      recompile(get().intentText, nextVec, get().investigationContext, 'what_if_slider');
    },

    applyAutoUrgency: (xData) => {
      const now = Date.now();
      const prevTs = get().lastAutoMorphTs;
      if (prevTs > 0 && now - prevTs < 20_000) {
        return false; // 20s automatic urgency morph dwell cooldown
      }
      const curr = get().contextVector;
      const nextX = Math.max(curr.x_intent, xData);
      const nextVec: ContextVector = {
        ...curr,
        x_data: xData,
        x: nextX,
        urgency_band: getUrgencyBand(nextX, curr.urgency_band),
      };
      set({ lastAutoMorphTs: now });
      recompile(get().intentText, nextVec, get().investigationContext, 'auto_urgency_dwell');
      return true;
    },
  };
});
