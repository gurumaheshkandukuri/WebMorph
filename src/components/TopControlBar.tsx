import React, { useDeferredValue, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Accessibility,
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Compass,
  Layers,
  Redo2,
  Search,
  SlidersHorizontal,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getTypeaheadSuggestions, parseIntentWithNLP } from '../engine/nlpIntentEngine';
import { useWebMorphStore } from '../store/useWebMorphStore';
import {
  isSoundEnabled,
  playClickTick,
  playWhooshSound,
  setSoundEnabled,
} from '../utils/soundFx';
import { Tooltip } from './Tooltip';

interface TopControlBarProps {
  draftIntent: string;
  setDraftIntent: (text: string) => void;
  simulationOpen: boolean;
  onToggleSimulation: () => void;
  onOpenTour: () => void;
}

export const TopControlBar: React.FC<TopControlBarProps> = ({
  draftIntent,
  setDraftIntent,
  simulationOpen,
  onToggleSimulation,
  onOpenTour,
}) => {
  const {
    contextVector,
    investigationContext,
    searchTextFilter,
    plan,
    undoStack,
    redoStack,
    inspectorOpen,
    setIntent,
    clearClusterFilters,
    toggleAccessibility,
    undo,
    redo,
    setInspectorOpen,
  } = useWebMorphStore();

  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const [a11yMenuOpen, setA11yMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(isSoundEnabled);
  const a11yRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (a11yRef.current && !a11yRef.current.contains(e.target as Node)) {
        setA11yMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (suggestionsOpen && activeSuggestionIdx >= 0 && liveSuggestions[activeSuggestionIdx]) {
      applySuggestion(liveSuggestions[activeSuggestionIdx].query);
      return;
    }
    setSuggestionsOpen(false);
    setActiveSuggestionIdx(-1);
    playWhooshSound(contextVector.reduced_motion);
    setIntent(draftIntent, 'user_intent_bar');
  };

  const applySuggestion = (text: string) => {
    setDraftIntent(text);
    setSuggestionsOpen(false);
    setActiveSuggestionIdx(-1);
    playWhooshSound(contextVector.reduced_motion);
    setIntent(text, 'intent_suggestion');
  };

  const deferredDraft = useDeferredValue(draftIntent);
  const liveSuggestions = getTypeaheadSuggestions(deferredDraft);
  const livePreview =
    deferredDraft.trim().length >= 2 ? parseIntentWithNLP(deferredDraft) : null;
  const previewFilters = livePreview?.extracted_filters;

  const renderHighlightedLabel = (label: string, ranges?: Array<[number, number]>) => {
    if (!ranges || ranges.length === 0) return label;
    const [start, end] = ranges[0];
    if (start < 0 || end > label.length || start >= end) return label;
    return (
      <>
        {label.slice(0, start)}
        <mark className="bg-[#FEF3C7] text-[#0F172A] rounded-[2px] px-0.5">
          {label.slice(start, end)}
        </mark>
        {label.slice(end)}
      </>
    );
  };

  const minTarget = plan.density_controls.min_target_px;

  const urgencyBadge = (() => {
    switch (contextVector.urgency_band) {
      case 'critical':
        return {
          label: 'Critical',
          cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
          Icon: AlertOctagon,
        };
      case 'high':
        return {
          label: 'High',
          cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
          Icon: AlertTriangle,
        };
      case 'elevated':
        return {
          label: 'Elevated',
          cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
          Icon: Activity,
        };
      default:
        return {
          label: 'Calm',
          cls: 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]',
          Icon: CheckCircle2,
        };
    }
  })();

  const StatusIcon = urgencyBadge.Icon;

  const activeA11yCount = [
    contextVector.screen_reader,
    contextVector.large_targets,
    contextVector.high_contrast,
    contextVector.reduced_motion,
    Boolean(contextVector.low_cognitive_load),
  ].filter(Boolean).length;

  return (
    <header className="sticky top-0 z-30 border-b border-[#E3E6EB] bg-[#FFFFFF]">
      <div className="mx-auto max-w-[1600px] px-4 py-2.5 flex flex-wrap items-center gap-3">
        {/* Product Name */}
        <div className="flex items-center gap-2 pr-2">
          <Layers className="h-5 w-5 text-[#0F62FE]" strokeWidth={1.5} />
          <span className="text-[16px] font-semibold tracking-tight text-[#0F172A]">
            WebMorph
          </span>
        </div>

        {/* Prominent Intent Input with Suggestions Inside */}
        <div
          ref={searchRef}
          data-testid="wm-tour-search"
          className="relative flex-1 min-w-[240px] max-w-2xl"
        >
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={draftIntent}
                onFocus={() => setSuggestionsOpen(true)}
                onChange={(e) => {
                  setDraftIntent(e.target.value);
                  setSuggestionsOpen(true);
                  setActiveSuggestionIdx(-1);
                }}
                onKeyDown={(e) => {
                  if (!suggestionsOpen || liveSuggestions.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveSuggestionIdx((idx) => (idx + 1) % liveSuggestions.length);
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveSuggestionIdx((idx) =>
                      idx <= 0 ? liveSuggestions.length - 1 : idx - 1
                    );
                  } else if (e.key === 'Tab' && activeSuggestionIdx >= 0) {
                    e.preventDefault();
                    setDraftIntent(liveSuggestions[activeSuggestionIdx].query);
                  } else if (e.key === 'Escape') {
                    setSuggestionsOpen(false);
                    setActiveSuggestionIdx(-1);
                  }
                }}
                placeholder='Try: "Why is PayNova timing out?" or "Weekly summary for the board"'
                aria-label="Operational intent input"
                aria-expanded={suggestionsOpen}
                style={{ minHeight: `${minTarget}px` }}
                className="w-full rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] pl-9 pr-3 py-1.5 text-[14px] text-[#0F172A] placeholder:text-[#475569] focus:border-[#0F62FE] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              style={{ minHeight: `${minTarget}px` }}
              className="rounded-[4px] bg-[#0F62FE] px-3.5 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
            >
              Apply
            </button>
          </form>

          {suggestionsOpen && liveSuggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Intent suggestions"
              className="absolute left-0 right-14 top-full mt-1 z-40 rounded-[8px] bg-[#FFFFFF] ring-1 ring-[#E3E6EB] p-1"
            >
              <div className="px-2.5 py-1 text-[12px] font-medium text-[#475569] flex items-center justify-between gap-2">
                <span>
                  {draftIntent.trim().length >= 2 ? 'Matching entities & workflows' : 'Suggested workflows'}
                </span>
                <span className="text-[11px] text-[#475569]">↑/↓ navigate · Enter apply</span>
              </div>
              {previewFilters &&
                (previewFilters.gateways.length > 0 ||
                  previewFilters.issuers.length > 0 ||
                  previewFilters.error_codes.length > 0 ||
                  previewFilters.merchants.length > 0 ||
                  (previewFilters.excluded_gateways?.length ?? 0) > 0 ||
                  (previewFilters.excluded_issuers?.length ?? 0) > 0 ||
                  previewFilters.spell_correction) && (
                  <div
                    data-testid="wm-typeahead-preview"
                    className="mx-1.5 mb-1 flex flex-wrap items-center gap-1.5 rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2 py-1 text-[11px]"
                  >
                    <span className="font-medium text-[#475569]">Parsed:</span>
                    {previewFilters.gateways.map((g) => (
                      <span key={g} className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-[#0F172A] ring-1 ring-[#E3E6EB]">
                        Gateway: {g}
                      </span>
                    ))}
                    {previewFilters.issuers.map((i) => (
                      <span key={i} className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-[#0F172A] ring-1 ring-[#E3E6EB]">
                        Issuer: {i}
                      </span>
                    ))}
                    {previewFilters.error_codes.map((c) => (
                      <span key={c} className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-[#0F172A] ring-1 ring-[#E3E6EB]">
                        Error: {c}
                      </span>
                    ))}
                    {previewFilters.merchants.map((m) => (
                      <span key={m} className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-[#0F172A] ring-1 ring-[#E3E6EB]">
                        Merchant: {m}
                      </span>
                    ))}
                    {previewFilters.excluded_gateways?.map((g) => (
                      <span key={g} className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[#991B1B]">
                        Exclude: {g}
                      </span>
                    ))}
                    {previewFilters.excluded_issuers?.map((i) => (
                      <span key={i} className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[#991B1B]">
                        Exclude: {i}
                      </span>
                    ))}
                    {previewFilters.spell_correction && (
                      <span className="text-[#0F62FE] font-medium">
                        Did you mean: {previewFilters.spell_correction}?
                      </span>
                    )}
                  </div>
                )}
              {liveSuggestions.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="option"
                  aria-selected={activeSuggestionIdx === idx}
                  onClick={() => applySuggestion(s.query)}
                  className={`w-full flex items-center justify-between gap-3 rounded-[4px] px-2.5 py-2 text-left ${
                    activeSuggestionIdx === idx ? 'bg-[#F0F2F5]' : 'hover:bg-[#F5F6F8]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-[4px] bg-[#F0F2F5] px-1.5 py-0.5 text-[11px] font-medium text-[#475569] shrink-0">
                        {s.category}
                      </span>
                      <span className="text-[13px] font-medium text-[#0F172A] truncate">
                        {renderHighlightedLabel(s.label, s.matchedRanges)}
                      </span>
                      {s.didYouMean && (
                        <span className="rounded-full bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-medium text-[#92400E] shrink-0">
                          Did you mean
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#475569] truncate">{s.description}</div>
                  </div>
                  <span className="text-[12px] font-medium text-[#0F62FE] shrink-0">
                    {s.playbookLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Status Pill */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium ${urgencyBadge.cls}`}
        >
          <StatusIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{urgencyBadge.label}</span>
        </span>

        {/* Right Toolbar: Undo/Redo, Accessibility Menu, Simulation, Inspector */}
        <div className="flex items-center gap-1.5 ml-auto">
          <div className="hidden sm:flex items-center gap-1 mr-1">
            <Tooltip label="Undo last context change">
              <button
                type="button"
                onClick={undo}
                disabled={undoStack.length === 0}
                aria-label="Undo"
                style={{ minHeight: `${minTarget}px` }}
                className="inline-flex items-center justify-center rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2 text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A] disabled:opacity-35"
              >
                <Undo2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </Tooltip>
            <Tooltip label="Redo context change">
              <button
                type="button"
                onClick={redo}
                disabled={redoStack.length === 0}
                aria-label="Redo"
                style={{ minHeight: `${minTarget}px` }}
                className="inline-flex items-center justify-center rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2 text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A] disabled:opacity-35"
              >
                <Redo2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </Tooltip>
          </div>

          {/* Accessibility Menu */}
          <div ref={a11yRef} className="relative" data-testid="wm-tour-a11y">
            <Tooltip label="Accessibility & cognitive load modes">
              <button
                type="button"
                onClick={() => setA11yMenuOpen(!a11yMenuOpen)}
                aria-expanded={a11yMenuOpen}
                style={{ minHeight: `${minTarget}px` }}
                className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[13px] font-medium ${
                  activeA11yCount > 0
                    ? 'border-[#0F62FE] bg-[#0F62FE]/5 text-[#0F62FE]'
                    : 'border-[#E3E6EB] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F5F6F8]'
                }`}
              >
                <Accessibility className="h-4 w-4" strokeWidth={1.5} />
                <span className="hidden md:inline">Accessibility</span>
                {activeA11yCount > 0 && (
                  <span className="rounded-full bg-[#0F62FE] px-1.5 py-0.2 text-[11px] text-[#FFFFFF] tabular-nums">
                    {activeA11yCount}
                  </span>
                )}
              </button>
            </Tooltip>

            {a11yMenuOpen && (
              <div
                role="menu"
                aria-label="Accessibility settings"
                className="absolute right-0 top-full mt-1 z-40 w-64 rounded-[8px] bg-[#FFFFFF] ring-1 ring-[#E3E6EB] p-2 space-y-1"
              >
                <div className="px-2 py-1 text-[12px] font-semibold text-[#0F172A]">
                  Accessibility preferences
                </div>
                {(
                  [
                    { key: 'screen_reader', label: 'Screen reader mode', hint: 'Linear order and live announcements' },
                    { key: 'large_targets', label: 'Large targets', hint: '48px minimum buttons' },
                    { key: 'high_contrast', label: 'High contrast', hint: 'Stronger borders and ink' },
                    { key: 'reduced_motion', label: 'Reduced motion', hint: 'Instant transitions, pause streams' },
                    { key: 'low_cognitive_load', label: 'Low cognitive load', hint: 'At most 2 widgets visible' },
                  ] as const
                ).map((item) => {
                  const checked = Boolean(contextVector[item.key]);
                  return (
                    <label
                      key={item.key}
                      className="flex items-start gap-2.5 rounded-[4px] px-2 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAccessibility(item.key)}
                        className="mt-0.5 h-4 w-4 accent-[#0F62FE]"
                      />
                      <div>
                        <div className="text-[13px] font-medium text-[#0F172A]">{item.label}</div>
                        <div className="text-[12px] text-[#475569]">{item.hint}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sound FX Toggle */}
          <span data-testid="wm-tour-sound" className="inline-flex items-center">
            <Tooltip label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}>
              <button
                type="button"
                onClick={() => {
                  const next = !soundOn;
                  setSoundEnabled(next);
                  setSoundOn(next);
                  if (next) playClickTick(contextVector.reduced_motion);
                }}
                aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
                style={{ minHeight: `${minTarget}px` }}
                className="inline-flex items-center justify-center rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2 text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
              >
                {soundOn ? (
                  <Volume2 className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <VolumeX className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            </Tooltip>
          </span>

          {/* Quick Tour Button */}
          <Tooltip label="Interactive 6-step judge tour">
            <button
              type="button"
              onClick={() => {
                playClickTick(contextVector.reduced_motion);
                onOpenTour();
              }}
              style={{ minHeight: `${minTarget}px` }}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
            >
              <Compass className="h-4 w-4 text-[#0F62FE]" strokeWidth={1.5} />
              <span className="hidden lg:inline">Quick Tour</span>
            </button>
          </Tooltip>

          {/* Context Simulator Drawer Button */}
          <Tooltip label="Simulate time, viewports & baselines">
            <button
              type="button"
              data-testid="wm-tour-simulator"
              onClick={() => {
                playClickTick(contextVector.reduced_motion);
                onToggleSimulation();
              }}
              style={{ minHeight: `${minTarget}px` }}
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[13px] font-medium ${
                simulationOpen
                  ? 'border-[#0F62FE] bg-[#0F62FE] text-[#FFFFFF]'
                  : 'border-[#E3E6EB] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F5F6F8]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
              <span>Context Simulator</span>
            </button>
          </Tooltip>

          {/* Why This Layout? Drawer Button */}
          <Tooltip label="Plain-English layout & scoring explanation">
            <button
              type="button"
              data-testid="wm-tour-why"
              onClick={() => setInspectorOpen(!inspectorOpen)}
              style={{ minHeight: `${minTarget}px` }}
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[13px] font-medium ${
                inspectorOpen
                  ? 'border-[#0F62FE] bg-[#0F62FE] text-[#FFFFFF]'
                  : 'border-[#E3E6EB] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F5F6F8]'
              }`}
            >
              <span>Why This Layout?</span>
            </button>
          </Tooltip>
        </div>

        {/* Quick-Prompt Chips & Active Search Filter Pills Row */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[12px]">
          <div className="flex flex-wrap items-center gap-1.5" data-testid="wm-tour-quick-prompts">
            <span className="text-[#475569]">Quick prompts:</span>
            {[
              'Why is PayNova timing out?',
              'Check Meridian Bank failures',
              'Weekly summary for the board',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => applySuggestion(prompt)}
                className="rounded-full border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-0.5 text-[#0F172A] hover:border-[#0F62FE] hover:bg-[#FFFFFF] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {((investigationContext.cluster.provenance !== 'default' &&
            investigationContext.cluster.value.refinement_chips.length > 0) ||
            searchTextFilter.trim().length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5" data-testid="wm-header-filter-pills">
              <span className="text-[#475569]">Active filters:</span>
              <AnimatePresence>
                {investigationContext.cluster.value.refinement_chips.map((chip, idx) => (
                  <motion.button
                    key={chip}
                    type="button"
                    initial={contextVector.reduced_motion ? false : { opacity: 0, scale: 0.88, y: -3 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={contextVector.reduced_motion ? undefined : { opacity: 0, scale: 0.88 }}
                    transition={{ duration: 0.16, delay: idx * 0.03 }}
                    whileTap={contextVector.reduced_motion ? undefined : { scale: 0.96 }}
                    onClick={() => {
                      playClickTick(contextVector.reduced_motion);
                      clearClusterFilters();
                    }}
                    title="Clear active search filter"
                    className="inline-flex items-center gap-1 rounded-full border border-[#0F172A]/20 bg-[#0F172A] px-2.5 py-0.5 text-[11px] font-medium text-[#FFFFFF]"
                  >
                    <span>{chip}</span>
                    <X className="h-3 w-3" strokeWidth={1.75} />
                  </motion.button>
                ))}
                {searchTextFilter.trim().length > 0 && (
                  <motion.button
                    key="query-pill"
                    type="button"
                    initial={contextVector.reduced_motion ? false : { opacity: 0, scale: 0.88, y: -3 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={contextVector.reduced_motion ? undefined : { opacity: 0, scale: 0.88 }}
                    transition={{ duration: 0.16 }}
                    whileTap={contextVector.reduced_motion ? undefined : { scale: 0.96 }}
                    onClick={() => {
                      playClickTick(contextVector.reduced_motion);
                      clearClusterFilters();
                    }}
                    title="Clear text filter"
                    className="inline-flex items-center gap-1 rounded-full border border-[#0F172A]/20 bg-[#0F172A] px-2.5 py-0.5 text-[11px] font-medium text-[#FFFFFF]"
                  >
                    <span>Query: {searchTextFilter}</span>
                    <X className="h-3 w-3" strokeWidth={1.75} />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
