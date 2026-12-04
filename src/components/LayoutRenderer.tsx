import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { formatInr, getPlayheadSnapshot } from '../data/mockDataset';
import { WIDGET_MAP } from '../data/widgetRegistry';
import { STEPPER_STEPS } from '../engine/playbooks';
import { useWebMorphStore } from '../store/useWebMorphStore';
import type { SlotAssignment } from '../types/webmorph';
import { WidgetRenderer } from './widgets/WidgetRenderer';

export const LayoutRenderer: React.FC = () => {
  const {
    plan,
    trace,
    contextVector,
    investigationContext,
    inspectorOpen,
    parkedTrayOpen,
    selectedTxnId,
    setIntent,
    setActiveStep,
    selectTransaction,
    setParkedTrayOpen,
    exitWorkflow,
  } = useWebMorphStore();

  const [mobileTab, setMobileTab] = useState<'queue' | 'focus' | 'status'>('queue');
  const [secondaryDrawerOpen, setSecondaryDrawerOpen] = useState(false);
  const [appendixOpen, setAppendixOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const snapshot = getPlayheadSnapshot(contextVector.playhead);
  const slots = plan.arrangement.slots;

  const handleExportReportCsv = () => {
    const lines = [
      'Section,Metric,Value',
      `KPI,Success Rate,${snapshot.successRatePct}%`,
      `KPI,Total Transactions,${snapshot.totalTxns}`,
      `KPI,Failed Transactions,${snapshot.failedTxns}`,
      `KPI,GMV (INR),${snapshot.gmvInr}`,
      `Hypothesis,${investigationContext.hypothesis.value.id},"${investigationContext.hypothesis.value.title}"`,
      ...snapshot.gateways.map(
        (g) => `Gateway,${g.name},failRate=${g.failRatePct}% p95=${g.currentLatencyP95Ms}ms`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webmorph-executive-report-${contextVector.playhead.replace(':', '')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyShareLink = () => {
    const url = `${window.location.origin}/?intent=${encodeURIComponent(
      'Weekly summary for the board'
    )}&playhead=${encodeURIComponent(contextVector.playhead)}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url);
    }
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 3000);
  };

  // J / K hotkeys for Playbook B Triage Board
  useEffect(() => {
    if (plan.archetype !== 'triage_board') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'j' || e.key === 'J' || e.key === 'k' || e.key === 'K') {
        const txns = snapshot.transactions.slice(0, 8);
        if (txns.length === 0) return;
        const currIdx = txns.findIndex((t) => t.id === selectedTxnId);
        const nextIdx =
          e.key.toLowerCase() === 'j'
            ? (currIdx + 1) % txns.length
            : (currIdx - 1 + txns.length) % txns.length;
        selectTransaction(txns[nextIdx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [plan.archetype, selectedTxnId, snapshot.transactions, selectTransaction]);

  const containerWidthClass =
    contextVector.viewport === 'mobile'
      ? 'max-w-[430px] border-x border-[#D6D2C8] bg-[#F6F5F1] p-3 pb-24'
      : contextVector.viewport === 'tablet'
      ? 'max-w-[860px] border-x border-[#D6D2C8] bg-[#F6F5F1] p-4'
      : 'max-w-[1600px] px-4';

  const renderSlot = (slot: SlotAssignment) => (
    <WidgetRenderer
      key={slot.widget_id}
      widgetId={slot.widget_id}
      size={slot.size}
      density={slot.density}
      score={slot.score}
      isPrimary={slot.is_primary}
    />
  );

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={`mx-auto my-4 ${containerWidthClass} ${
        contextVector.high_contrast ? 'high-contrast' : ''
      }`}
    >
      {/* Always-visible 1-line Summary (technical hashes shown only when Inspector is open) */}
      <div
        data-testid="wm-summary-strip"
        className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] px-3 py-1.5 text-[11px] text-[#52504A] tabular-nums"
      >
        <span>
          Active View:{' '}
          <strong className="text-[#141413]">
            {plan.playbook_id === 'A'
              ? 'Guided Investigation'
              : plan.playbook_id === 'B'
              ? 'Incident Triage Board'
              : plan.playbook_id === 'C'
              ? 'Executive Summary Report'
              : 'Default Operations Dashboard'}
          </strong>{' '}
          - {slots.length} active, {plan.arrangement.parked.length} hidden
        </span>
        {inspectorOpen ? (
          <span className="font-mono">
            {trace.validation.all_passed ? '8/8 INV PASS' : 'INV FAIL'} | HASH:{trace.header.output_hash} |{' '}
            {trace.header.parse_tier.split(':')[0]}
          </span>
        ) : (
          <span>Viewport: {contextVector.viewport}</span>
        )}
      </div>

      {/* G4 Missing Data Role Placeholders */}
      {plan.arrangement.missing_role_placeholders &&
        plan.arrangement.missing_role_placeholders.length > 0 && (
          <div
            data-testid="wm-g4-placeholder"
            className="mb-3 space-y-1 rounded-[2px] border border-[#9A5B13] bg-[#EFECE6] p-3 text-xs text-[#9A5B13]"
          >
            {plan.arrangement.missing_role_placeholders.map((p) => (
              <div key={p.role}>Unavailable Section: {p.message}</div>
            ))}
          </div>
        )}

      {/* Ambiguous Intent Chooser */}
      {plan.is_ambiguous && (
        <div className="mb-4 rounded-[2px] border border-[#141413] bg-[#EFECE6] p-4">
          <div className="text-xs font-semibold text-[#141413]">
            Did you mean...? Choose a workflow to reconfigure the workspace:
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {plan.ambiguous_options.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setIntent(opt.intent, 'ambiguous_chooser')}
                className="rounded-[2px] border border-[#141413] bg-[#F6F5F1] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-[#F6F5F1]"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Urgency Banner for Read-Only Executive Report */}
      {plan.navigation.urgency_banner && (
        <div
          role="alert"
          className="mb-4 rounded-[2px] border border-[#A61C1C] bg-[#EFECE6] px-3.5 py-2.5 text-xs font-medium text-[#A61C1C]"
        >
          Active Incident Notice: High-severity operational incident in progress. Executive Report layout remains read-only.
        </div>
      )}

      {/* 1. Screen Reader Linear Stack (A2) */}
      {plan.archetype === 'linear_a11y' && (
        <div className="space-y-4">
          <div className="rounded-[2px] border border-[#141413] bg-[#EFECE6] px-3 py-2 text-xs text-[#141413]">
            <strong className="text-[#141413]">Screen Reader Linear Mode:</strong>{' '}
            {plan.aria_announcement}
          </div>
          <div className="space-y-3">{slots.map(renderSlot)}</div>
        </div>
      )}

      {/* 2. Playbook A: Investigate Stepper */}
      {plan.archetype === 'stepper' && (
        <div className="space-y-4">
          {/* Stepper Header */}
          <div className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {STEPPER_STEPS.map((st, idx) => {
                  const active = contextVector.active_step === idx;
                  const done = contextVector.active_step > idx;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStep(idx, idx > 1 && contextVector.active_step < 1)}
                      className={`flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-xs font-medium ${
                        active
                          ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                          : done
                          ? 'border-[#1B5E3A] bg-[#F6F5F1] text-[#1B5E3A]'
                          : 'border-[#D6D2C8] bg-[#F6F5F1] text-[#52504A] hover:text-[#141413]'
                      }`}
                    >
                      <span className="font-mono tabular-nums">{idx + 1}.</span>
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                {plan.navigation.switch_to_incident_chip && (
                  <button
                    type="button"
                    onClick={() => setIntent('Monitor during the incident', 'u2_switch_incident')}
                    className="rounded-[2px] border border-[#9A5B13] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#9A5B13] hover:bg-[#E5E0D5]"
                  >
                    Switch to incident mode
                  </button>
                )}
                <button
                  type="button"
                  onClick={exitWorkflow}
                  className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#52504A] hover:border-[#141413] hover:text-[#141413]"
                >
                  Exit investigation
                </button>
                {contextVector.active_step === 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveStep(2, true)}
                    className="rounded-[2px] border border-[#9A5B13] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#9A5B13] hover:bg-[#E5E0D5]"
                  >
                    Skip Diagnose -&gt;
                  </button>
                )}
                {contextVector.active_step < 3 && (
                  <button
                    type="button"
                    onClick={() => setActiveStep(contextVector.active_step + 1, false)}
                    className="rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1 text-xs font-medium text-[#F6F5F1] hover:bg-[#2A2A27]"
                  >
                    Next Step -&gt;
                  </button>
                )}
              </div>
            </div>

            {/* Persistent Context Rail */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#D6D2C8] pt-2.5 text-[11px]">
              <span className="text-[#59564F] font-semibold">Context:</span>
              <span className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 text-[#141413] tabular-nums">
                Window: {investigationContext.time_window.value.label}
              </span>
              <span className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 text-[#141413]">
                Scope: {investigationContext.cluster.value.label}
              </span>
              <span className="rounded-[2px] border border-[#1B5E3A] bg-[#F6F5F1] px-2 py-0.5 text-[#1B5E3A]">
                Diagnosis: {investigationContext.hypothesis.value.title}
              </span>
            </div>

            {/* K4 Inherited Values Banner */}
            {(investigationContext.cluster.provenance === 'default' ||
              investigationContext.step2_skipped) && (
              <div
                data-testid="wm-k4-banner"
                className="mt-2 rounded-[2px] border border-[#9A5B13] bg-[#F6F5F1] px-2.5 py-1.5 text-[11px] text-[#9A5B13]"
              >
                Inherited Context: {investigationContext.cluster.value.label} ({investigationContext.cluster.provenance})
                {' · '}
                {investigationContext.hypothesis.provenance === 'auto' ? 'Auto-diagnosed' : 'Pinned'}{' '}
                {investigationContext.hypothesis.value.title}
                {investigationContext.step2_skipped ? ' (Unconfirmed)' : ''}
              </div>
            )}
          </div>

          {/* Stepper Slots */}
          {contextVector.viewport === 'mobile' ? (
            <div className="space-y-3">
              {slots.slice(0, 1).map(renderSlot)}
              <button
                type="button"
                onClick={() => setSecondaryDrawerOpen(!secondaryDrawerOpen)}
                className="w-full rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] py-2 text-xs font-medium text-[#141413] hover:bg-[#E5E0D5]"
              >
                {secondaryDrawerOpen ? 'Hide Step Context Drawer' : 'Open Secondary Context Drawer'}
              </button>
              {secondaryDrawerOpen && (
                <div className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3 text-xs text-[#141413]">
                  Mobile 4-col mode: 1 primary widget per screen. Cluster:{' '}
                  {investigationContext.cluster.value.label}.
                </div>
              )}
              {/* Mobile Bottom Nav */}
              <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-between border-t border-[#141413] bg-[#EFECE6] px-4 py-2.5">
                <button
                  type="button"
                  disabled={contextVector.active_step === 0}
                  onClick={() => setActiveStep(contextVector.active_step - 1)}
                  className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-3 py-1.5 text-xs font-medium text-[#141413] disabled:opacity-40"
                >
                  &lt;- Prev
                </button>
                <span className="font-mono text-xs font-semibold text-[#141413] tabular-nums">
                  Step {contextVector.active_step + 1} / 4: {STEPPER_STEPS[contextVector.active_step]?.label}
                </span>
                <button
                  type="button"
                  disabled={contextVector.active_step === 3}
                  onClick={() => setActiveStep(contextVector.active_step + 1)}
                  className="rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1.5 text-xs font-medium text-[#FAF9F6] disabled:opacity-40"
                >
                  Next -&gt;
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-12 gap-3">
              {slots.map((slot) => (
                <div
                  key={slot.widget_id}
                  style={{
                    gridColumn: `span ${Math.min(slot.col_span, 12)} / span ${Math.min(
                      slot.col_span,
                      12
                    )}`,
                  }}
                  className={contextVector.viewport === 'tablet' ? 'col-span-12 md:col-span-6' : ''}
                >
                  {renderSlot(slot)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Playbook B: Monitor Incident (Triage Board) */}
      {plan.archetype === 'triage_board' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#A61C1C] bg-[#EFECE6] px-3 py-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#141413]">
              <span className="text-[#A61C1C]">Incident Command</span>
              {snapshot.incidentId && (
                <span className="rounded-[2px] bg-[#A61C1C] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F6F5F1] tabular-nums">
                  {snapshot.incidentId} OPEN
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#52504A]">
              <span>
                Hotkeys: <kbd className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-1.5 py-0.5">J</kbd> /{' '}
                <kbd className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-1.5 py-0.5">K</kbd> navigate queue
              </span>
              <button
                type="button"
                onClick={exitWorkflow}
                className="rounded-[2px] border border-[#141413] bg-[#F6F5F1] px-2 py-0.5 font-sans text-xs font-medium text-[#141413] hover:bg-[#E5E0D5]"
              >
                Stand down
              </button>
            </div>
          </div>

          {contextVector.viewport === 'mobile' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 border border-[#D6D2C8] bg-[#EFECE6] text-xs">
                {(['queue', 'focus', 'status'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setMobileTab(tab)}
                    className={`py-1.5 font-medium capitalize border-r last:border-r-0 border-[#D6D2C8] ${
                      mobileTab === tab ? 'bg-[#141413] text-[#F6F5F1]' : 'text-[#52504A]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {slots
                  .filter((s) =>
                    mobileTab === 'queue'
                      ? s.zone === 'Z2'
                      : mobileTab === 'focus'
                      ? s.zone === 'Z3'
                      : s.zone === 'Z1'
                  )
                  .map(renderSlot)}
              </div>
              <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#141413] bg-[#EFECE6] p-3">
                {slots.filter((s) => s.zone === 'Z4').slice(0, 1).map(renderSlot)}
              </div>
            </div>
          ) : (
            <>
              {/* Z1 Status Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {slots.filter((s) => s.zone === 'Z1').map(renderSlot)}
              </div>

              {/* Z2 (3 cols) + Z3 (6 cols) + Z4 Sticky Act Rail (3 cols) */}
              <div className="grid grid-cols-12 gap-3 items-start">
                <div className="col-span-12 lg:col-span-3 space-y-3">
                  {slots.filter((s) => s.zone === 'Z2').map(renderSlot)}
                </div>
                <div className="col-span-12 lg:col-span-6 space-y-3">
                  {slots.filter((s) => s.zone === 'Z3').map(renderSlot)}
                </div>
                <div className="col-span-12 lg:col-span-3 space-y-3 lg:sticky lg:top-28">
                  {slots.filter((s) => s.zone === 'Z4').map(renderSlot)}
                </div>
              </div>

              {/* Z5 Optional Ticker */}
              {slots.some((s) => s.zone === 'Z5') && (
                <div>{slots.filter((s) => s.zone === 'Z5').map(renderSlot)}</div>
              )}
            </>
          )}
        </div>
      )}

      {/* 4. Playbook C: Executive Report (Summary-First, Read-Only) */}
      {plan.archetype === 'executive_report' && (
        <div className="space-y-5">
          {/* Sticky TOC + Export Bar */}
          <nav
            aria-label="Executive Report Sections"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] px-3.5 py-2 text-xs"
          >
            <div className="font-semibold text-[#1B5E3A]">
              Read-Only Executive Summary (Mutating Controls Disabled)
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[#52504A]">
              <a href="#sec-1" className="hover:text-[#141413]">1. Headline KPIs</a>
              <a href="#sec-2" className="hover:text-[#141413]">2. Key Takeaways</a>
              <a href="#sec-3" className="hover:text-[#141413]">3. Performance</a>
              <a href="#sec-4" className="hover:text-[#141413]">4. Risk &amp; Exceptions</a>
              <a href="#sec-5" className="hover:text-[#141413]">5. Appendix</a>
            </div>
            <div data-testid="wm-print-hide" className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] text-[#141413] hover:border-[#141413]"
              >
                Print / PDF
              </button>
              <button
                type="button"
                onClick={handleExportReportCsv}
                className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] text-[#141413] hover:border-[#141413]"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="rounded-[2px] border border-[#141413] bg-[#141413] px-2 py-0.5 font-mono text-[11px] text-[#F6F5F1] hover:bg-[#2A2A27]"
              >
                {shareCopied ? '[OK] Share Link Copied' : 'Copy Share Link'}
              </button>
            </div>
          </nav>

          {/* Sec 1: Headline KPIs */}
          <section id="sec-1" className="space-y-2">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#52504A]">
              1. Headline KPIs
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {slots.filter((s) => s.zone === 'sec-1').map(renderSlot)}
            </div>
          </section>

          {/* Sec 2: Key Takeaways Strip */}
          <section
            id="sec-2"
            className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-4 space-y-2"
          >
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#52504A]">
              2. Key Takeaways (Deterministic Template)
            </h2>
            <ul className="space-y-1.5 text-sm text-[#141413] list-disc pl-5 leading-relaxed">
              <li>
                Daily GMV reached <strong className="tabular-nums">{formatInr(snapshot.gmvInr)}</strong> across{' '}
                <span className="tabular-nums">{snapshot.totalTxns.toLocaleString('en-IN')}</span> transactions with{' '}
                <strong className="tabular-nums">{snapshot.successRatePct}%</strong> authorization success (baseline{' '}
                <span className="tabular-nums">{(100 - snapshot.baselineFailRatePct).toFixed(1)}%</span>).
              </li>
              <li>
                Primary operational driver:{' '}
                <strong>{investigationContext.hypothesis.value.label.replace('—', '-')}</strong>:{' '}
                {investigationContext.hypothesis.value.title}.
              </li>
              <li>
                Settlement note: BlueArc batch <strong>STL-882</strong> (<span className="tabular-nums">₹3.20 Cr</span>) is delayed +2h;{' '}
                <span className="tabular-nums">26</span> chargebacks and <span className="tabular-nums">12</span> fraud alerts remain queued.
              </li>
            </ul>
          </section>

          {/* Sec 3: Performance */}
          <section id="sec-3" className="space-y-2">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#52504A]">
              3. Performance
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {slots
                .filter((s) => s.zone === 'sec-3')
                .map((slot) => (
                  <div
                    key={slot.widget_id}
                    className={slot.size === 'L' ? 'lg:col-span-8' : 'lg:col-span-4'}
                  >
                    {renderSlot(slot)}
                  </div>
                ))}
            </div>
          </section>

          {/* Sec 4: Risk & Exceptions */}
          <section id="sec-4" className="space-y-2">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#52504A]">
              4. Risk &amp; Exceptions (Top 5 Rows)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {slots.filter((s) => s.zone === 'sec-4').map(renderSlot)}
            </div>
          </section>

          {/* Sec 5: Collapsed Appendix */}
          <section id="sec-5" className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3.5">
            <button
              type="button"
              onClick={() => setAppendixOpen(!appendixOpen)}
              className="flex w-full items-center justify-between text-xs font-semibold text-[#141413]"
            >
              <span>
                5. Appendix ({plan.arrangement.collapsed_chips.length} collapsed widgets)
              </span>
              {appendixOpen ? <ChevronUp className="h-4 w-4" strokeWidth={1.5} /> : <ChevronDown className="h-4 w-4" strokeWidth={1.5} />}
            </button>
            {appendixOpen && (
              <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                {plan.arrangement.collapsed_chips.map(renderSlot)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 5. Default 20-Widget Dashboard Grid */}
      {plan.archetype === 'default_grid' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between font-mono text-xs text-[#52504A]">
            <span className="tabular-nums">Default 20-Widget Operations Dashboard ({slots.length} active)</span>
            <span>Enter an intent above to morph the layout</span>
          </div>
          <div
            className={`grid gap-3 ${
              contextVector.viewport === 'mobile'
                ? 'grid-cols-1'
                : contextVector.viewport === 'tablet'
                ? 'grid-cols-2'
                : 'grid-cols-4'
            }`}
          >
            {slots.map(renderSlot)}
          </div>
        </div>
      )}

      {/* Collapsible Parked Tray (Reversible Morphing) */}
      <section className="mt-5 rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6]">
        <button
          type="button"
          onClick={() => setParkedTrayOpen(!parkedTrayOpen)}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-[#141413]"
        >
          <span className="tabular-nums">
            Hidden Widgets ({plan.arrangement.parked.length} available to restore)
          </span>
          {parkedTrayOpen ? <ChevronUp className="h-4 w-4" strokeWidth={1.5} /> : <ChevronDown className="h-4 w-4" strokeWidth={1.5} />}
        </button>

        {parkedTrayOpen && (
          <div className="border-t border-[#D6D2C8] p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {plan.arrangement.parked.map((p) => {
              const meta = WIDGET_MAP[p.widget_id];
              return (
                <div
                  key={p.widget_id}
                  className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-[#141413]">
                    <span>
                      {inspectorOpen ? `${p.widget_id}: ` : ''}
                      {meta?.name}
                    </span>
                    {inspectorOpen && (
                      <span className="font-mono text-[#52504A] tabular-nums">{p.score.toFixed(1)}</span>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-[#52504A]">{p.counterfactual}</div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
