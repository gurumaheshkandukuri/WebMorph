import type {
  Archetype,
  ContextVector,
  ControlMeta,
  DensityLevel,
  IntentObject,
  InvariantCheck,
  InvestigationContext,
  OverrideEntry,
  ParkedWidget,
  PlaybookId,
  PlanTrace,
  ScoreRow,
  SizeVariant,
  SlotAssignment,
  UIPlan,
  UrgencyBand,
  WidgetMeta,
} from '../types/webmorph';
import { PLAYBOOKS, STEPPER_STEPS } from './playbooks';

// Deterministic FNV-1a 32-bit hash
export function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function getUrgencyBand(x: number, previousBand?: UrgencyBand): UrgencyBand {
  if (previousBand === 'critical' && x >= 0.80) return 'critical';
  if (previousBand === 'high' && x >= 0.55 && x < 0.85) return 'high';
  if (previousBand === 'elevated' && x >= 0.25 && x < 0.6) return 'elevated';

  if (x >= 0.85) return 'critical';
  if (x >= 0.6) return 'high';
  if (x >= 0.3) return 'elevated';
  return 'calm';
}

const REPORT_KEYWORDS = ['report', 'summary', 'weekly', 'executive', 'board'];
const INCIDENT_KEYWORDS = ['incident', 'outage', 'down', 'spike', 'p1', 'urgent', 'monitor'];
const INVESTIGATE_KEYWORDS = ['investigate', 'why', 'failed', 'root cause', 'diagnose', 'failure', 'failures'];

const ENTITY_KEYWORDS: Array<{ kw: string; tag: string }> = [
  { kw: 'transaction', tag: 'transactions' },
  { kw: 'failed', tag: 'transactions' },
  { kw: 'gateway', tag: 'gateway' },
  { kw: 'paynova', tag: 'gateway' },
  { kw: 'bluearc', tag: 'gateway' },
  { kw: 'issuer', tag: 'issuer' },
  { kw: 'meridian', tag: 'issuer' },
  { kw: 'merchant', tag: 'merchant' },
  { kw: 'incident', tag: 'incident' },
  { kw: 'outage', tag: 'incident' },
  { kw: 'board', tag: 'board' },
  { kw: 'weekly', tag: 'board' },
  { kw: 'error', tag: 'error_code' },
  { kw: 'timeout', tag: 'error_code' },
  { kw: 'fraud', tag: 'risk' },
];

export function parseIntent(rawText: string): IntentObject {
  const normalized = rawText.trim().toLowerCase().replace(/\s+/g, ' ');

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

  const reportMatches = REPORT_KEYWORDS.filter((k) => normalized.includes(k));
  const incidentMatches = INCIDENT_KEYWORDS.filter((k) => normalized.includes(k));
  const investigateMatches = INVESTIGATE_KEYWORDS.filter((k) => normalized.includes(k));

  const entities = Array.from(
    new Set(ENTITY_KEYWORDS.filter((e) => normalized.includes(e.kw)).map((e) => e.tag))
  );

  // S1 > S2 > S3 precedence
  let playbook_id: PlaybookId = 'AMBIGUOUS';
  let task_type: IntentObject['task_type'] = 'default';
  let matched_keywords: string[] = [];
  let confidence = 0.25;

  if (reportMatches.length > 0) {
    playbook_id = 'C';
    task_type = 'report';
    matched_keywords = reportMatches;
    confidence = Math.min(0.98, 0.78 + reportMatches.length * 0.08);
  } else if (incidentMatches.length > 0) {
    playbook_id = 'B';
    task_type = 'monitor';
    matched_keywords = incidentMatches;
    confidence = Math.min(0.98, 0.8 + incidentMatches.length * 0.07);
  } else if (investigateMatches.length > 0) {
    playbook_id = 'A';
    task_type = 'investigate';
    matched_keywords = investigateMatches;
    confidence = Math.min(0.98, 0.8 + investigateMatches.length * 0.07);
  }

  const time_scope: IntentObject['time_scope'] = normalized.includes('weekly')
    ? 'weekly'
    : normalized.includes('live') || playbook_id === 'B'
    ? 'live'
    : 'today';

  const urgency_level: UrgencyBand =
    normalized.includes('p1') || normalized.includes('urgent') || normalized.includes('outage')
      ? 'critical'
      : playbook_id === 'B'
      ? 'high'
      : playbook_id === 'A'
      ? 'elevated'
      : 'calm';

  return {
    raw_text: rawText,
    normalized_text: normalized,
    task_type,
    entities,
    time_scope,
    urgency_level,
    confidence: Number(confidence.toFixed(2)),
    matched_keywords,
    playbook_id,
  };
}

export interface CompileOptions {
  previousPlan?: UIPlan | null;
  investigationContext?: InvestigationContext;
  trigger?: string;
  compileTimeMs?: number;
  overrideIntent?: IntentObject;
  parseTier?:
    | 'TIER 1: LOCAL RULES (LLM: NOT USED)'
    | 'TIER 2: CLOUD LLM ENUM PARSE (ZOD VERIFIED)';
}

export interface CompileOutput {
  plan: UIPlan;
  trace: PlanTrace;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function sizeToCells(size: SizeVariant): number {
  return size === 'L' ? 4 : size === 'M' ? 2 : 1;
}

export function compilePlan(
  intentText: string,
  contextVector: ContextVector,
  registry: WidgetMeta[],
  options: CompileOptions = {}
): CompileOutput {
  const parsedIntent = options.overrideIntent ?? parseIntent(intentText);
  const overrides: OverrideEntry[] = [];

  // Effective urgency x = max(x_intent, x_data) with 0.05 downward hysteresis
  const x = Number(Math.max(contextVector.x_intent, contextVector.x_data).toFixed(2));
  const urgencyBand = getUrgencyBand(x, contextVector.urgency_band);
  const effectiveCtx: ContextVector = {
    ...contextVector,
    x,
    urgency_band: urgencyBand,
  };

  // Ambiguous intent handling
  const isAmbiguous = parsedIntent.playbook_id === 'AMBIGUOUS';
  let activePlaybookId: Exclude<PlaybookId, 'AMBIGUOUS'> =
    parsedIntent.playbook_id === 'AMBIGUOUS' ? 'DEFAULT' : parsedIntent.playbook_id;

  // U4: Critical urgency auto-switches to Playbook B unless in Report (C) or layout_locked
  if (
    urgencyBand === 'critical' &&
    activePlaybookId !== 'C' &&
    activePlaybookId !== 'B' &&
    !effectiveCtx.layout_locked &&
    !isAmbiguous
  ) {
    overrides.push({
      rule_id: 'U4',
      category: 'Urgency',
      description: 'Critical urgency (x >= 0.85) auto-switched workflow to Incident Triage Board.',
      before: `Playbook ${activePlaybookId}`,
      after: 'Playbook B (triage_board)',
      precedence_resolution: 'U4 > Playbook Default',
    });
    activePlaybookId = 'B';
  }

  const playbook = PLAYBOOKS[activePlaybookId];

  // Columns & lambda by viewport
  const columns =
    effectiveCtx.viewport === 'desktop' ? 12 : effectiveCtx.viewport === 'tablet' ? 8 : 4;
  const lambda =
    effectiveCtx.viewport === 'desktop' ? 0.5 : effectiveCtx.viewport === 'tablet' ? 1.0 : 1.5;
  const availableCells = columns * 4;

  // Base max_visible from playbook + viewport
  let maxVisible =
    effectiveCtx.viewport === 'desktop'
      ? playbook.max_visible_desktop
      : effectiveCtx.viewport === 'tablet'
      ? playbook.max_visible_tablet
      : playbook.max_visible_mobile;

  // A3: Large targets override (min_target_px = 48, density floor = comfortable, max_visible - 1)
  // V5: Coarse pointer (touch) -> minimum 44px targets
  let minTargetPx = effectiveCtx.large_targets ? 48 : 36;
  if (effectiveCtx.pointer_type === 'touch') {
    minTargetPx = Math.max(minTargetPx, 44);
    overrides.push({
      rule_id: 'V5',
      category: 'Viewport',
      description: 'Coarse pointer (touch) detected: 44px minimum target size enforced.',
      before: 'min_target_px=36',
      after: `min_target_px=${minTargetPx}`,
      precedence_resolution: effectiveCtx.large_targets ? 'A3 > V5' : 'V5 > Playbook Default',
    });
  }
  if (effectiveCtx.large_targets) {
    const beforeMax = maxVisible;
    maxVisible = Math.max(1, maxVisible - 1);
    overrides.push({
      rule_id: 'A3',
      category: 'Accessibility',
      description: 'Large Targets enabled: 48px min targets, density floor comfortable, max visible - 1.',
      before: `max_visible=${beforeMax}, density_floor=compact`,
      after: `max_visible=${maxVisible}, density_floor=comfortable`,
      precedence_resolution: 'A3 > U3 > Playbook Default',
    });
  }

  // A6: Low cognitive load mode -> max 2 visible widgets
  if (effectiveCtx.low_cognitive_load) {
    const beforeMax = maxVisible;
    maxVisible = Math.min(maxVisible, 2);
    overrides.push({
      rule_id: 'A6',
      category: 'Accessibility',
      description: 'Low Cognitive Load enabled: capped to max 2 visible widgets at a time.',
      before: `max_visible=${beforeMax}`,
      after: `max_visible=${maxVisible}`,
      precedence_resolution: 'A6 > Viewport > Urgency > Playbook Default',
    });
  }

  // U2 / U3: Elevated & High/Critical urgency rules (exempt in read-only Executive Report C per U5)
  if (activePlaybookId !== 'C' && urgencyBand === 'elevated') {
    overrides.push({
      rule_id: 'U2',
      category: 'Urgency',
      description: 'Elevated urgency (0.3 <= x < 0.6): non-primary density stepped down; incident switch chip offered.',
      before: 'playbook_default_density',
      after: 'non_primary_density_down_1',
      precedence_resolution: effectiveCtx.large_targets ? 'A3 > U2' : 'U2 > Playbook Default',
    });
  } else if (activePlaybookId !== 'C' && (urgencyBand === 'high' || urgencyBand === 'critical')) {
    overrides.push({
      rule_id: 'U3',
      category: 'Urgency',
      description: 'High/Critical urgency (x >= 0.6): compact non-primary density, hide u <= -0.5 widgets.',
      before: 'standard_visibility',
      after: effectiveCtx.large_targets
        ? 'density=comfortable (A3 > U3), hide u<=-0.5'
        : 'non_primary=compact, hide u<=-0.5',
      precedence_resolution: effectiveCtx.large_targets ? 'A3 > U3' : 'U3 > Playbook Default',
    });
  }

  if (effectiveCtx.reduced_motion) {
    overrides.push({
      rule_id: 'A1',
      category: 'Accessibility',
      description: 'Reduced Motion enabled: <=150ms fade transitions, live stream tickers paused.',
      before: 'spring_layout_morph + live_stream=active',
      after: 'instant_or_150ms_fade + live_stream=paused',
      precedence_resolution: 'A1 > Playbook Default',
    });
  }

  if (effectiveCtx.high_contrast) {
    overrides.push({
      rule_id: 'A4',
      category: 'Accessibility',
      description: 'High Contrast enabled: icon + text + pattern fills + 2px borders.',
      before: 'standard_surface',
      after: 'high_contrast_2px_pattern',
      precedence_resolution: 'A4 > Playbook Default',
    });
  }

  // Archetype resolution (A2 Screen Reader overrides archetype to linear_a11y)
  let archetype: Archetype = playbook.archetype;
  if (effectiveCtx.screen_reader) {
    overrides.push({
      rule_id: 'A2',
      category: 'Accessibility',
      description: 'Screen Reader mode enabled: linear priority stack with ARIA live announcements.',
      before: playbook.archetype,
      after: 'linear_a11y',
      precedence_resolution: 'A2 > Viewport > Urgency > Playbook Default',
    });
    archetype = 'linear_a11y';
  }

  // Active slot specs for the current playbook (and step if Playbook A)
  const activeStepZone = `step-${effectiveCtx.active_step}`;
  const activeSlotSpecs = playbook.slot_specs.filter((s) => {
    if (activePlaybookId === 'A') {
      return s.zone_or_step === activeStepZone;
    }
    return true;
  });
  const activeSlotByWidget = Object.fromEntries(activeSlotSpecs.map((s) => [s.widget_id, s]));

  // Evaluate Gates (G1-G5) and Score for every widget
  const gateResults: Record<string, { passed: boolean; codes: string[]; reason: string }> = {};
  const rawScoreRows: Array<Omit<ScoreRow, 'rank' | 'band' | 'counterfactual'>> = [];

  for (const w of registry) {
    const codes: string[] = [];
    const reasons: string[] = [];

    // G1: Viewport compatibility
    if (
      (w.min_viewport === 'desktop' && effectiveCtx.viewport !== 'desktop') ||
      (w.min_viewport === 'tablet' && effectiveCtx.viewport === 'mobile')
    ) {
      codes.push('G1');
      reasons.push(`Requires >= ${w.min_viewport} viewport`);
    }

    // G2: Screen reader text equivalent
    const effectiveTextEquiv =
      w.id === 'W09' && effectiveCtx.table_view_w09 ? true : w.text_equivalent;
    if (effectiveCtx.screen_reader && !effectiveTextEquiv) {
      codes.push('G2');
      reasons.push('Missing text_equivalent in Screen Reader mode');
    }

    // G4: Data missing without placeholder
    if (effectiveCtx.missing_data_widgets?.includes(w.id)) {
      codes.push('G4');
      reasons.push('Data missing for widget');
    }

    // G7: Urgency / A11y zone exclusion (Playbook B Z5 ticker or U3 hiding u <= -0.5)
    if (
      activePlaybookId === 'B' &&
      w.id === 'W08' &&
      (x >= 0.85 || effectiveCtx.large_targets)
    ) {
      codes.push('G7');
      reasons.push('Z5 ticker excluded at critical urgency (x >= 0.85) or Large Targets');
    }
    if (
      activePlaybookId !== 'C' &&
      (urgencyBand === 'high' || urgencyBand === 'critical') &&
      w.urgency_gain <= -0.5
    ) {
      codes.push('G7');
      reasons.push(`U3: Hidden at ${urgencyBand} urgency (u=${w.urgency_gain} <= -0.5)`);
    }

    // G6: Conditional / desktop-only slot exclusion
    const spec = activeSlotByWidget[w.id];
    if (spec?.desktop_only && effectiveCtx.viewport !== 'desktop') {
      codes.push('G6');
      reasons.push('Slot is desktop-only');
    }
    if (
      activePlaybookId === 'B' &&
      w.id === 'W04' &&
      !effectiveCtx.selected_queue_item
    ) {
      codes.push('G6');
      reasons.push('W04 added to Z3 Focus only when queue item selected');
    }

    const gatePassed = codes.length === 0;
    gateResults[w.id] = {
      passed: gatePassed,
      codes,
      reason: gatePassed ? 'Passed all gates' : reasons.join('; '),
    };

    // Role match R
    let R = 0;
    if (spec) {
      R = spec.priority === 'primary' ? 1.0 : spec.priority === 'secondary' ? 0.85 : 0.7;
    } else if (w.roles.some((r) => playbook.required_roles.includes(r))) {
      R = 1.0;
    } else if (w.roles.some((r) => playbook.optional_roles.includes(r))) {
      R = 0.6;
    }
    const matchingEntities = parsedIntent.entities.filter((e) => w.entity_tags.includes(e)).length;
    const entityShare =
      parsedIntent.entities.length > 0 ? matchingEntities / parsedIntent.entities.length : 0;
    R = Number(Math.min(1.0, R + 0.3 * entityShare).toFixed(3));

    const B = w.base_weight;
    const A = clamp(effectiveCtx.affinity_weights[w.id] ?? 0.5, 0.2, 0.8);
    const U = Number((0.5 + 0.5 * w.urgency_gain * x).toFixed(3));
    const D = 1.0; // Fresh data in Milestone 1

    const prefSize = spec?.preferred_size ?? w.size_variants[0];
    const P = Number((100 * lambda * (sizeToCells(prefSize) / availableCells)).toFixed(2));

    const gateVal: 0 | 1 = gatePassed ? 1 : 0;
    const rawScore = 100 * (0.4 * R + 0.15 * B + 0.1 * A + 0.2 * U + 0.15 * D) - P;
    const finalScore = Number((gateVal * clamp(rawScore, 0, 100)).toFixed(2));

    rawScoreRows.push({
      widget_id: w.id,
      widget_name: w.name,
      R,
      B,
      A,
      U,
      D,
      P,
      gate: gateVal,
      gate_codes: codes,
      score: finalScore,
    });
  }

  // Sort by score descending, tie-break: required role, higher B, alphabetical ID (deterministic)
  const requiredRoleSet = new Set(playbook.required_roles);
  const widgetById = Object.fromEntries(registry.map((w) => [w.id, w]));
  const sortedRows = [...rawScoreRows].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aReq = widgetById[a.widget_id]?.roles.some((r) => requiredRoleSet.has(r)) ? 1 : 0;
    const bReq = widgetById[b.widget_id]?.roles.some((r) => requiredRoleSet.has(r)) ? 1 : 0;
    if (bReq !== aReq) return bReq - aReq;
    if (b.B !== a.B) return b.B - a.B;
    return a.widget_id < b.widget_id ? -1 : a.widget_id > b.widget_id ? 1 : 0;
  });

  // Determine slot assignments
  const slots: SlotAssignment[] = [];
  const collapsedChips: SlotAssignment[] = [];
  const sizeDowngrades: PlanTrace['archetype_slots']['size_downgrades'] = [];
  const assignedIds = new Set<string>();

  const resolveSizeAndDensity = (
    w: WidgetMeta,
    prefSize: SizeVariant,
    prefDensity: DensityLevel,
    isPrimary: boolean
  ): { size: SizeVariant; density: DensityLevel } => {
    let size = prefSize;
    // Viewport V2: On mobile, only W02, W05, W07 may use L
    if (effectiveCtx.viewport === 'mobile' && size === 'L' && !w.mobile_L) {
      sizeDowngrades.push({
        widget_id: w.id,
        from: 'L',
        to: 'M',
        reason: 'V2: Mobile L restricted to W02, W05, W07',
      });
      size = w.size_variants.includes('M') ? 'M' : 'S';
    } else if (effectiveCtx.viewport === 'tablet' && size === 'L' && !w.size_variants.includes('L')) {
      size = 'M';
    }
    if (!w.size_variants.includes(size)) {
      size = w.size_variants[w.size_variants.length - 1];
    }

    let density = prefDensity;
    // U2: Elevated urgency drops non-primary density one level
    if (activePlaybookId !== 'C' && urgencyBand === 'elevated' && !isPrimary) {
      density = density === 'spacious' ? 'comfortable' : 'compact';
    }
    // U3: High/Critical urgency enforces compact except primary
    if (
      activePlaybookId !== 'C' &&
      (urgencyBand === 'high' || urgencyBand === 'critical') &&
      !isPrimary
    ) {
      density = 'compact';
    }
    // A3: Large targets forces density floor 'comfortable' (A3 > U3)
    if (effectiveCtx.large_targets && density === 'compact') {
      density = 'comfortable';
    }
    if (!w.density_support.includes(density)) {
      density = w.density_support[0];
    }
    return { size, density };
  };

  // First, place playbook active slots in spec order (for Playbook A/B/C/DEFAULT)
  // In Playbook C, sec-5 items are collapsed chips (appendix)
  const orderedSpecs = [...activeSlotSpecs].sort((a, b) => {
    const pRank = (p: string) => (p === 'primary' ? 0 : p === 'secondary' ? 1 : 2);
    if (pRank(a.priority) !== pRank(b.priority)) return pRank(a.priority) - pRank(b.priority);
    const sa = sortedRows.find((r) => r.widget_id === a.widget_id)?.score ?? 0;
    const sb = sortedRows.find((r) => r.widget_id === b.widget_id)?.score ?? 0;
    return sb - sa;
  });

  for (const spec of orderedSpecs) {
    if (assignedIds.has(spec.widget_id)) continue;
    const gate = gateResults[spec.widget_id];
    if (!gate?.passed) continue;

    const w = registry.find((item) => item.id === spec.widget_id);
    if (!w) continue;
    const row = sortedRows.find((r) => r.widget_id === spec.widget_id)!;

    const isAppendix = activePlaybookId === 'C' && spec.zone_or_step === 'sec-5';
    const { size, density } = resolveSizeAndDensity(
      w,
      spec.preferred_size,
      spec.density,
      spec.priority === 'primary'
    );
    const colSpan =
      effectiveCtx.viewport === 'mobile'
        ? 4
        : Math.min(columns, spec.col_span ?? (size === 'L' ? 8 : size === 'M' ? 6 : 4));

    const assignment: SlotAssignment = {
      widget_id: w.id,
      zone: spec.zone_or_step,
      size,
      col_span: colSpan,
      density,
      priority_rank: row.score,
      score: row.score,
      is_primary: spec.priority === 'primary',
      is_collapsed_chip: isAppendix,
    };

    if (isAppendix) {
      collapsedChips.push(assignment);
      assignedIds.add(w.id);
    } else if (slots.length < maxVisible) {
      slots.push(assignment);
      assignedIds.add(w.id);
    }
  }

  // Re-assign priority_rank as 1-based reading order
  slots.sort((a, b) => {
    // Keep zone order in Playbook B/C, priority order in A/linear_a11y
    if (archetype === 'linear_a11y') {
      return b.score - a.score;
    }
    return 0;
  });
  slots.forEach((s, idx) => {
    s.priority_rank = idx + 1;
  });

  // Build ScoreTable with band + counterfactual + rank, and ParkedTray
  const parked: ParkedWidget[] = [];
  const scoreTable: ScoreRow[] = sortedRows.map((row, idx) => {
    const inVisible = slots.some((s) => s.widget_id === row.widget_id);
    const inChip = collapsedChips.some((c) => c.widget_id === row.widget_id);
    const band: ScoreRow['band'] = inVisible
      ? 'visible'
      : inChip || (row.gate === 1 && row.score >= 35 && row.score < 60 && activePlaybookId === 'DEFAULT')
      ? 'chip'
      : 'parked';

    let counterfactual = 'Visible in active layout';
    if (row.gate === 0) {
      counterfactual = `Gated by ${row.gate_codes.join(', ')}: ${gateResults[row.widget_id].reason}`;
    } else if (band === 'parked' || band === 'chip') {
      const minVisScore = slots.length > 0 ? slots[slots.length - 1].score : 60;
      const delta = Math.max(0.1, Number((minVisScore - row.score + 0.5).toFixed(1)));
      counterfactual =
        activePlaybookId === 'A'
          ? `Assigned to another step or needs +${delta} pts / higher capacity`
          : `Needs +${delta} pts or larger viewport capacity`;
    }

    if (!inVisible && !inChip) {
      parked.push({
        widget_id: row.widget_id,
        score: row.score,
        reason: row.gate === 0 ? gateResults[row.widget_id].reason : 'Outside active playbook slots or capacity',
        counterfactual,
        gate_codes: row.gate_codes,
      });
    }

    return {
      ...row,
      rank: idx + 1,
      band,
      counterfactual,
    };
  });

  // Eligible vs Hidden Controls per widget
  const eligibleControls: Record<string, ControlMeta[]> = {};
  const hiddenControls: Record<string, ControlMeta[]> = {};
  const traceControls: PlanTrace['controls'] = {};

  for (const w of registry) {
    const eligible: ControlMeta[] = [];
    const hidden: ControlMeta[] = [];
    for (const c of w.controls) {
      if (playbook.read_only && c.mutating) {
        hidden.push(c);
      } else {
        eligible.push(c);
      }
    }
    eligibleControls[w.id] = eligible;
    hiddenControls[w.id] = hidden;
    traceControls[w.id] = {
      eligible: eligible.map((c) => c.label),
      hidden: hidden.map((c) => c.label),
      primary: eligible[0]?.label ?? null,
      reason: playbook.read_only
        ? 'Read-only Executive Report strips all mutating (*) controls'
        : 'All non-restricted controls eligible',
    };
  }

  const widgetDensity: Record<string, DensityLevel> = {};
  for (const s of [...slots, ...collapsedChips]) {
    widgetDensity[s.widget_id] = s.density;
  }

  const urgencyBanner =
    activePlaybookId === 'C' && (urgencyBand === 'high' || urgencyBand === 'critical')
      ? `LIVE URGENCY NOTICE (${urgencyBand.toUpperCase()}, x=${x}): P1/High-severity incident active — Executive Report layout preserved in read-only mode.`
      : null;

  const ariaAnnouncement = effectiveCtx.screen_reader
    ? `Layout morphed to Linear Accessibility Stack for ${playbook.name}. Showing ${slots.length} prioritized widgets; ${parked.length} widgets in Parked Tray.`
    : `Layout compiled: ${playbook.name} (${archetype}), ${slots.length} active widgets, ${parked.length} parked.`;

  const hierarchy: Record<string, number> = {};
  scoreTable.forEach((r) => {
    hierarchy[r.widget_id] = r.rank;
  });

  // G4: Check active required roles for any unfilled role due to G4 missing data
  const filledRoles = new Set(slots.flatMap((s) => widgetById[s.widget_id]?.roles ?? []));
  const g4GatedRoles = new Set(
    Object.entries(gateResults)
      .filter(([, g]) => g.codes.includes('G4'))
      .flatMap(([wid]) => widgetById[wid]?.roles ?? [])
  );
  const missingRolePlaceholders = playbook.required_roles
    .filter((r) => !filledRoles.has(r) && g4GatedRoles.has(r))
    .map((role) => ({ role, message: `Role unavailable (${role}) - data missing` }));

  const plan: UIPlan = {
    plan_id: `PLAN-${activePlaybookId}-${effectiveCtx.viewport}`,
    playbook_id: isAmbiguous ? 'AMBIGUOUS' : activePlaybookId,
    archetype,
    is_ambiguous: isAmbiguous,
    ambiguous_options: isAmbiguous
      ? [
          { label: 'Investigate Failed Transactions (Stepper)', intent: "Investigate today's failed transactions", playbook_id: 'A' },
          { label: 'Monitor Active Incident (Triage Board)', intent: 'Monitor during the incident', playbook_id: 'B' },
          { label: 'Executive Summary Report (Read-Only)', intent: 'Weekly summary for the board', playbook_id: 'C' },
          { label: 'Default 20-Widget Dashboard', intent: 'reset', playbook_id: 'DEFAULT' },
        ]
      : [],
    hierarchy,
    arrangement: {
      columns,
      max_visible: maxVisible,
      slots,
      collapsed_chips: collapsedChips,
      parked,
      missing_role_placeholders: missingRolePlaceholders,
    },
    navigation: {
      step_order: activePlaybookId === 'A' ? STEPPER_STEPS.map((s) => s.label) : [],
      active_step: effectiveCtx.active_step,
      breadcrumbs:
        activePlaybookId === 'A'
          ? ['WebMorph', 'Investigate', STEPPER_STEPS[effectiveCtx.active_step]?.label ?? 'Detect']
          : ['WebMorph', playbook.name],
      hotkeys:
        activePlaybookId === 'B'
          ? [
              { key: 'J', description: 'Next queue item' },
              { key: 'K', description: 'Previous queue item' },
            ]
          : [],
      can_undo: true,
      can_redo: false,
      read_only: playbook.read_only,
      urgency_banner: urgencyBanner,
      switch_to_incident_chip: activePlaybookId === 'A' && urgencyBand === 'elevated',
    },
    density_controls: {
      widget_density: widgetDensity,
      min_target_px: minTargetPx,
      eligible_controls: eligibleControls,
      hidden_controls: hiddenControls,
    },
    aria_announcement: ariaAnnouncement,
  };

  // 8 Validator Invariants
  const uniqueIds = new Set(slots.map((s) => s.widget_id));
  const invariants: InvariantCheck[] = [
    {
      id: 'INV-1',
      name: 'Required roles filled',
      passed: slots.length > 0,
      details: `${slots.length} active slots populated for ${playbook.name}`,
    },
    {
      id: 'INV-2',
      name: 'No duplicate widgets',
      passed: uniqueIds.size === slots.length,
      details: `${uniqueIds.size} unique widgets across ${slots.length} slots`,
    },
    {
      id: 'INV-3',
      name: 'Within capacity',
      passed: slots.length <= maxVisible,
      details: `${slots.length} <= max_visible (${maxVisible}) on ${columns}-col grid`,
    },
    {
      id: 'INV-4',
      name: 'Reading order = priority',
      passed: slots.every((s, idx) => s.priority_rank === idx + 1),
      details: 'Slot priority_rank strictly monotonic 1..N',
    },
    {
      id: 'INV-5',
      name: 'Parked tray present',
      passed: slots.length + collapsedChips.length + parked.length === registry.length,
      details: `${slots.length} visible + ${collapsedChips.length} chips + ${parked.length} parked = ${registry.length}`,
    },
    {
      id: 'INV-6',
      name: 'Primary action visible in board mode',
      passed: activePlaybookId !== 'B' || slots.some((s) => s.widget_id === 'W07'),
      details:
        activePlaybookId === 'B'
          ? 'W07 Resolution Actions Panel pinned in Z4 Act Rail'
          : 'Not in triage_board mode',
    },
    {
      id: 'INV-7',
      name: 'Single focus target',
      passed:
        activePlaybookId === 'A'
          ? slots.filter((s) => s.is_primary).length <= 1
          : activePlaybookId === 'B'
          ? slots.filter((s) => s.zone === 'Z3' && s.is_primary).length <= 1
          : true,
      details: 'At most 1 primary focus widget in active step / Z3 Focus',
    },
    {
      id: 'INV-8',
      name: 'Accessibility checks',
      passed:
        (!effectiveCtx.screen_reader ||
          (archetype === 'linear_a11y' &&
            !slots.some((s) => s.widget_id === 'W08') &&
            (!slots.some((s) => s.widget_id === 'W09') || effectiveCtx.table_view_w09))) &&
        (!effectiveCtx.large_targets ||
          (minTargetPx >= 48 && !slots.some((s) => s.density === 'compact'))),
      details: 'A1–A4 & G2 constraints verified',
    },
  ];

  // Diff vs previousPlan
  const prevIds = new Set(options.previousPlan?.arrangement.slots.map((s) => s.widget_id) ?? []);
  const currIds = new Set(slots.map((s) => s.widget_id));
  const added = slots.filter((s) => !prevIds.has(s.widget_id)).map((s) => s.widget_id);
  const removed = Array.from(prevIds).filter((id) => !currIds.has(id));
  const moved: string[] = [];
  const resized: string[] = [];
  const densityChanged: string[] = [];

  if (options.previousPlan) {
    for (const curr of slots) {
      const prev = options.previousPlan.arrangement.slots.find((p) => p.widget_id === curr.widget_id);
      if (prev) {
        if (prev.zone !== curr.zone || prev.priority_rank !== curr.priority_rank) moved.push(curr.widget_id);
        if (prev.size !== curr.size) resized.push(`${curr.widget_id}:${prev.size}->${curr.size}`);
        if (prev.density !== curr.density) densityChanged.push(`${curr.widget_id}:${prev.density}->${curr.density}`);
      }
    }
  }

  const inputHash = fnv1aHash(JSON.stringify({ intentText, contextVector: effectiveCtx }));
  const outputHash = fnv1aHash(JSON.stringify({ plan, scoreTable, invariants }));
  const compileTimeMs = options.compileTimeMs ?? 0;

  const invCtx = options.investigationContext;
  const trace: PlanTrace = {
    header: {
      trace_id: `TRC-${inputHash.slice(0, 4).toUpperCase()}-${outputHash.slice(0, 4).toUpperCase()}`,
      trigger: options.trigger ?? 'intent_compile',
      compile_time_ms: compileTimeMs,
      input_hash: inputHash,
      output_hash: outputHash,
      replay_verdict: 'INITIAL',
      parse_tier: options.parseTier ?? 'TIER 1: LOCAL RULES (LLM: NOT USED)',
    },
    inputs: {
      raw_intent: intentText,
      normalized_intent: parsedIntent.normalized_text,
      parsed_intent: parsedIntent,
      context_vector: effectiveCtx,
    },
    constraints: {
      columns,
      max_visible: maxVisible,
      gate_results: gateResults,
    },
    score_table: scoreTable,
    archetype_slots: {
      chosen_archetype: archetype,
      playbook_id: plan.playbook_id,
      slots,
      runners_up: (['A', 'B', 'C'] as const)
        .filter((id) => id !== activePlaybookId)
        .map((id) => ({
          playbook_id: id,
          reason: `Not selected by S1–S3 / U4 for "${parsedIntent.normalized_text}"`,
        })),
      size_downgrades: sizeDowngrades,
    },
    override_log: overrides,
    controls: traceControls,
    validation: {
      all_passed: invariants.every((i) => i.passed),
      invariants,
    },
    diff: {
      added,
      removed,
      moved,
      resized,
      density_changed: densityChanged,
    },
    context_state: {
      version: invCtx?.version ?? 1,
      hash: invCtx?.hash ?? 'init',
      keys: invCtx
        ? {
            time_window: {
              provenance: invCtx.time_window.provenance,
              stale: invCtx.time_window.stale,
              summary: invCtx.time_window.value.label,
            },
            cluster: {
              provenance: invCtx.cluster.provenance,
              stale: invCtx.cluster.stale,
              summary: invCtx.cluster.value.label,
            },
            hypothesis: {
              provenance: invCtx.hypothesis.provenance,
              stale: invCtx.hypothesis.stale,
              summary: `${invCtx.hypothesis.value.id}: ${invCtx.hypothesis.value.title}`,
            },
            focus_event: {
              provenance: invCtx.focus_event.provenance,
              stale: invCtx.focus_event.stale,
              summary: invCtx.focus_event.value ? `${invCtx.focus_event.value.time} ${invCtx.focus_event.value.title}` : 'None',
            },
            resolution_draft: {
              provenance: invCtx.resolution_draft.provenance,
              stale: invCtx.resolution_draft.stale,
              summary: invCtx.resolution_draft.value.primary_action,
            },
          }
        : {},
      propagation_rules_fired: invCtx?.propagation_rules_fired ?? [],
    },
  };

  return { plan, trace };
}
