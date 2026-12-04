import React, { useState } from 'react';
import { useWebMorphStore } from '../store/useWebMorphStore';
import type { PlayheadId, ViewportClass } from '../types/webmorph';
import { SearchMark } from './GeometricIcons';

const QUICK_INTENTS = [
  { label: 'Investigate failures', text: "Investigate today's failed transactions" },
  { label: 'Monitor incident', text: 'Monitor during the incident' },
  { label: 'Board weekly summary', text: 'Weekly summary for the board' },
];

const PLAYHEADS: Array<{ id: PlayheadId; label: string }> = [
  { id: '10:30', label: '10:30 Mild' },
  { id: '11:50', label: '11:50 High' },
  { id: '12:15', label: '12:15 Critical' },
];

export const TopControlBar: React.FC = () => {
  const {
    intentText,
    contextVector,
    plan,
    undoStack,
    redoStack,
    inspectorOpen,
    setIntent,
    setPlayhead,
    setViewport,
    toggleAccessibility,
    setLayoutLocked,
    undo,
    redo,
    resetDashboard,
    resetLearnedWeights,
    setInspectorOpen,
    setCompareModalOpen,
  } = useWebMorphStore();

  const [draftIntent, setDraftIntent] = useState(intentText);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIntent(draftIntent, 'user_intent_bar');
  };

  const applyQuickIntent = (text: string) => {
    setDraftIntent(text);
    setIntent(text, 'quick_intent_chip');
  };

  const handleReset = () => {
    setDraftIntent('');
    resetDashboard();
  };

  const urgencyStyles: Record<string, string> = {
    calm: 'border-[#1B5E3A] bg-[#EFECE6] text-[#1B5E3A]',
    elevated: 'border-[#9A5B13] bg-[#EFECE6] text-[#9A5B13]',
    high: 'border-[#9A5B13] bg-[#E5E0D5] text-[#9A5B13]',
    critical: 'border-[#A61C1C] bg-[#A61C1C] text-[#FAF9F6]',
  };

  const urgencyLabel =
    contextVector.urgency_band.charAt(0).toUpperCase() + contextVector.urgency_band.slice(1);

  const minTarget = plan.density_controls.min_target_px;

  return (
    <header className="sticky top-0 z-30 border-b border-[#D6D2C8] bg-[#EFECE6] text-[#141413]">
      <div className="mx-auto max-w-[1600px] px-4 py-2 space-y-2">
        {/* Tier 1: Wordmark, Intent Input, Quick Intents, System Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 pr-3 border-r border-[#D6D2C8]">
            <div className="px-1.5 py-0.5 border border-[#141413] bg-[#141413] font-mono text-[11px] font-semibold tracking-tight text-[#F6F5F1]">
              WM
            </div>
            <div className="leading-tight">
              <div className="text-xs font-semibold tracking-tight text-[#141413]">WebMorph</div>
              <div className="font-mono text-[10px] text-[#59564F]">OPS COMPILER</div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-1 min-w-[240px] items-center gap-1.5">
            <div className="relative flex-1">
              <SearchMark className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#59564F]" />
              <input
                type="text"
                value={draftIntent}
                onChange={(e) => setDraftIntent(e.target.value)}
                placeholder='Enter intent (e.g. "Investigate today&apos;s failed transactions")...'
                aria-label="Operational intent input"
                style={{ minHeight: `${minTarget}px` }}
                className="w-full rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] pl-8 pr-3 py-1 text-xs text-[#141413] placeholder:text-[#59564F] focus:border-[#141413] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              style={{ minHeight: `${minTarget}px` }}
              className="rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1 text-xs font-medium text-[#FAF9F6] hover:bg-[#2A2A27]"
            >
              Morph
            </button>
          </form>

          <div className="hidden xl:flex items-center gap-1">
            {QUICK_INTENTS.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => applyQuickIntent(q.text)}
                style={{ minHeight: `${minTarget}px` }}
                className={`rounded-[2px] border px-2.5 py-1 text-xs font-medium ${
                  intentText === q.text
                    ? 'border-[#141413] bg-[#141413] text-[#F6F5F1]'
                    : 'border-[#D6D2C8] bg-[#F6F5F1] text-[#52504A] hover:border-[#141413] hover:text-[#141413]'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => setCompareModalOpen(true)}
              style={{ minHeight: `${minTarget}px` }}
              className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#141413] hover:border-[#141413]"
            >
              Compare vs. Static UI
            </button>

            <button
              type="button"
              onClick={resetLearnedWeights}
              style={{ minHeight: `${minTarget}px` }}
              className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#52504A] hover:border-[#141413] hover:text-[#141413]"
              title="Clear persisted widget affinity weights"
            >
              Reset Learned Weights
            </button>

            <button
              type="button"
              onClick={handleReset}
              style={{ minHeight: `${minTarget}px` }}
              className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#141413] hover:border-[#141413]"
              title="Reset to Default 20-Widget Dashboard"
            >
              <span className="hidden sm:inline">Reset to Default 20-Widget Dashboard</span>
              <span className="sm:hidden">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setInspectorOpen(!inspectorOpen)}
              style={{ minHeight: `${minTarget}px` }}
              className={`rounded-[2px] border px-2.5 py-1 text-xs font-semibold ${
                inspectorOpen
                  ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                  : 'border-[#141413] bg-[#F6F5F1] text-[#141413] hover:bg-[#E5E0D5]'
              }`}
            >
              Plan Inspector
            </button>
          </div>
        </div>

        {/* Tier 2: Playhead, Viewport, Accessibility, Lock & History */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#D6D2C8] text-xs">
          {/* Playhead */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] font-semibold uppercase text-[#59564F]">
              PLAYHEAD:
            </span>
            <div className="inline-flex rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1]">
              {PLAYHEADS.map((p) => {
                const active = contextVector.playhead === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlayhead(p.id)}
                    className={`px-2 py-0.5 text-[11px] font-medium tabular-nums border-r last:border-r-0 border-[#D6D2C8] ${
                      active
                        ? p.id === '12:15'
                          ? 'bg-[#A61C1C] text-[#F6F5F1]'
                          : p.id === '11:50'
                          ? 'bg-[#9A5B13] text-[#F6F5F1]'
                          : 'bg-[#141413] text-[#F6F5F1]'
                        : 'text-[#52504A] hover:text-[#141413]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <span
              className={`rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold ${
                urgencyStyles[contextVector.urgency_band]
              }`}
            >
              Status: {urgencyLabel}
            </span>
          </div>

          {/* Viewport */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] font-semibold uppercase text-[#59564F] hidden sm:inline">
              VIEWPORT:
            </span>
            <div className="inline-flex rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1]">
              {(
                [
                  { id: 'desktop', label: 'Desktop' },
                  { id: 'tablet', label: 'Tablet' },
                  { id: 'mobile', label: 'Mobile' },
                ] as Array<{ id: ViewportClass; label: string }>
              ).map((vp) => {
                const active = contextVector.viewport === vp.id;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    className={`px-2 py-0.5 text-[11px] font-medium border-r last:border-r-0 border-[#D6D2C8] ${
                      active ? 'bg-[#141413] text-[#F6F5F1]' : 'text-[#52504A] hover:text-[#141413]'
                    }`}
                  >
                    {vp.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accessibility Toggles */}
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { key: 'screen_reader', label: 'Screen Reader' },
                { key: 'large_targets', label: 'Large Targets' },
                { key: 'high_contrast', label: 'High Contrast' },
                { key: 'reduced_motion', label: 'Reduced Motion' },
                { key: 'low_cognitive_load', label: 'Low Cognitive Load' },
              ] as const
            ).map((a) => {
              const active = Boolean(contextVector[a.key]);
              return (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => toggleAccessibility(a.key)}
                  aria-pressed={active}
                  className={`rounded-[2px] border px-2 py-0.5 text-[11px] font-medium ${
                    active
                      ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                      : 'border-[#D6D2C8] bg-[#F6F5F1] text-[#52504A] hover:border-[#141413] hover:text-[#141413]'
                  }`}
                >
                  {a.label}
                </button>
              );
            })}
          </div>

          {/* Lock & Undo/Redo */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLayoutLocked(!contextVector.layout_locked)}
              aria-pressed={contextVector.layout_locked}
              title="Lock layout against U4 auto-switch"
              className={`rounded-[2px] border px-2 py-0.5 text-[11px] font-medium ${
                contextVector.layout_locked
                  ? 'border-[#9A5B13] bg-[#9A5B13] text-[#F6F5F1]'
                  : 'border-[#D6D2C8] bg-[#F6F5F1] text-[#52504A] hover:text-[#141413]'
              }`}
            >
              {contextVector.layout_locked ? 'Locked' : 'Lock'}
            </button>
            <button
              type="button"
              onClick={undo}
              disabled={undoStack.length === 0}
              title="Undo context change (E7)"
              aria-label="Undo"
              className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] text-[#141413] disabled:opacity-35 hover:bg-[#E5E0D5]"
            >
              &lt;-
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={redoStack.length === 0}
              title="Redo context change (E7)"
              aria-label="Redo"
              className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] text-[#141413] disabled:opacity-35 hover:bg-[#E5E0D5]"
            >
              -&gt;
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Quick Intents */}
        <div className="flex xl:hidden flex-wrap items-center gap-1">
          {QUICK_INTENTS.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => applyQuickIntent(q.text)}
              className={`rounded-[2px] border px-2 py-0.5 text-[11px] font-medium ${
                intentText === q.text
                  ? 'border-[#141413] bg-[#141413] text-[#F6F5F1]'
                  : 'border-[#D6D2C8] bg-[#F6F5F1] text-[#52504A]'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};
