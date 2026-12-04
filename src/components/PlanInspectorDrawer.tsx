import React from 'react';
import { useWebMorphStore } from '../store/useWebMorphStore';
import { CloseMark } from './GeometricIcons';

export const PlanInspectorDrawer: React.FC = () => {
  const {
    inspectorOpen,
    trace,
    contextVector,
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
      className="fixed inset-y-0 right-0 z-40 w-full max-w-2xl border-l border-[#141413] bg-[#F6F5F1] text-[#141413] flex flex-col"
    >
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-[#D6D2C8] bg-[#EFECE6] px-4 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[#141413]">
              Plan Inspector: 10-Section Deterministic Trace
            </h2>
            <span
              data-testid="wm-parse-tier-badge"
              className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                trace.header.parse_tier.startsWith('TIER 2')
                  ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                  : 'border-[#1B5E3A] bg-[#F6F5F1] text-[#1B5E3A]'
              }`}
            >
              {trace.header.parse_tier}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#52504A] font-mono tabular-nums">
            {trace.header.trace_id} | {trace.header.compile_time_ms}ms | out:{trace.header.output_hash}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          aria-label="Close Plan Inspector"
          className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] p-1.5 text-[#141413] hover:border-[#141413]"
        >
          <CloseMark className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Inspector Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D6D2C8] bg-[#EFECE6] px-4 py-2.5 text-xs">
        <button
          type="button"
          onClick={replayCompile}
          className="rounded-[2px] border border-[#141413] bg-[#141413] px-2.5 py-1 text-xs font-medium text-[#FAF9F6] hover:bg-[#2A2A27]"
        >
          Replay
        </button>
        <button
          type="button"
          onClick={runDeterminismSelfTest}
          className="rounded-[2px] border border-[#1B5E3A] bg-[#F6F5F1] px-2.5 py-1 text-xs font-semibold text-[#1B5E3A] hover:bg-[#E5E0D5]"
        >
          100x Determinism Self-Test
        </button>
        <button
          type="button"
          onClick={handleExportJson}
          className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#141413] hover:border-[#141413] ml-auto"
        >
          Export JSON
        </button>

        {determinismResult && (
          <div className="w-full rounded-[2px] border border-[#1B5E3A] bg-[#F6F5F1] px-2.5 py-1.5 text-[11px] text-[#1B5E3A] font-mono tabular-nums">
            {determinismResult.runs}x Replay:{' '}
            {determinismResult.allIdentical ? 'PASS (100/100 identical)' : 'DRIFT DETECTED'} |
            hash={determinismResult.hash}
          </div>
        )}

        {/* What-If Override Slider */}
        <div className="w-full flex items-center gap-3 pt-1">
          <label htmlFor="whatif-xdata" className="font-mono text-[11px] text-[#52504A] shrink-0 tabular-nums">
            What-If Urgency (x_data={contextVector.x_data.toFixed(2)}):
          </label>
          <input
            id="whatif-xdata"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={contextVector.x_data}
            onChange={(e) => applyWhatIf({ x_data: Number(e.target.value) })}
            className="w-full accent-[#141413]"
          />
        </div>
      </div>

      {/* 10 Trace Sections */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {/* 1. Header */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">1. Header</h3>
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-[#52504A] tabular-nums">
            <div>Trigger: {trace.header.trigger}</div>
            <div>Verdict: {trace.header.replay_verdict}</div>
            <div>Input Hash: {trace.header.input_hash}</div>
            <div>Output Hash: {trace.header.output_hash}</div>
          </div>
        </section>

        {/* 2. Inputs */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">2. Inputs</h3>
          <div className="space-y-1 text-[11px]">
            <div className="text-[#141413]">
              <span className="text-[#59564F]">Raw Intent:</span> &ldquo;{trace.inputs.raw_intent}&rdquo;
            </div>
            <div className="text-[#141413]">
              <span className="text-[#59564F]">Matched Keywords:</span>{' '}
              {trace.inputs.parsed_intent.matched_keywords.join(', ') || 'none'} (conf{' '}
              <span className="tabular-nums">{trace.inputs.parsed_intent.confidence}</span>)
            </div>
            <div className="font-mono text-[#52504A] tabular-nums">
              Viewport: {trace.inputs.context_vector.viewport} | Intent Urgency:{' '}
              {trace.inputs.context_vector.x_intent} | Data Urgency: {trace.inputs.context_vector.x_data} |
              Effective Urgency: {trace.inputs.context_vector.x} ({trace.inputs.context_vector.urgency_band})
            </div>
          </div>
        </section>

        {/* 3. Constraints */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1">3. Constraints &amp; Gating (G1-G7)</h3>
          <div className="font-mono text-[10px] text-[#59564F] mb-1.5">
            G1:viewport | G2:text_equiv | G3:read_only | G4:missing_data | G5:lock | G6:cond_slot | G7:urgency_a11y_zone
          </div>
          <div className="text-[11px] mb-1.5 text-[#52504A] tabular-nums">
            Columns: <strong className="text-[#141413]">{trace.constraints.columns}</strong> | Max Visible:{' '}
            <strong className="text-[#141413]">{trace.constraints.max_visible}</strong>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(trace.constraints.gate_results)
              .filter(([, g]) => !g.passed)
              .map(([wid, g]) => (
                <span
                  key={wid}
                  className="rounded-[2px] border border-[#A61C1C] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] text-[#A61C1C]"
                >
                  {wid}: {g.codes.join(',')} ({g.reason})
                </span>
              ))}
            {Object.values(trace.constraints.gate_results).every((g) => g.passed) && (
              <span className="text-[#59564F]">No widgets gated out.</span>
            )}
          </div>
        </section>

        {/* 4. Score Table */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">
            4. Score Table (Hover row to highlight widget)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[10px] tabular-nums">
              <thead className="border-b border-[#D6D2C8] text-[#59564F] uppercase tracking-wider">
                <tr>
                  <th className="py-1 pr-2">ID</th>
                  <th className="py-1 pr-2">Role</th>
                  <th className="py-1 pr-2">Base</th>
                  <th className="py-1 pr-2" title="User Affinity (0.20 - 0.80)">Aff (A)</th>
                  <th className="py-1 pr-2">Urg</th>
                  <th className="py-1 pr-2">Pen</th>
                  <th className="py-1 pr-2">Gate</th>
                  <th className="py-1 pr-2">Score</th>
                  <th className="py-1 pr-2">Band</th>
                  <th className="py-1">Counterfactual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D2C8]">
                {trace.score_table.map((row) => (
                  <tr
                    key={row.widget_id}
                    onMouseEnter={() => setHoveredWidgetId(row.widget_id)}
                    onMouseLeave={() => setHoveredWidgetId(null)}
                    className={`cursor-pointer ${
                      hoveredWidgetId === row.widget_id
                        ? 'bg-[#141413] text-[#FAF9F6]'
                        : 'hover:bg-[#E5E0D5] text-[#141413]'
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
                          hoveredWidgetId === row.widget_id
                            ? 'text-[#F6F5F1]'
                            : row.band === 'visible'
                            ? 'text-[#1B5E3A]'
                            : row.band === 'chip'
                            ? 'text-[#9A5B13]'
                            : 'text-[#59564F]'
                        }
                      >
                        {row.band}
                      </span>
                    </td>
                    <td
                      className={`py-1 font-sans truncate max-w-[160px] ${
                        hoveredWidgetId === row.widget_id ? 'text-[#F6F5F1]' : 'text-[#52504A]'
                      }`}
                      title={row.counterfactual}
                    >
                      {row.counterfactual}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Archetype & Slots */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">5. Archetype &amp; Slots</h3>
          <div className="text-[11px] space-y-1 text-[#52504A]">
            <div>
              Chosen: <strong className="text-[#141413]">{trace.archetype_slots.chosen_archetype}</strong> (Playbook{' '}
              {trace.archetype_slots.playbook_id})
            </div>
            <div className="font-mono">
              Slots: {trace.archetype_slots.slots.map((s) => `${s.widget_id}(${s.size})`).join(', ')}
            </div>
            {trace.archetype_slots.size_downgrades.length > 0 && (
              <div className="text-[#9A5B13]">
                Downgrades:{' '}
                {trace.archetype_slots.size_downgrades
                  .map((d) => `${d.widget_id}: ${d.from}->${d.to} (${d.reason})`)
                  .join('; ')}
              </div>
            )}
          </div>
        </section>

        {/* 6. Override Log */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">
            6. Override Log (A &gt; V &gt; U &gt; Playbook &gt; Learned)
          </h3>
          {trace.override_log.length === 0 ? (
            <div className="text-[11px] text-[#59564F]">No overrides fired.</div>
          ) : (
            <ul className="space-y-1.5 text-[11px]">
              {trace.override_log.map((o) => (
                <li key={o.rule_id} className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] p-2">
                  <div className="font-mono font-semibold text-[#9A5B13]">
                    {o.rule_id} ({o.precedence_resolution})
                  </div>
                  <div className="text-[#141413]">{o.description}</div>
                  <div className="font-mono text-[10px] text-[#52504A]">
                    {o.before} -&gt; {o.after}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 font-mono text-[10px] text-[#59564F]">
            Not fired:{' '}
            {['A1', 'A2', 'A3', 'A4', 'U4']
              .filter((r) => !trace.override_log.some((o) => o.rule_id === r))
              .join(', ') || 'none'}
          </div>
        </section>

        {/* 7. Controls */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">7. Controls Eligibility</h3>
          <div className="space-y-1 text-[11px]">
            {trace.archetype_slots.slots.slice(0, 6).map((s) => {
              const ctrl = trace.controls[s.widget_id];
              return (
                <div key={s.widget_id} className="flex justify-between gap-2">
                  <span className="font-mono text-[#141413]">{s.widget_id}:</span>
                  <span className="text-[#52504A] truncate font-mono">
                    eligible=[{ctrl?.eligible.join(', ')}] hidden=[{ctrl?.hidden.join(', ')}]
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* 8. Validation */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">
            8. Validation (8 Invariants) - {trace.validation.all_passed ? 'ALL PASS' : 'FAILED'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {trace.validation.invariants.map((inv) => (
              <div
                key={inv.id}
                className="flex items-start gap-1.5 rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] p-1.5"
              >
                <span
                  className={`font-mono text-[10px] font-semibold shrink-0 mt-0.5 ${
                    inv.passed ? 'text-[#1B5E3A]' : 'text-[#A61C1C]'
                  }`}
                >
                  {inv.passed ? '[OK]' : '[ERR]'}
                </span>
                <div>
                  <div className="font-medium text-[#141413]">
                    {inv.id}: {inv.name}
                  </div>
                  <div className="text-[10px] text-[#52504A]">{inv.details}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 9. Diff */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5">9. Plan Diff</h3>
          <div className="font-mono text-[11px] space-y-0.5 text-[#52504A]">
            <div>Added: {trace.diff.added.join(', ') || 'none'}</div>
            <div>Removed: {trace.diff.removed.join(', ') || 'none'}</div>
            <div>Moved: {trace.diff.moved.join(', ') || 'none'}</div>
            <div>Resized: {trace.diff.resized.join(', ') || 'none'}</div>
            <div>Density: {trace.diff.density_changed.join(', ') || 'none'}</div>
          </div>
        </section>

        {/* 10. Context State */}
        <section className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
          <h3 className="font-mono font-semibold text-[#141413] mb-1.5 tabular-nums">
            10. Context State (v{trace.context_state.version} | {trace.context_state.hash})
          </h3>
          <div className="space-y-1 text-[11px]">
            {Object.entries(trace.context_state.keys).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2">
                <span className="font-mono text-[#141413]">{k}</span>
                <span className="text-[#52504A] truncate font-mono">
                  [{v.provenance}
                  {v.stale ? ', STALE' : ''}] {v.summary}
                </span>
              </div>
            ))}
            <div className="pt-1 font-mono text-[10px] text-[#141413]">
              Rules fired: {trace.context_state.propagation_rules_fired.join(', ')}
            </div>
            <div className="pt-1 font-mono text-[10px] text-[#52504A] tabular-nums">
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
