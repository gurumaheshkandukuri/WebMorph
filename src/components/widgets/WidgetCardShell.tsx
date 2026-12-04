import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useWebMorphStore } from '../../store/useWebMorphStore';
import type { DensityLevel, SizeVariant, WidgetMeta } from '../../types/webmorph';

interface WidgetCardShellProps {
  widget: WidgetMeta;
  size: SizeVariant;
  density: DensityLevel;
  score: number;
  isPrimary?: boolean;
  children: React.ReactNode;
}

export const WidgetCardShell: React.FC<WidgetCardShellProps> = ({
  widget,
  size,
  density,
  score,
  isPrimary = false,
  children,
}) => {
  const {
    contextVector,
    plan,
    inspectorOpen,
    hoveredWidgetId,
    setHoveredWidgetId,
    recordWidgetFeedback,
  } = useWebMorphStore();

  const headingRef = useRef<HTMLHeadingElement>(null);

  // A5: Move focus to primary slot heading after structural morph (without stealing from active text inputs)
  useEffect(() => {
    if (!isPrimary || !headingRef.current) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    headingRef.current.focus({ preventScroll: true });
  }, [isPrimary, plan.plan_id, plan.archetype, plan.navigation.active_step]);

  const isHovered = hoveredWidgetId === widget.id;
  const paddingClass =
    density === 'compact' ? 'p-2' : density === 'comfortable' ? 'p-3' : 'p-4';

  const transition = contextVector.reduced_motion
    ? { duration: 0 }
    : { duration: 0.14, ease: [0.2, 0, 0, 1] as const };

  return (
    <motion.section
      layoutId={`widget-${widget.id}`}
      layout
      transition={transition}
      onMouseEnter={() => setHoveredWidgetId(widget.id)}
      onMouseLeave={() => setHoveredWidgetId(null)}
      aria-label={`${widget.id} ${widget.name}`}
      className={`wm-card rounded-[2px] border ${paddingClass} ${
        isPrimary
          ? 'wm-card-primary border-[#141413] bg-[#FAF9F6]'
          : 'border-[#D6D2C8] bg-[#EFECE6]'
      } ${isHovered ? 'outline outline-2 outline-[#141413]' : ''}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#D6D2C8]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {inspectorOpen && (
              <span className="rounded-[2px] border border-[#141413] bg-[#141413] px-1.5 py-0.2 font-mono text-[10px] font-semibold text-[#FAF9F6] tabular-nums">
                {widget.id}
              </span>
            )}
            <h3
              ref={isPrimary ? headingRef : undefined}
              tabIndex={isPrimary ? -1 : undefined}
              className="text-xs font-semibold text-[#141413] truncate focus:outline-2 focus:outline-[#141413]"
            >
              {widget.name}
            </h3>
            {inspectorOpen && (
              <>
                <span className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-1 py-0 font-mono text-[10px] text-[#52504A]">
                  {size}
                </span>
                <span className="hidden sm:inline font-mono text-[10px] text-[#59564F]">
                  {density}
                </span>
              </>
            )}
          </div>
          {density === 'spacious' && (
            <p className="mt-1 text-xs text-[#52504A] leading-relaxed">{widget.description}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
          {inspectorOpen && (
            <span
              className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-1.5 py-0.5 text-[#141413] tabular-nums"
              title="Deterministic compiler priority score (0-100)"
            >
              Score {score.toFixed(0)}
            </span>
          )}
          <button
            type="button"
            onClick={() => recordWidgetFeedback(widget.id, 1)}
            title="Boost this widget's priority for similar intents"
            aria-label={`Boost ${widget.name}`}
            className="min-w-[24px] min-h-[24px] rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-1.5 py-0.5 text-[#141413] hover:border-[#1B5E3A] hover:text-[#1B5E3A]"
          >
            Pin +
          </button>
          <button
            type="button"
            onClick={() => recordWidgetFeedback(widget.id, 0)}
            title="Demote this widget's priority for similar intents"
            aria-label={`Deprioritize ${widget.name}`}
            className="min-w-[24px] min-h-[24px] rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-1.5 py-0.5 text-[#52504A] hover:border-[#A61C1C] hover:text-[#A61C1C]"
          >
            Less -
          </button>
        </div>
      </div>

      {/* Body */}
      <div className={density === 'compact' ? 'mt-2' : density === 'comfortable' ? 'mt-2.5' : 'mt-3'}>
        {children}
      </div>
    </motion.section>
  );
};
