import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Lock,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { formatInr, getPlayheadSnapshot } from '../data/mockDataset';
import { WIDGET_MAP } from '../data/widgetRegistry';
import { STEPPER_STEPS } from '../engine/playbooks';
import { useWebMorphStore } from '../store/useWebMorphStore';
import type { HypothesisId, SlotAssignment } from '../types/webmorph';
import { WidgetRenderer } from './widgets/WidgetRenderer';

const HYPOTHESIS_PLAIN_NAMES: Record<HypothesisId, string> = {
  H1: 'Gateway degradation',
  H2: 'Release regression',
  H3: 'Issuer outage',
  H4: 'Risk rule over-blocking',
  H5: 'Merchant integration error',
};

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
    setLayoutLocked,
    selectTransaction,
    setParkedTrayOpen,
    setInspectorOpen,
    clearClusterFilters,
    exitWorkflow,
  } = useWebMorphStore();

  const [mobileTab, setMobileTab] = useState<'queue' | 'focus' | 'status'>('queue');
  const [secondaryDrawerOpen, setSecondaryDrawerOpen] = useState(false);
  const [appendixOpen, setAppendixOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const [stepDirection, setStepDirection] = useState(1);
  const goToStep = (nextStep: number, skipped = false) => {
    setStepDirection(nextStep >= contextVector.active_step ? 1 : -1);
    setActiveStep(nextStep, skipped);
  };

  const snapshot = getPlayheadSnapshot(contextVector.playhead);
  const slots = plan.arrangement.slots;

  const handleExportReportCsv = () => {
    const lines = [
      'Section,Metric,Value',
      `KPI,Success Rate,${snapshot.successRatePct}%`,
      `KPI,Total Transactions,${snapshot.totalTxns}`,
      `KPI,Failed Transactions,${snapshot.failedTxns}`,
      `KPI,GMV (INR),${snapshot.gmvInr}`,
      `Diagnosis,${HYPOTHESIS_PLAIN_NAMES[investigationContext.hypothesis.value.id]},"${investigationContext.hypothesis.value.title}"`,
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
      ? 'max-w-[430px] border-x border-[#E3E6EB] bg-[#F5F6F8] p-3 pb-24'
      : contextVector.viewport === 'tablet'
      ? 'max-w-[860px] border-x border-[#E3E6EB] bg-[#F5F6F8] p-4'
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

  const urgencyLabel =
    contextVector.urgency_band.charAt(0).toUpperCase() + contextVector.urgency_band.slice(1);

  const stepTransition = contextVector.reduced_motion
    ? { duration: 0.1 }
    : { duration: 0.22, ease: [0.2, 0, 0, 1] as const };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={`mx-auto my-5 ${containerWidthClass} ${
        contextVector.high_contrast ? 'high-contrast' : ''
      }`}
    >
      {/* "Why this layout" strip after a morph */}
      {plan.playbook_id !== 'DEFAULT' && (
        <div
          data-testid="wm-summary-strip"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] px-4 py-2.5 text-[13px] text-[#475569]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#0F172A]">Why this layout:</span>
            <span className="rounded-full border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-0.5 text-[12px] text-[#0F172A]">
              Intent: {trace.inputs.raw_intent || 'Active workflow'}
            </span>
            <span className="rounded-full border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-0.5 text-[12px] text-[#0F172A]">
              Urgency: {urgencyLabel}
            </span>
            {trace.diff.added.length > 0 && (
              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[12px] text-[#166534] tabular-nums">
                Added: {trace.diff.added.length}
              </span>
            )}
            {trace.diff.removed.length > 0 && (
              <span className="rounded-full bg-[#F0F2F5] px-2.5 py-0.5 text-[12px] text-[#475569] tabular-nums">
                Parked: {trace.diff.removed.length}
              </span>
            )}
            {trace.diff.resized.length > 0 && (
              <span className="rounded-full bg-[#F0F2F5] px-2.5 py-0.5 text-[12px] text-[#475569] tabular-nums">
                Resized: {trace.diff.resized.length}
              </span>
            )}
            {trace.diff.density_changed.length > 0 && (
              <span className="rounded-full bg-[#F0F2F5] px-2.5 py-0.5 text-[12px] text-[#475569] tabular-nums">
                Density adjusted: {trace.diff.density_changed.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            className="text-[12px] font-medium text-[#0F62FE] hover:underline underline-offset-2"
          >
            Why This Layout?
          </button>
        </div>
      )}

      {/* Missing Data Role Placeholders */}
      {plan.arrangement.missing_role_placeholders &&
        plan.arrangement.missing_role_placeholders.length > 0 && (
          <div
            data-testid="wm-g4-placeholder"
            className="mb-4 space-y-1 rounded-[8px] border border-[#FDE68A] bg-[#FEF3C7] p-3.5 text-[13px] text-[#92400E]"
          >
            {plan.arrangement.missing_role_placeholders.map((p) => (
              <div key={p.role}>Role unavailable: data missing for {p.role}</div>
            ))}
          </div>
        )}

      {/* Ambiguous Intent Chooser */}
      {plan.is_ambiguous && (
        <div className="mb-4 rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-4">
          <div className="text-[14px] font-semibold text-[#0F172A]">
            Did you mean one of these workflows?
          </div>
          <p className="mt-1 text-[13px] text-[#475569]">
            Choose a workflow below to restructure the console around your task.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {plan.ambiguous_options.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setIntent(opt.intent, 'ambiguous_chooser')}
                className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-3 py-1.5 text-[13px] font-medium text-[#0F172A] hover:border-[#0F62FE] hover:bg-[#FFFFFF]"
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
          className="mb-4 flex items-center gap-2.5 rounded-[8px] border border-[#FECACA] bg-[#FEE2E2] px-4 py-3 text-[13px] font-medium text-[#991B1B]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>
            Active critical incident in progress. This executive report remains read-only.
          </span>
        </div>
      )}

      {/* 1. Screen Reader Linear Stack (A2) */}
      {plan.archetype === 'linear_a11y' && (
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] px-4 py-3 text-[13px] text-[#0F172A]">
            <strong className="font-semibold">Screen reader linear mode:</strong>{' '}
            {plan.aria_announcement}
          </div>
          <div className="space-y-3">{slots.map(renderSlot)}</div>
        </div>
      )}

      {/* 2. Playbook A: Investigate Stepper */}
      {plan.archetype === 'stepper' && (
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {STEPPER_STEPS.map((st, idx) => {
                  const active = contextVector.active_step === idx;
                  const done = contextVector.active_step > idx;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => goToStep(idx, idx > 1 && contextVector.active_step < 1)}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                        active
                          ? 'border-[#0F62FE] bg-[#0F62FE] text-[#FFFFFF]'
                          : done
                          ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]'
                          : 'border-[#E3E6EB] bg-[#F5F6F8] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="tabular-nums">{idx + 1}.</span>
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {plan.navigation.switch_to_incident_chip && (
                  <button
                    type="button"
                    onClick={() => setIntent('Monitor during the incident', 'u2_switch_incident')}
                    className="rounded-[4px] border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1.5 text-[13px] font-medium text-[#92400E]"
                  >
                    Switch to incident mode
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLayoutLocked(!contextVector.layout_locked)}
                  aria-pressed={contextVector.layout_locked}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[12px] font-medium ${
                    contextVector.layout_locked
                      ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]'
                      : 'border-[#E3E6EB] bg-[#FFFFFF] text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {contextVector.layout_locked ? (
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  <span>{contextVector.layout_locked ? 'Layout locked' : 'Lock layout'}</span>
                </button>
                <button
                  type="button"
                  onClick={exitWorkflow}
                  className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-1.5 text-[13px] font-medium text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
                >
                  Exit investigation
                </button>
                {contextVector.active_step === 1 && (
                  <button
                    type="button"
                    onClick={() => goToStep(2, true)}
                    className="rounded-[4px] border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1.5 text-[13px] font-medium text-[#92400E]"
                  >
                    Skip diagnosis
                  </button>
                )}
                {contextVector.active_step < 3 && (
                  <button
                    type="button"
                    onClick={() => goToStep(contextVector.active_step + 1, false)}
                    className="inline-flex items-center gap-1 rounded-[4px] bg-[#0F62FE] px-3.5 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
                  >
                    <span>Next step</span>
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            </div>

            {/* Context Rail */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E3E6EB] pt-3 text-[12px]">
              <span className="font-medium text-[#475569]">Context:</span>
              <span className="rounded-full border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-0.5 text-[#0F172A] tabular-nums">
                Window: {investigationContext.time_window.value.label}
              </span>
              <span className="rounded-full border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-0.5 text-[#0F172A]">
                Scope: {investigationContext.cluster.value.label}
              </span>
              <span className="rounded-full border border-[#BBF7D0] bg-[#DCFCE7] px-2.5 py-0.5 text-[#166534]">
                Diagnosis: {HYPOTHESIS_PLAIN_NAMES[investigationContext.hypothesis.value.id]}
              </span>
              {investigationContext.cluster.value.refinement_chips.map((chip) => (
                <span
                  key={chip}
                  data-testid="wm-context-filter-chip"
                  className="rounded-full border border-[#0F62FE]/30 bg-[#0F62FE]/10 px-2.5 py-0.5 font-medium text-[#0F62FE]"
                >
                  Filter: {chip}
                </span>
              ))}
              {investigationContext.cluster.provenance !== 'default' && (
                <button
                  type="button"
                  onClick={clearClusterFilters}
                  className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#475569] hover:text-[#0F172A]"
                >
                  Clear filters
                </button>
              )}
            </div>

            {/* Inherited Values Banner */}
            {(investigationContext.cluster.provenance === 'default' ||
              investigationContext.step2_skipped) && (
              <div
                data-testid="wm-k4-banner"
                className="mt-2.5 rounded-[4px] border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-[12px] text-[#92400E]"
              >
                Inherited context: {investigationContext.cluster.value.label} (default scope),{' '}
                {HYPOTHESIS_PLAIN_NAMES[investigationContext.hypothesis.value.id]} (
                {investigationContext.step2_skipped ? 'unconfirmed auto-diagnosis' : 'auto-diagnosed'})
              </div>
            )}
          </div>

          {/* Stepper Slots with Direction-Aware Slide */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`step-${contextVector.active_step}-${contextVector.viewport}`}
              initial={
                contextVector.reduced_motion
                  ? { opacity: 0 }
                  : { opacity: 0, x: stepDirection * 18 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                contextVector.reduced_motion
                  ? { opacity: 0 }
                  : { opacity: 0, x: -stepDirection * 18 }
              }
              transition={stepTransition}
            >
              {contextVector.viewport === 'mobile' ? (
                <div className="space-y-3">
                  {slots.slice(0, 1).map(renderSlot)}
                  <button
                    type="button"
                    onClick={() => setSecondaryDrawerOpen(!secondaryDrawerOpen)}
                    className="w-full rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
                  >
                    {secondaryDrawerOpen ? 'Hide context summary' : 'Show context summary'}
                  </button>
                  {secondaryDrawerOpen && (
                    <div className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-3 text-[13px] text-[#475569]">
                      Scope: {investigationContext.cluster.value.label}.
                    </div>
                  )}
                  <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-between border-t border-[#E3E6EB] bg-[#FFFFFF] px-4 py-2.5">
                    <button
                      type="button"
                      disabled={contextVector.active_step === 0}
                      onClick={() => goToStep(contextVector.active_step - 1)}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-1.5 text-[13px] font-medium text-[#0F172A] disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                      <span>Previous</span>
                    </button>
                    <span className="text-[13px] font-semibold text-[#0F172A] tabular-nums">
                      Step {contextVector.active_step + 1} of 4: {STEPPER_STEPS[contextVector.active_step]?.label}
                    </span>
                    <button
                      type="button"
                      disabled={contextVector.active_step === 3}
                      onClick={() => goToStep(contextVector.active_step + 1)}
                      className="inline-flex items-center gap-1 rounded-[4px] bg-[#0F62FE] px-3 py-1.5 text-[13px] font-medium text-[#FFFFFF] disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  {slots.map((slot) => {
                    const span = Math.min(slot.col_span, 12);
                    const mdSpanClass =
                      contextVector.viewport === 'tablet'
                        ? 'md:col-span-6'
                        : span === 12
                        ? 'md:col-span-12'
                        : span >= 8
                        ? 'md:col-span-8'
                        : span >= 6
                        ? 'md:col-span-6'
                        : 'md:col-span-4';
                    return (
                      <div key={slot.widget_id} className={`col-span-1 ${mdSpanClass}`}>
                        {renderSlot(slot)}
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* 3. Playbook B: Monitor Incident (Triage Board) */}
      {plan.archetype === 'triage_board' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#FECACA] bg-[#FFFFFF] px-4 py-2.5 text-[13px]">
            <div className="flex items-center gap-2.5 font-semibold text-[#0F172A]">
              <span className="text-[#991B1B]">Incident command</span>
              {snapshot.incidentId && (
                <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[12px] font-semibold text-[#991B1B] tabular-nums">
                  {snapshot.incidentId} open
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#475569]">
              <span>
                Shortcuts: <kbd className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-1.5 py-0.5">J</kbd> /{' '}
                <kbd className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-1.5 py-0.5">K</kbd> navigate queue
              </span>
              <button
                type="button"
                onClick={() => setLayoutLocked(!contextVector.layout_locked)}
                aria-pressed={contextVector.layout_locked}
                className={`inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 text-[12px] font-medium ${
                  contextVector.layout_locked
                    ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]'
                    : 'border-[#E3E6EB] bg-[#FFFFFF] text-[#475569]'
                }`}
              >
                {contextVector.layout_locked ? (
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Unlock className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <span>{contextVector.layout_locked ? 'Locked' : 'Lock'}</span>
              </button>
              <button
                type="button"
                onClick={exitWorkflow}
                className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-1 text-[12px] font-medium text-[#0F172A] hover:bg-[#E3E6EB]"
              >
                Stand down
              </button>
            </div>
          </div>

          {contextVector.viewport === 'mobile' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] p-0.5 text-[13px]">
                {(['queue', 'focus', 'status'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setMobileTab(tab)}
                    className={`rounded-[4px] py-1.5 font-medium capitalize ${
                      mobileTab === tab ? 'bg-[#0F62FE] text-[#FFFFFF]' : 'text-[#475569]'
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
              <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#E3E6EB] bg-[#FFFFFF] p-3">
                {slots.filter((s) => s.zone === 'Z4').slice(0, 1).map(renderSlot)}
              </div>
            </div>
          ) : (
            <>
              {/* Z1 Status Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
                {slots.filter((s) => s.zone === 'Z1').map(renderSlot)}
              </div>

              {/* Z2 (3 cols) + Z3 (6 cols) + Z4 Sticky Act Rail (3 cols) */}
              <div className="grid grid-cols-12 gap-4 items-start">
                <div className="col-span-12 lg:col-span-3 space-y-4">
                  {slots.filter((s) => s.zone === 'Z2').map(renderSlot)}
                </div>
                <div className="col-span-12 lg:col-span-6 space-y-4">
                  {slots.filter((s) => s.zone === 'Z3').map(renderSlot)}
                </div>
                <div className="col-span-12 lg:col-span-3 space-y-4 lg:sticky lg:top-20">
                  {slots.filter((s) => s.zone === 'Z4').map(renderSlot)}
                </div>
              </div>

              {slots.some((s) => s.zone === 'Z5') && (
                <div>{slots.filter((s) => s.zone === 'Z5').map(renderSlot)}</div>
              )}
            </>
          )}
        </div>
      )}

      {/* 4. Playbook C: Executive Report (Summary-First, Read-Only) */}
      {plan.archetype === 'executive_report' && (
        <div className="space-y-6">
          <nav
            aria-label="Executive report sections"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] px-4 py-2.5 text-[13px]"
          >
            <div className="inline-flex items-center gap-2 font-medium text-[#166534]">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
              <span>Read-only executive summary</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[#475569]">
              <a href="#sec-1" className="hover:text-[#0F172A]">Headline KPIs</a>
              <a href="#sec-2" className="hover:text-[#0F172A]">Key takeaways</a>
              <a href="#sec-3" className="hover:text-[#0F172A]">Performance</a>
              <a href="#sec-4" className="hover:text-[#0F172A]">Risk and exceptions</a>
              <a href="#sec-5" className="hover:text-[#0F172A]">Appendix</a>
            </div>
            <div data-testid="wm-print-hide" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
              >
                Print / PDF
              </button>
              <button
                type="button"
                onClick={handleExportReportCsv}
                className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="rounded-[4px] bg-[#0F62FE] px-2.5 py-1 text-[12px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
              >
                {shareCopied ? 'Share link copied' : 'Copy share link'}
              </button>
            </div>
          </nav>

          <section id="sec-1" className="space-y-2.5">
            <h2 className="text-[20px] font-semibold text-[#0F172A]">Headline KPIs</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              {slots.filter((s) => s.zone === 'sec-1').map(renderSlot)}
            </div>
          </section>

          <section
            id="sec-2"
            className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-5 space-y-3"
          >
            <h2 className="text-[20px] font-semibold text-[#0F172A]">Key takeaways</h2>
            <ul className="space-y-2 text-[14px] text-[#0F172A] leading-relaxed max-w-[68ch]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#166534] mt-1" strokeWidth={1.5} />
                <span>
                  Daily GMV reached <strong className="tabular-nums">{formatInr(snapshot.gmvInr)}</strong> across{' '}
                  <span className="tabular-nums">{snapshot.totalTxns.toLocaleString('en-IN')}</span> transactions with{' '}
                  <strong className="tabular-nums">{snapshot.successRatePct}%</strong> authorization success (baseline{' '}
                  <span className="tabular-nums">{(100 - snapshot.baselineFailRatePct).toFixed(1)}%</span>).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#166534] mt-1" strokeWidth={1.5} />
                <span>
                  Primary operational driver:{' '}
                  <strong>{HYPOTHESIS_PLAIN_NAMES[investigationContext.hypothesis.value.id]}</strong> —{' '}
                  {investigationContext.hypothesis.value.title}.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#92400E] mt-1" strokeWidth={1.5} />
                <span>
                  BlueArc settlement batch is delayed by 2 hours (<span className="tabular-nums">₹3.20 Cr</span>);{' '}
                  <span className="tabular-nums">26</span> chargebacks and <span className="tabular-nums">12</span> fraud alerts remain queued.
                </span>
              </li>
            </ul>
          </section>

          <section id="sec-3" className="space-y-2.5">
            <h2 className="text-[20px] font-semibold text-[#0F172A]">Performance</h2>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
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

          <section id="sec-4" className="space-y-2.5">
            <h2 className="text-[20px] font-semibold text-[#0F172A]">Risk and exceptions</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              {slots.filter((s) => s.zone === 'sec-4').map(renderSlot)}
            </div>
          </section>

          <section id="sec-5" className="rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-4">
            <button
              type="button"
              onClick={() => setAppendixOpen(!appendixOpen)}
              className="flex w-full items-center justify-between text-[14px] font-semibold text-[#0F172A]"
            >
              <span>
                Appendix ({plan.arrangement.collapsed_chips.length} supporting widgets)
              </span>
              {appendixOpen ? (
                <ChevronUp className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
              )}
            </button>
            {appendixOpen && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                {plan.arrangement.collapsed_chips.map(renderSlot)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 5. Default 20-Widget Operations Overview */}
      {plan.archetype === 'default_grid' && (
        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-[20px] font-semibold text-[#0F172A]">Operations overview</h1>
            <span className="text-[13px] text-[#475569] tabular-nums">
              {slots.length} active widgets
            </span>
          </div>
          <div
            className={`grid gap-4 items-start ${
              contextVector.viewport === 'mobile'
                ? 'grid-cols-1'
                : contextVector.viewport === 'tablet'
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
            }`}
          >
            {slots.map(renderSlot)}
          </div>
        </div>
      )}

      {/* Collapsible Hidden Widgets Tray */}
      {plan.arrangement.parked.length > 0 && (
        <section className="mt-6 rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF]">
          <button
            type="button"
            onClick={() => setParkedTrayOpen(!parkedTrayOpen)}
            className="flex w-full items-center justify-between px-4 py-3 text-[13px] font-medium text-[#0F172A]"
          >
            <span className="tabular-nums">
              Hidden widgets ({plan.arrangement.parked.length} available to restore)
            </span>
            {parkedTrayOpen ? (
              <ChevronUp className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
            )}
          </button>

          {parkedTrayOpen && (
            <div className="border-t border-[#E3E6EB] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {plan.arrangement.parked.map((p) => {
                const meta = WIDGET_MAP[p.widget_id];
                return (
                  <div
                    key={p.widget_id}
                    className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-3 text-[13px]"
                  >
                    <div className="flex items-center justify-between font-medium text-[#0F172A]">
                      <span>
                        {inspectorOpen ? `${p.widget_id}: ` : ''}
                        {meta?.name}
                      </span>
                      {inspectorOpen && (
                        <span className="font-mono text-[12px] text-[#475569] tabular-nums">
                          {p.score.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[12px] text-[#475569]">{p.counterfactual}</div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </main>
  );
};
