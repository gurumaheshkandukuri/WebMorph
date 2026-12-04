import React from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { useWebMorphStore } from '../store/useWebMorphStore';

export const PlanInspectorDrawer: React.FC = () => {
  const {
    inspectorOpen,
    trace,
    contextVector,
    investigationContext,
    hoveredWidgetId,
    determinismResult,
    setInspectorOpen,
    setHoveredWidgetId,
    replayCompile,
    runDeterminismSelfTest,
    applyWhatIf,
  } = useWebMorphStore();

  if (!inspectorOpen) return null;

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(trace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trace.header.trace_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      aria-label="Plan Inspector Drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-2xl bg-[#FFFFFF] ring-1 ring-[#E3E6EB] text-[#0F172A] flex flex-col"
    >
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-[#E3E6EB] bg-[#F5F6F8] px-4 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Plan Inspector
            </h2>
            <span
              data-testid="wm-parse-tier-badge"
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${
                trace.header.parse_tier.startsWith('TIER 2')
                  ? 'bg-[#0F62FE] text-[#FFFFFF]'
                  : 'bg-[#DCFCE7] text-[#166534]'
              }`}
            >
              {trace.header.parse_tier}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] text-[#475569] font-mono tabular-nums">
            {trace.header.trace_id} | {trace.header.compile_time_ms} ms | out:{trace.header.output_hash}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          aria-label="Close Plan Inspector"
          className="rounded-[4px] p-1.5 text-[#475569] hover:bg-[#E3E6EB] hover:text-[#0F172A]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Inspector Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E3E6EB] bg-[#FFFFFF] px-4 py-2.5 text-[12px]">
        <button
          type="button"
          onClick={replayCompile}
          className="rounded-[4px] bg-[#0F62FE] px-2.5 py-1 text-[12px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
        >
          Replay
        </button>
        <button
          type="button"
          onClick={runDeterminismSelfTest}
          className="rounded-[4px] border border-[#BBF7D0] bg-[#DCFCE7] px-2.5 py-1 text-[12px] font-medium text-[#166534]"
        >
          100x Determinism Self-Test
        </button>
        <button
          type="button"
          onClick={handleExportJson}
          className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F6F8] ml-auto"
        >
          Export JSON
        </button>

        {determinismResult && (
          <div className="w-full rounded-[4px] border border-[#BBF7D0] bg-[#DCFCE7] px-2.5 py-1.5 text-[12px] text-[#166534] font-mono tabular-nums">
            {determinismResult.runs}x Replay:{' '}
            {determinismResult.allIdentical ? 'PASS (100/100 identical)' : 'DRIFT DETECTED'} |
            hash={determinismResult.hash}
          </div>
        )}

        <div className="w-full flex items-center gap-3 pt-1">
          <label htmlFor="whatif-xdata" className="text-[12px] text-[#475569] shrink-0 tabular-nums">
            What-if urgency (x_data={contextVector.x_data.toFixed(2)}):
          </label>
          <input
            id="whatif-xdata"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={contextVector.x_data}
            onChange={(e) => applyWhatIf({ x_data: Number(e.target.value) })}
            className="w-full accent-[#0F62FE]"
          />
        </div>
      </div>

      {/* 10 Trace Sections */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-[12px] bg-[#F5F6F8]">
        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">1. Header</h3>
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-[#475569] tabular-nums">
            <div>Trigger: {trace.header.trigger}</div>
            <div>Verdict: {trace.header.replay_verdict}</div>
            <div>Input Hash: {trace.header.input_hash}</div>
            <div>Output Hash: {trace.header.output_hash}</div>
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">2. Inputs</h3>
          <div className="space-y-1 text-[12px]">
            <div className="text-[#0F172A]">
              <span className="text-[#475569]">Raw Intent:</span> &ldquo;{trace.inputs.raw_intent}&rdquo;
            </div>
            <div className="text-[#0F172A]">
              <span className="text-[#475569]">Matched Keywords:</span>{' '}
              {trace.inputs.parsed_intent.matched_keywords.join(', ') || 'none'} (conf{' '}
              <span className="tabular-nums">{trace.inputs.parsed_intent.confidence}</span>)
            </div>
            {trace.inputs.parsed_intent.extracted_filters && (
              <div className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-2 font-mono text-[11px] text-[#0F172A] space-y-0.5">
                <div className="text-[#475569]">Extracted NLP Entities:</div>
                <div>
                  gateways=[{trace.inputs.parsed_intent.extracted_filters.gateways.join(', ') || 'none'}] |
                  issuers=[{trace.inputs.parsed_intent.extracted_filters.issuers.join(', ') || 'none'}] |
                  codes=[{trace.inputs.parsed_intent.extracted_filters.error_codes.join(', ') || 'none'}]
                </div>
                <div>
                  merchants=[{trace.inputs.parsed_intent.extracted_filters.merchants.join(', ') || 'none'}] |
                  rails=[{trace.inputs.parsed_intent.extracted_filters.payment_rails.join(', ') || 'none'}] |
                  urgency=[{trace.inputs.parsed_intent.extracted_filters.urgency_cues.join(', ') || 'none'}]
                  {trace.inputs.parsed_intent.extracted_filters.time_hint
                    ? ` | time="${trace.inputs.parsed_intent.extracted_filters.time_hint}"`
                    : ''}
                </div>
              </div>
            )}
            {trace.inputs.parsed_intent.nlp_signals && trace.inputs.parsed_intent.nlp_signals.length > 0 && (
              <div className="font-mono text-[11px] text-[#475569]">
                NLP Signals:{' '}
                {trace.inputs.parsed_intent.nlp_signals
                  .map((s) => `${s.term}→${s.matched_to}(${s.match_type}:${s.score})`)
                  .join(', ')}
              </div>
            )}
            <div className="font-mono text-[11px] text-[#475569] tabular-nums">
              Viewport: {trace.inputs.context_vector.viewport} | Intent Urgency:{' '}
              {trace.inputs.context_vector.x_intent} | Data Urgency: {trace.inputs.context_vector.x_data} |
              Effective Urgency: {trace.inputs.context_vector.x} ({trace.inputs.context_vector.urgency_band})
            </div>
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1">3. Constraints &amp; Gating (G1-G7)</h3>
          <div className="font-mono text-[11px] text-[#475569] mb-1.5">
            G1:viewport | G2:text_equiv | G3:read_only | G4:missing_data | G5:lock | G6:cond_slot | G7:urgency_a11y_zone
          </div>
          <div className="text-[12px] mb-1.5 text-[#475569] tabular-nums">
            Columns: <strong className="text-[#0F172A]">{trace.constraints.columns}</strong> | Max Visible:{' '}
            <strong className="text-[#0F172A]">{trace.constraints.max_visible}</strong>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(trace.constraints.gate_results)
              .filter(([, g]) => !g.passed)
              .map(([wid, g]) => (
                <span
                  key={wid}
                  className="rounded-[4px] border border-[#FECACA] bg-[#FEE2E2] px-2 py-0.5 font-mono text-[11px] text-[#991B1B]"
                >
                  {wid}: {g.codes.join(',')} ({g.reason})
                </span>
              ))}
            {Object.values(trace.constraints.gate_results).every((g) => g.passed) && (
              <span className="text-[#475569]">No widgets gated out.</span>
            )}
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">
            4. Score Table (Hover row to highlight widget)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px] tabular-nums">
              <thead className="border-b border-[#E3E6EB] text-[#475569]">
                <tr>
                  <th className="py-1 pr-2">ID</th>
                  <th className="py-1 pr-2">Role</th>
                  <th className="py-1 pr-2">Base</th>
                  <th className="py-1 pr-2">Aff (A)</th>
                  <th className="py-1 pr-2">Urg</th>
                  <th className="py-1 pr-2">Pen</th>
                  <th className="py-1 pr-2">Gate</th>
                  <th className="py-1 pr-2">Score</th>
                  <th className="py-1 pr-2">Band</th>
                  <th className="py-1">Counterfactual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E6EB]">
                {trace.score_table.map((row) => (
                  <tr
                    key={row.widget_id}
                    onMouseEnter={() => setHoveredWidgetId(row.widget_id)}
                    onMouseLeave={() => setHoveredWidgetId(null)}
                    className={`cursor-pointer ${
                      hoveredWidgetId === row.widget_id
                        ? 'bg-[#0F62FE]/10 text-[#0F172A]'
                        : 'hover:bg-[#F5F6F8] text-[#0F172A]'
                    }`}
                  >
                    <td className="py-1 pr-2 font-semibold">{row.widget_id}</td>
                    <td className="py-1 pr-2">{row.R.toFixed(2)}</td>
                    <td className="py-1 pr-2">{row.B.toFixed(2)}</td>
                    <td className="py-1 pr-2">{row.A.toFixed(2)}</td>
                    <td className="py-1 pr-2">{row.U.toFixed(2)}</td>
                    <td className="py-1 pr-2">{row.P.toFixed(1)}</td>
                    <td className="py-1 pr-2">{row.gate}</td>
                    <td className="py-1 pr-2 font-semibold">{row.score.toFixed(1)}</td>
                    <td className="py-1 pr-2">
                      <span
                        className={
                          row.band === 'visible'
                            ? 'text-[#166534]'
                            : row.band === 'chip'
                            ? 'text-[#92400E]'
                            : 'text-[#475569]'
                        }
                      >
                        {row.band}
                      </span>
                    </td>
                    <td className="py-1 font-sans truncate max-w-[160px] text-[#475569]" title={row.counterfactual}>
                      {row.counterfactual}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">5. Archetype &amp; Slots</h3>
          <div className="text-[12px] space-y-1 text-[#475569]">
            <div>
              Chosen: <strong className="text-[#0F172A]">{trace.archetype_slots.chosen_archetype}</strong> (Playbook{' '}
              {trace.archetype_slots.playbook_id})
            </div>
            <div className="font-mono text-[11px]">
              Slots: {trace.archetype_slots.slots.map((s) => `${s.widget_id}(${s.size})`).join(', ')}
            </div>
            {trace.archetype_slots.size_downgrades.length > 0 && (
              <div className="text-[#92400E]">
                Downgrades:{' '}
                {trace.archetype_slots.size_downgrades
                  .map((d) => `${d.widget_id}: ${d.from} to ${d.to} (${d.reason})`)
                  .join('; ')}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">
            6. Override Log (A &gt; V &gt; U &gt; Playbook &gt; Learned)
          </h3>
          {trace.override_log.length === 0 ? (
            <div className="text-[12px] text-[#475569]">No overrides fired.</div>
          ) : (
            <ul className="space-y-1.5 text-[12px]">
              {trace.override_log.map((o) => (
                <li key={o.rule_id} className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-2">
                  <div className="font-mono text-[11px] font-semibold text-[#0F62FE]">
                    {o.rule_id} ({o.precedence_resolution})
                  </div>
                  <div className="text-[#0F172A]">{o.description}</div>
                  <div className="font-mono text-[11px] text-[#475569]">
                    {o.before} to {o.after}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 font-mono text-[11px] text-[#475569]">
            Not fired:{' '}
            {['A1', 'A2', 'A3', 'A4', 'A6', 'U2', 'U3', 'U4', 'V5']
              .filter((r) => !trace.override_log.some((o) => o.rule_id === r))
              .join(', ') || 'none'}
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">7. Controls Eligibility</h3>
          <div className="space-y-1 text-[11px]">
            {trace.archetype_slots.slots.slice(0, 6).map((s) => {
              const ctrl = trace.controls[s.widget_id];
              return (
                <div key={s.widget_id} className="flex justify-between gap-2">
                  <span className="font-mono text-[#0F172A]">{s.widget_id}:</span>
                  <span className="text-[#475569] truncate font-mono">
                    eligible=[{ctrl?.eligible.join(', ')}] hidden=[{ctrl?.hidden.join(', ')}]
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">
            8. Validation (8 Invariants): {trace.validation.all_passed ? 'ALL PASS' : 'FAILED'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[12px]">
            {trace.validation.invariants.map((inv) => (
              <div
                key={inv.id}
                className="flex items-start gap-1.5 rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-2"
              >
                {inv.passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#166534] shrink-0 mt-0.5" strokeWidth={1.5} />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-[#991B1B] shrink-0 mt-0.5" strokeWidth={1.5} />
                )}
                <div>
                  <div className="font-medium text-[#0F172A]">
                    {inv.id}: {inv.name}
                  </div>
                  <div className="text-[11px] text-[#475569]">{inv.details}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5">9. Plan Diff</h3>
          <div className="font-mono text-[11px] space-y-0.5 text-[#475569]">
            <div>Added: {trace.diff.added.join(', ') || 'none'}</div>
            <div>Removed: {trace.diff.removed.join(', ') || 'none'}</div>
            <div>Moved: {trace.diff.moved.join(', ') || 'none'}</div>
            <div>Resized: {trace.diff.resized.join(', ') || 'none'}</div>
            <div>Density: {trace.diff.density_changed.join(', ') || 'none'}</div>
          </div>
        </section>

        <section className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3">
          <h3 className="font-semibold text-[#0F172A] mb-1.5 tabular-nums">
            10. Context State (v{trace.context_state.version} | {trace.context_state.hash})
          </h3>
          <div className="space-y-1 text-[11px]">
            {Object.entries(trace.context_state.keys).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2">
                <span className="font-mono text-[#0F172A]">{k}</span>
                <span className="text-[#475569] truncate font-mono">
                  [{v.provenance}
                  {v.stale ? ', STALE' : ''}] {v.summary}
                </span>
              </div>
            ))}
            <div className="pt-1 font-mono text-[11px] text-[#0F62FE]">
              Rules fired: {trace.context_state.propagation_rules_fired.join(', ')}
            </div>
            {investigationContext.cluster.value.refinement_chips.length > 0 && (
              <div className="pt-1 font-mono text-[11px] text-[#0F172A]">
                Auto/Active Cluster Filters [{investigationContext.cluster.provenance}]:{' '}
                {investigationContext.cluster.value.refinement_chips.join(', ')}
              </div>
            )}
            <div className="pt-1 font-mono text-[11px] text-[#475569] tabular-nums">
              User Affinity (A):{' '}
              {Object.keys(contextVector.affinity_weights).length === 0
                ? 'none (all default 0.500)'
                : Object.entries(contextVector.affinity_weights)
                    .map(([wid, val]) => `${wid}=${val.toFixed(3)}`)
                    .join(', ')}
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
};
