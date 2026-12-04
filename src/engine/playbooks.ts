import type { PlaybookDefinition, PlaybookId } from '../types/webmorph';

export const PLAYBOOKS: Record<Exclude<PlaybookId, 'AMBIGUOUS'>, PlaybookDefinition> = {
  A: {
    id: 'A',
    name: 'Playbook A: Investigate (Stepper)',
    archetype: 'stepper',
    description: '4-step guided root-cause investigation: Detect → Diagnose → Correlate → Resolve.',
    required_roles: ['detect-list', 'diagnose-cause', 'correlate-events', 'resolve-action'],
    optional_roles: ['overview-kpi', 'status', 'trend', 'impact', 'communication'],
    read_only: false,
    max_visible_desktop: 3,
    max_visible_tablet: 2,
    max_visible_mobile: 1,
    slot_specs: [
      // Step 0: Detect
      { zone_or_step: 'step-0', widget_id: 'W02', preferred_size: 'L', priority: 'primary', density: 'compact', col_span: 8 },
      { zone_or_step: 'step-0', widget_id: 'W01', preferred_size: 'S', priority: 'secondary', density: 'compact', col_span: 4 },
      // Step 1: Diagnose
      { zone_or_step: 'step-1', widget_id: 'W04', preferred_size: 'L', priority: 'primary', density: 'comfortable', col_span: 8 },
      { zone_or_step: 'step-1', widget_id: 'W03', preferred_size: 'M', priority: 'secondary', density: 'comfortable', col_span: 4 },
      // Step 2: Correlate
      { zone_or_step: 'step-2', widget_id: 'W05', preferred_size: 'L', priority: 'primary', density: 'compact', col_span: 8 },
      { zone_or_step: 'step-2', widget_id: 'W06', preferred_size: 'M', priority: 'secondary', density: 'compact', col_span: 4 },
      { zone_or_step: 'step-2', widget_id: 'W09', preferred_size: 'S', priority: 'optional', density: 'compact', col_span: 6 },
      { zone_or_step: 'step-2', widget_id: 'W14', preferred_size: 'M', priority: 'optional', density: 'compact', desktop_only: true, col_span: 6 },
      // Step 3: Resolve
      { zone_or_step: 'step-3', widget_id: 'W07', preferred_size: 'L', priority: 'primary', density: 'spacious', col_span: 7 },
      { zone_or_step: 'step-3', widget_id: 'W14', preferred_size: 'M', priority: 'secondary', density: 'spacious', col_span: 5 },
      { zone_or_step: 'step-3', widget_id: 'W15', preferred_size: 'M', priority: 'optional', density: 'spacious', col_span: 12 },
    ],
  },
  B: {
    id: 'B',
    name: 'Playbook B: Monitor Incident (Triage Board)',
    archetype: 'triage_board',
    description: 'High-urgency 5-zone incident command board with J/K queue navigation and sticky Act Rail.',
    required_roles: ['status', 'detect-list', 'correlate-events', 'resolve-action'],
    optional_roles: ['overview-kpi', 'diagnose-cause', 'exception-queue', 'communication', 'monitor-stream', 'trend'],
    read_only: false,
    max_visible_desktop: 7,
    max_visible_tablet: 4,
    max_visible_mobile: 3,
    slot_specs: [
      // Z1 Status Strip (top)
      { zone_or_step: 'Z1', widget_id: 'W01', preferred_size: 'S', priority: 'secondary', density: 'compact', col_span: 4 },
      { zone_or_step: 'Z1', widget_id: 'W06', preferred_size: 'S', priority: 'secondary', density: 'compact', col_span: 4 },
      { zone_or_step: 'Z1', widget_id: 'W09', preferred_size: 'S', priority: 'optional', density: 'compact', col_span: 4 },
      // Z2 Triage Queue (left, 3 cols)
      { zone_or_step: 'Z2', widget_id: 'W02', preferred_size: 'M', priority: 'primary', density: 'compact', col_span: 3 },
      { zone_or_step: 'Z2', widget_id: 'W12', preferred_size: 'S', priority: 'optional', density: 'compact', col_span: 3 },
      // Z3 Focus (center, 6 cols)
      { zone_or_step: 'Z3', widget_id: 'W05', preferred_size: 'L', priority: 'primary', density: 'compact', col_span: 6 },
      { zone_or_step: 'Z3', widget_id: 'W04', preferred_size: 'M', priority: 'optional', density: 'compact', col_span: 6 },
      // Z4 Act Rail (right, 3 cols, sticky)
      { zone_or_step: 'Z4', widget_id: 'W07', preferred_size: 'M', priority: 'primary', density: 'comfortable', col_span: 3 },
      { zone_or_step: 'Z4', widget_id: 'W15', preferred_size: 'S', priority: 'secondary', density: 'comfortable', col_span: 3 },
      // Z5 Ticker (bottom, optional)
      { zone_or_step: 'Z5', widget_id: 'W08', preferred_size: 'S', priority: 'optional', density: 'compact', col_span: 12 },
    ],
  },
  C: {
    id: 'C',
    name: 'Playbook C: Executive Report (Summary-First)',
    archetype: 'executive_report',
    description: 'Read-only narrative briefing with headline KPIs, deterministic takeaways, and appendix.',
    required_roles: ['overview-kpi', 'finance-summary', 'trend'],
    optional_roles: ['diagnose-cause', 'exception-queue', 'impact', 'status'],
    read_only: true,
    max_visible_desktop: 9,
    max_visible_tablet: 9,
    max_visible_mobile: 9,
    slot_specs: [
      // Section 1: Headline KPI row
      { zone_or_step: 'sec-1', widget_id: 'W01', preferred_size: 'S', priority: 'primary', density: 'spacious', col_span: 4 },
      { zone_or_step: 'sec-1', widget_id: 'W13', preferred_size: 'S', priority: 'primary', density: 'spacious', col_span: 4 },
      { zone_or_step: 'sec-1', widget_id: 'W10', preferred_size: 'S', priority: 'secondary', density: 'spacious', col_span: 4 },
      // Section 3: Performance (Section 2 is deterministic Key Takeaways strip)
      { zone_or_step: 'sec-3', widget_id: 'W09', preferred_size: 'L', priority: 'primary', density: 'spacious', col_span: 8 },
      { zone_or_step: 'sec-3', widget_id: 'W03', preferred_size: 'M', priority: 'secondary', density: 'spacious', col_span: 4 },
      // Section 4: Risk & Exceptions
      { zone_or_step: 'sec-4', widget_id: 'W11', preferred_size: 'M', priority: 'secondary', density: 'spacious', col_span: 4 },
      { zone_or_step: 'sec-4', widget_id: 'W12', preferred_size: 'M', priority: 'secondary', density: 'spacious', col_span: 4 },
      { zone_or_step: 'sec-4', widget_id: 'W14', preferred_size: 'M', priority: 'secondary', density: 'spacious', col_span: 4 },
      // Section 5: Appendix (collapsed chips)
      { zone_or_step: 'sec-5', widget_id: 'W02', preferred_size: 'S', priority: 'optional', density: 'spacious', col_span: 4 },
      { zone_or_step: 'sec-5', widget_id: 'W06', preferred_size: 'S', priority: 'optional', density: 'spacious', col_span: 4 },
      { zone_or_step: 'sec-5', widget_id: 'W15', preferred_size: 'S', priority: 'optional', density: 'spacious', col_span: 4 },
    ],
  },
  DEFAULT: {
    id: 'DEFAULT',
    name: 'Default 20-Widget Operations Dashboard',
    archetype: 'default_grid',
    description: 'Unstructured 20-widget operational overview before intent-driven morphing.',
    required_roles: ['overview-kpi', 'status'],
    optional_roles: [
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
    ],
    read_only: false,
    max_visible_desktop: 20,
    max_visible_tablet: 20,
    max_visible_mobile: 20,
    slot_specs: Array.from({ length: 20 }, (_, i) => {
      const id = `W${String(i + 1).padStart(2, '0')}`;
      return {
        zone_or_step: 'grid',
        widget_id: id,
        preferred_size: i < 4 ? ('M' as const) : ('S' as const),
        priority: i < 4 ? ('secondary' as const) : ('optional' as const),
        density: 'comfortable' as const,
        col_span: i < 4 ? 6 : 3,
      };
    }),
  },
};

export const STEPPER_STEPS = [
  { id: 'step-0', index: 0, label: 'Detect', description: 'Select failure cluster or use all' },
  { id: 'step-1', index: 1, label: 'Diagnose', description: 'Review & pin root-cause hypothesis' },
  { id: 'step-2', index: 2, label: 'Correlate', description: 'Inspect timeline & gateway matrix' },
  { id: 'step-3', index: 3, label: 'Resolve', description: 'Execute verified mitigation action' },
];
