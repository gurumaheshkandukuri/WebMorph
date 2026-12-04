import React, { useState } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { WIDGET_MAP } from '../data/widgetRegistry';
import { useWebMorphStore } from '../store/useWebMorphStore';
import { playSuccessChime } from '../utils/soundFx';

const RULE_PLAIN_ENGLISH: Record<string, string> = {
  A1: 'High Contrast active: thickened borders and increased text contrast',
  A2: 'Screen Reader active: linear reading order and live-region announcements enabled',
  A3: 'Large Targets active: enforced 44px minimum tap targets and comfortable spacing',
  A4: 'Reduced Motion active: disabled spatial animations',
  A6: 'Low Cognitive Load active: capped visible widgets to 2 at a time',
  U2: 'Elevated urgency: promoted diagnostic widgets and offered incident-mode shortcut',
  U3: 'High urgency: switched non-primary widgets to compact density',
  U4: 'Critical urgency: auto-switched to live incident command board',
  V2: 'Tablet layout: adjusted grid to 2 columns',
  V3: 'Mobile layout: focused view to 1 widget per screen',
  V5: 'Touch pointer active: enforced 44px minimum targets and visible controls',
};

export const PlanInspectorDrawer: React.FC = () => {
  const {
    inspectorOpen,
    plan,
    trace,
    hoveredWidgetId,
    determinismResult,
    setInspectorOpen,
    setHoveredWidgetId,
    runDeterminismSelfTest,
  } = useWebMorphStore();

  const [activeTab, setActiveTab] = useState<'summary' | 'rules'>('summary');

  if (!inspectorOpen) return null;

  const extracted = trace.inputs.parsed_intent.extracted_filters;
  const visibleNames = plan.arrangement.slots
    .slice(0, 3)
    .map((s) => WIDGET_MAP[s.widget_id]?.name ?? s.widget_id);
  const parkedCount = plan.arrangement.parked.length;
  const archetypeSummary =
    plan.archetype === 'stepper'
      ? 'Replaced the 20-widget overview with a 4-step investigation flow.'
      : plan.archetype === 'triage_board'
      ? 'Switched to a live 5-zone incident command board with a sticky action rail.'
      : plan.archetype === 'executive_report'
      ? 'Compiled a read-only executive briefing with headline KPIs and key takeaways.'
      : plan.archetype === 'linear_a11y'
      ? 'Reconfigured into a single-column linear reading flow for assistive technology.'
      : 'Showing the full 20-widget operations overview.';

  const gatedWidgets = Object.entries(trace.constraints.gate_results).filter(
    ([, res]) => !res.passed
  );

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setInspectorOpen(false)}
        className="fixed inset-0 z-30 bg-[#0F172A]/20 backdrop-blur-sm transition-opacity"
      />
      <aside
        aria-label="Plan Inspector Drawer"
        className="fixed inset-y-0 right-0 z-40 w-full max-w-2xl bg-[#F5F6F8] ring-1 ring-[#E3E6EB] text-[#0F172A] flex flex-col"
      >
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-[#E3E6EB] bg-[#F5F6F8] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Why This Layout?</h2>
          <span
            data-testid="wm-parse-tier-badge"
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              trace.header.parse_tier.startsWith('TIER 2')
                ? 'bg-[#0F172A] text-[#F5F6F8]'
                : 'bg-[#DCFCE7] text-[#166534]'
            }`}
          >
            {trace.header.parse_tier.startsWith('TIER 2')
              ? 'AI-Assisted Parse'
              : 'Deterministic Engine'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          aria-label="Close Why This Layout drawer"
          className="rounded-[4px] p-1.5 text-[#475569] hover:bg-[#E3E6EB] hover:text-[#0F172A]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-1 border-b border-[#E3E6EB] bg-[#F5F6F8] px-4 py-2">
        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`rounded-[4px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
            activeTab === 'summary'
              ? 'bg-[#0F172A] text-[#F5F6F8]'
              : 'text-[#475569] hover:bg-[#E3E6EB]/60 hover:text-[#0F172A]'
          }`}
        >
          Summary
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={`rounded-[4px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
            activeTab === 'rules'
              ? 'bg-[#0F172A] text-[#F5F6F8]'
              : 'text-[#475569] hover:bg-[#E3E6EB]/60 hover:text-[#0F172A]'
          }`}
        >
          Scoring &amp; Rules
        </button>
      </div>

      {activeTab === 'summary' ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-[13px] bg-[#F5F6F8]">
          {/* Card 1: What I Understood */}
          <section className="rounded-[4px] border border-[#E3E6EB] bg-[#F8FAFC] p-4 space-y-2">
            <h3 className="text-[14px] font-semibold text-[#0F172A]">1. What I Understood</h3>
            <p className="text-[#475569] leading-relaxed">
              Query:{' '}
              <span className="font-medium text-[#0F172A]">
                {trace.inputs.raw_intent
                  ? `"${trace.inputs.raw_intent}"`
                  : 'Default operations overview'}
              </span>
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="rounded-full bg-[#F5F6F8] border border-[#E3E6EB] px-2.5 py-0.5 text-[12px] text-[#0F172A]">
                Task: {trace.inputs.parsed_intent.task_type}
              </span>
              <span className="rounded-full bg-[#F5F6F8] border border-[#E3E6EB] px-2.5 py-0.5 text-[12px] text-[#0F172A]">
                Urgency: {trace.inputs.context_vector.urgency_band}
              </span>
              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[12px] font-medium text-[#166534] tabular-nums">
                Confidence: {Math.round(trace.inputs.parsed_intent.confidence * 100)}%
              </span>
            </div>
            {extracted &&
              (extracted.gateways.length > 0 ||
                extracted.issuers.length > 0 ||
                extracted.error_codes.length > 0 ||
                extracted.merchants.length > 0 ||
                extracted.payment_rails.length > 0) && (
                <div className="pt-2 border-t border-[#E3E6EB] flex flex-wrap gap-1.5">
                  {extracted.gateways.map((g) => (
                    <span
                      key={g}
                      className="rounded-full border border-[#0F172A]/20 bg-[#0F172A] px-2.5 py-0.5 text-[12px] font-medium text-[#F5F6F8]"
                    >
                      Gateway: {g}
                    </span>
                  ))}
                  {extracted.issuers.map((iss) => (
                    <span
                      key={iss}
                      className="rounded-full border border-[#0F172A]/20 bg-[#0F172A] px-2.5 py-0.5 text-[12px] font-medium text-[#F5F6F8]"
                    >
                      Issuer: {iss}
                    </span>
                  ))}
                  {extracted.error_codes.map((c) => (
                    <span
                      key={c}
                      className="rounded-full border border-[#0F172A]/20 bg-[#0F172A] px-2.5 py-0.5 text-[12px] font-medium text-[#F5F6F8]"
                    >
                      Error: {c}
                    </span>
                  ))}
                  {extracted.merchants.map((m) => (
                    <span
                      key={m}
                      className="rounded-full border border-[#0F172A]/20 bg-[#0F172A] px-2.5 py-0.5 text-[12px] font-medium text-[#F5F6F8]"
                    >
                      Merchant: {m}
                    </span>
                  ))}
                  {extracted.payment_rails.map((r) => (
                    <span
                      key={r}
                      className="rounded-full border border-[#0F172A]/20 bg-[#0F172A] px-2.5 py-0.5 text-[12px] font-medium text-[#F5F6F8]"
                    >
                      Rail: {r}
                    </span>
                  ))}
                </div>
              )}
          </section>

          {/* Card 2: How the UI Changed */}
          <section className="rounded-[4px] border border-[#E3E6EB] bg-[#F8FAFC] p-4 space-y-2">
            <h3 className="text-[14px] font-semibold text-[#0F172A]">2. How the UI Changed</h3>
            <p className="text-[#475569] leading-relaxed">
              {archetypeSummary}{' '}
              {visibleNames.length > 0 && (
                <>
                  Prioritized{' '}
                  <span className="font-medium text-[#0F172A]">{visibleNames.join(', ')}</span>
                  {parkedCount > 0
                    ? `; moved ${parkedCount} unrelated widget${parkedCount === 1 ? '' : 's'} to the parked tray.`
                    : '.'}
                </>
              )}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[12px] tabular-nums">
              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-medium text-[#166534]">
                Visible: {plan.arrangement.slots.length}
              </span>
              <span className="rounded-full bg-[#F5F6F8] border border-[#E3E6EB] px-2.5 py-0.5 text-[#475569]">
                Parked: {parkedCount}
              </span>
            </div>
          </section>

          {/* Card 3: Context Rules Applied */}
          <section className="rounded-[4px] border border-[#E3E6EB] bg-[#F8FAFC] p-4 space-y-2">
            <h3 className="text-[14px] font-semibold text-[#0F172A]">3. Context Rules Applied</h3>
            {trace.override_log.length === 0 ? (
              <p className="text-[#475569]">
                No special viewport, urgency, or accessibility adjustments active for this view.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {trace.override_log.map((o, idx) => (
                  <li
                    key={`${o.rule_id}-${idx}`}
                    className="flex items-start gap-2 rounded-[4px] border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-[12px] text-[#92400E]"
                  >
                    <span className="font-medium shrink-0">{o.category}:</span>
                    <span>{RULE_PLAIN_ENGLISH[o.rule_id] ?? o.description}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[13px] bg-[#F5F6F8]">
          {/* Widget Priority Ranking */}
          <section className="rounded-[4px] border border-[#E3E6EB] bg-[#F8FAFC] p-3.5">
            <h3 className="text-[14px] font-semibold text-[#0F172A] mb-2">
              Widget Priority Ranking
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px] tabular-nums">
                <thead className="border-b border-[#E3E6EB] text-[#475569]">
                  <tr>
                    <th className="py-1.5 pr-3 font-medium">Widget</th>
                    <th className="py-1.5 pr-3 font-medium">Score</th>
                    <th className="py-1.5 pr-3 font-medium">Status</th>
                    <th className="py-1.5 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E6EB]">
                  {trace.score_table.map((row) => {
                    const statusLabel =
                      row.band === 'visible'
                        ? 'Visible'
                        : row.band === 'chip'
                        ? 'Collapsed'
                        : 'Parked';
                    return (
                      <tr
                        key={row.widget_id}
                        onMouseEnter={() => setHoveredWidgetId(row.widget_id)}
                        onMouseLeave={() => setHoveredWidgetId(null)}
                        className={`cursor-pointer ${
                          hoveredWidgetId === row.widget_id
                            ? 'bg-[#E3E6EB]/60 text-[#0F172A]'
                            : 'hover:bg-[#F5F6F8] text-[#0F172A]'
                        }`}
                      >
                        <td className="py-1.5 pr-3 font-medium">{row.widget_name}</td>
                        <td className="py-1.5 pr-3 font-semibold">{row.score.toFixed(1)}</td>
                        <td className="py-1.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              row.band === 'visible'
                                ? 'bg-[#DCFCE7] text-[#166534]'
                                : row.band === 'chip'
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : 'bg-[#F0F2F5] text-[#475569]'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td
                          className="py-1.5 text-[#475569] max-w-[240px] truncate"
                          title={row.counterfactual}
                        >
                          {row.counterfactual}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Gated / Hidden Widgets */}
          <section className="rounded-[4px] border border-[#E3E6EB] bg-[#F8FAFC] p-3.5">
            <h3 className="text-[14px] font-semibold text-[#0F172A] mb-2">
              Gated / Hidden Widgets
            </h3>
            {gatedWidgets.length === 0 ? (
              <p className="text-[12px] text-[#475569]">
                All widgets are eligible under the current viewport and accessibility settings.
              </p>
            ) : (
              <ul className="space-y-1.5 text-[12px]">
                {gatedWidgets.map(([wid, res]) => (
                  <li
                    key={wid}
                    className="flex items-start justify-between gap-2 rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-3 py-2"
                  >
                    <span className="font-medium text-[#0F172A]">
                      {WIDGET_MAP[wid]?.name ?? wid}
                    </span>
                    <span className="text-[#475569] text-right">
                      {res.reason}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Bottom Determinism Self-Test */}
          <section className="rounded-[4px] border border-[#E3E6EB] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-[#0F172A]">
                Layout Consistency Check
              </div>
              <div className="text-[12px] text-[#475569]">
                Verifies that re-running the compiler 100 times produces the exact same layout.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                runDeterminismSelfTest();
                playSuccessChime(false);
              }}
              className="rounded-[4px] bg-[#0F172A] px-3 py-1.5 text-[12px] font-medium text-[#F5F6F8] hover:bg-[#1E293B]"
            >
              100x Determinism Self-Test
            </button>
            {determinismResult && (
              <div
                className={`w-full inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-[12px] font-medium ${
                  determinismResult.allIdentical
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]'
                    : 'border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]'
                }`}
              >
                {determinismResult.allIdentical ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                )}
                <span>
                  {determinismResult.allIdentical
                    ? 'PASS (100/100 identical layouts)'
                    : 'Drift detected across runs'}
                </span>
              </div>
            )}
          </section>
        </div>
      )}
      </aside>
    </>
  );
};
