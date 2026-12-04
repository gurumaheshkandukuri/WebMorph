import { z } from 'zod';

// ============================================================================
// Closed Vocabularies & Enums
// ============================================================================

export const ClosedRoleSchema = z.enum([
  'overview-kpi',
  'status',
  'detect-list',
  'diagnose-cause',
  'correlate-events',
  'resolve-action',
  'trend',
  'finance-summary',
  'exception-queue',
  'impact',
  'communication',
  'monitor-stream',
]);
export type ClosedRole = z.infer<typeof ClosedRoleSchema>;

export const SizeVariantSchema = z.enum(['S', 'M', 'L']);
export type SizeVariant = z.infer<typeof SizeVariantSchema>;

export const ViewportClassSchema = z.enum(['desktop', 'tablet', 'mobile']);
export type ViewportClass = z.infer<typeof ViewportClassSchema>;

export const DensityLevelSchema = z.enum(['compact', 'comfortable', 'spacious']);
export type DensityLevel = z.infer<typeof DensityLevelSchema>;

export const TaskTypeSchema = z.enum([
  'investigate',
  'monitor',
  'report',
  'resolve',
  'compare',
  'default',
]);
export type TaskType = z.infer<typeof TaskTypeSchema>;

export const UrgencyBandSchema = z.enum(['calm', 'elevated', 'high', 'critical']);
export type UrgencyBand = z.infer<typeof UrgencyBandSchema>;

export const PlaybookIdSchema = z.enum(['A', 'B', 'C', 'DEFAULT', 'AMBIGUOUS']);
export type PlaybookId = z.infer<typeof PlaybookIdSchema>;

export const ArchetypeSchema = z.enum([
  'stepper',
  'triage_board',
  'executive_report',
  'default_grid',
  'linear_a11y',
]);
export type Archetype = z.infer<typeof ArchetypeSchema>;

export const PlayheadIdSchema = z.enum(['10:30', '11:50', '12:15']);
export type PlayheadId = z.infer<typeof PlayheadIdSchema>;

export const ProvenanceSchema = z.enum(['user', 'auto', 'default']);
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const HypothesisIdSchema = z.enum(['H1', 'H2', 'H3', 'H4', 'H5']);
export type HypothesisId = z.infer<typeof HypothesisIdSchema>;

// ============================================================================
// Widget & Control Registry Schemas
// ============================================================================

export const ControlMetaSchema = z.object({
  id: z.string(),
  label: z.string(),
  mutating: z.boolean(),
  requires_confirmation: z.boolean(),
  action_key: z.string().optional(),
});
export type ControlMeta = z.infer<typeof ControlMetaSchema>;

export const WidgetMetaSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  roles: z.array(ClosedRoleSchema),
  entity_tags: z.array(z.string()),
  size_variants: z.array(SizeVariantSchema),
  base_weight: z.number().min(0).max(1),
  urgency_gain: z.number().min(-1).max(1),
  min_viewport: ViewportClassSchema,
  mobile_L: z.boolean(),
  controls: z.array(ControlMetaSchema),
  provides_context: z.array(z.string()),
  consumes_context: z.array(z.string()),
  text_equivalent: z.boolean(),
  density_support: z.array(DensityLevelSchema),
  is_core: z.boolean(),
});
export type WidgetMeta = z.infer<typeof WidgetMetaSchema>;

// ============================================================================
// Intent & Playbook Schemas
// ============================================================================

export const ExtractedFiltersSchema = z.object({
  gateways: z.array(z.string()),
  issuers: z.array(z.string()),
  error_codes: z.array(z.string()),
  merchants: z.array(z.string()),
  payment_rails: z.array(z.string()),
  urgency_cues: z.array(z.string()),
  excluded_gateways: z.array(z.string()).optional(),
  excluded_issuers: z.array(z.string()).optional(),
  excluded_error_codes: z.array(z.string()).optional(),
  min_amount_inr: z.number().optional(),
  min_latency_ms: z.number().optional(),
  spell_correction: z.string().optional(),
  time_hint: z.string().optional(),
});
export type ExtractedFilters = z.infer<typeof ExtractedFiltersSchema>;

export const NlpSignalSchema = z.object({
  term: z.string(),
  matched_to: z.string(),
  playbook: PlaybookIdSchema,
  match_type: z.enum(['exact', 'synonym', 'fuzzy', 'pos_pattern', 'bm25_prototype']),
  score: z.number().min(0).max(1),
});
export type NlpSignal = z.infer<typeof NlpSignalSchema>;

export const IntentObjectSchema = z.object({
  raw_text: z.string(),
  normalized_text: z.string(),
  task_type: TaskTypeSchema,
  entities: z.array(z.string()),
  time_scope: z.enum(['today', 'weekly', 'live', 'custom']),
  urgency_level: UrgencyBandSchema,
  confidence: z.number().min(0).max(1),
  matched_keywords: z.array(z.string()),
  playbook_id: PlaybookIdSchema,
  extracted_filters: ExtractedFiltersSchema.optional(),
  nlp_signals: z.array(NlpSignalSchema).optional(),
});
export type IntentObject = z.infer<typeof IntentObjectSchema>;

export const PlaybookSlotSpecSchema = z.object({
  zone_or_step: z.string(),
  widget_id: z.string(),
  preferred_size: SizeVariantSchema,
  priority: z.enum(['primary', 'secondary', 'optional']),
  density: DensityLevelSchema,
  desktop_only: z.boolean().optional(),
  col_span: z.number().optional(),
});
export type PlaybookSlotSpec = z.infer<typeof PlaybookSlotSpecSchema>;

export const PlaybookDefinitionSchema = z.object({
  id: PlaybookIdSchema,
  name: z.string(),
  archetype: ArchetypeSchema,
  description: z.string(),
  required_roles: z.array(ClosedRoleSchema),
  optional_roles: z.array(ClosedRoleSchema),
  read_only: z.boolean(),
  max_visible_desktop: z.number(),
  max_visible_tablet: z.number(),
  max_visible_mobile: z.number(),
  slot_specs: z.array(PlaybookSlotSpecSchema),
});
export type PlaybookDefinition = z.infer<typeof PlaybookDefinitionSchema>;

// ============================================================================
// Context Vector & Investigation Context Schemas
// ============================================================================

export const ContextVectorSchema = z.object({
  viewport: ViewportClassSchema,
  pointer_type: z.enum(['mouse', 'touch']),
  reduced_motion: z.boolean(),
  screen_reader: z.boolean(),
  large_targets: z.boolean(),
  high_contrast: z.boolean(),
  x_intent: z.number().min(0).max(1),
  x_data: z.number().min(0).max(1),
  x: z.number().min(0).max(1),
  urgency_band: UrgencyBandSchema,
  layout_locked: z.boolean(),
  table_view_w09: z.boolean(),
  selected_queue_item: z.boolean(),
  active_step: z.number().int().min(0).max(3),
  playhead: PlayheadIdSchema,
  affinity_weights: z.record(z.string(), z.number().min(0.2).max(0.8)),
  low_cognitive_load: z.boolean().optional(),
  missing_data_widgets: z.array(z.string()).optional(),
});
export type ContextVector = z.infer<typeof ContextVectorSchema>;

export interface VersionedKey<T> {
  value: T;
  provenance: Provenance;
  stale: boolean;
  updated_at_version: number;
}

export interface ClusterSelection {
  id: string;
  label: string;
  gateway?: string;
  issuer?: string;
  error_code?: string;
  merchant?: string;
  gateways?: string[];
  issuers?: string[];
  error_codes?: string[];
  merchants?: string[];
  excluded_gateways?: string[];
  excluded_issuers?: string[];
  excluded_error_codes?: string[];
  min_amount_inr?: number;
  min_latency_ms?: number;
  refinement_chips: string[];
  start_time: string;
  end_time: string;
  failure_count: number;
  failed_value_inr: number;
  member_ids?: string[];
}

export interface HypothesisResult {
  id: HypothesisId;
  label: string;
  title: string;
  description: string;
  confidence: number;
  evidence: string[];
  dominant_entity: {
    type: 'gateway' | 'issuer' | 'error_code' | 'merchant';
    name: string;
    share: number;
  };
  recommended_primary: string;
  recommended_secondary: string[];
  excluded_actions: string[];
}

export interface ResolutionDraft {
  primary_action: string;
  secondary_actions: string[];
  excluded_actions: string[];
  target_gateway?: string;
  fallback_gateway?: string;
  status_note_template: string;
  requires_confirmation: boolean;
  blocked_reason?: string;
}

export interface InvestigationContext {
  version: number;
  hash: string;
  time_window: VersionedKey<{ label: string; start: string; end: string }>;
  cluster: VersionedKey<ClusterSelection>;
  hypothesis: VersionedKey<HypothesisResult>;
  focus_event: VersionedKey<{ id: string; time: string; title: string } | null>;
  resolution_draft: VersionedKey<ResolutionDraft>;
  step2_skipped: boolean;
  diagnosis_confirmed: boolean;
  propagation_rules_fired: string[];
}

// ============================================================================
// UI Plan & Trace Schemas
// ============================================================================

export interface SlotAssignment {
  widget_id: string;
  zone: string;
  size: SizeVariant;
  col_span: number;
  density: DensityLevel;
  priority_rank: number;
  score: number;
  is_primary: boolean;
  is_collapsed_chip: boolean;
}

export interface ParkedWidget {
  widget_id: string;
  score: number;
  reason: string;
  counterfactual: string;
  gate_codes: string[];
}

export interface UIPlan {
  plan_id: string;
  playbook_id: PlaybookId;
  archetype: Archetype;
  is_ambiguous: boolean;
  ambiguous_options: Array<{ label: string; intent: string; playbook_id: PlaybookId }>;
  hierarchy: Record<string, number>;
  arrangement: {
    columns: number;
    max_visible: number;
    slots: SlotAssignment[];
    collapsed_chips: SlotAssignment[];
    parked: ParkedWidget[];
    missing_role_placeholders?: Array<{ role: ClosedRole; message: string }>;
  };
  navigation: {
    step_order: string[];
    active_step: number;
    breadcrumbs: string[];
    hotkeys: Array<{ key: string; description: string }>;
    can_undo: boolean;
    can_redo: boolean;
    read_only: boolean;
    urgency_banner: string | null;
    switch_to_incident_chip?: boolean;
  };
  density_controls: {
    widget_density: Record<string, DensityLevel>;
    min_target_px: number;
    eligible_controls: Record<string, ControlMeta[]>;
    hidden_controls: Record<string, ControlMeta[]>;
  };
  aria_announcement: string;
}

export interface ScoreRow {
  widget_id: string;
  widget_name: string;
  R: number;
  B: number;
  A: number;
  U: number;
  D: number;
  P: number;
  gate: 0 | 1;
  gate_codes: string[];
  score: number;
  band: 'visible' | 'chip' | 'parked';
  rank: number;
  counterfactual: string;
}

export interface OverrideEntry {
  rule_id: string;
  category: 'Accessibility' | 'Viewport' | 'Urgency' | 'Playbook' | 'Learned';
  description: string;
  before: string;
  after: string;
  precedence_resolution: string;
}

export interface InvariantCheck {
  id: string;
  name: string;
  passed: boolean;
  details: string;
}

export interface PlanTrace {
  header: {
    trace_id: string;
    trigger: string;
    compile_time_ms: number;
    input_hash: string;
    output_hash: string;
    replay_verdict: 'MATCH' | 'DRIFT' | 'INITIAL';
    parse_tier:
      | 'TIER 1: LOCAL RULES (LLM: NOT USED)'
      | 'TIER 2: CLOUD LLM ENUM PARSE (ZOD VERIFIED)';
  };
  inputs: {
    raw_intent: string;
    normalized_intent: string;
    parsed_intent: IntentObject;
    context_vector: ContextVector;
  };
  constraints: {
    columns: number;
    max_visible: number;
    gate_results: Record<string, { passed: boolean; codes: string[]; reason: string }>;
  };
  score_table: ScoreRow[];
  archetype_slots: {
    chosen_archetype: Archetype;
    playbook_id: PlaybookId;
    slots: SlotAssignment[];
    runners_up: Array<{ playbook_id: PlaybookId; reason: string }>;
    size_downgrades: Array<{ widget_id: string; from: SizeVariant; to: SizeVariant; reason: string }>;
  };
  override_log: OverrideEntry[];
  controls: Record<
    string,
    { eligible: string[]; hidden: string[]; primary: string | null; reason: string }
  >;
  validation: {
    all_passed: boolean;
    invariants: InvariantCheck[];
  };
  diff: {
    added: string[];
    removed: string[];
    moved: string[];
    resized: string[];
    density_changed: string[];
  };
  context_state: {
    version: number;
    hash: string;
    keys: Record<string, { provenance: Provenance; stale: boolean; summary: string }>;
    propagation_rules_fired: string[];
  };
}
