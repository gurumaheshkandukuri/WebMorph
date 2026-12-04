import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { MoreHorizontal, Pin, EyeOff } from 'lucide-react';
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

export const WidgetCardShell: React.FC<WidgetCardShellProps> = React.memo(({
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

  const [menuOpen, setMenuOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPrimary || !headingRef.current) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    headingRef.current.focus({ preventScroll: true });
  }, [isPrimary, plan.plan_id, plan.archetype, plan.navigation.active_step]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const isHovered = hoveredWidgetId === widget.id;
  const paddingClass =
    density === 'compact' ? 'p-3' : density === 'comfortable' ? 'p-4' : 'p-5';

  const transition = contextVector.reduced_motion
    ? { duration: 0.1 }
    : { duration: 0.24, ease: [0.2, 0, 0, 1] as const };

  return (
    <motion.section
      layoutId={`widget-${widget.id}`}
      layout
      transition={transition}
      onMouseEnter={() => setHoveredWidgetId(widget.id)}
      onMouseLeave={() => setHoveredWidgetId(null)}
      whileHover={contextVector.reduced_motion ? undefined : { y: -1 }}
      aria-label={widget.name}
      className={`wm-card group relative min-w-0 rounded-[8px] border bg-[#FFFFFF] transition-colors ${paddingClass} ${
        isPrimary ? 'wm-card-primary border-[#E3E6EB]' : 'border-[#E3E6EB]'
      } ${isHovered ? 'ring-2 ring-[#0F62FE]' : ''}`}
    >
      {isPrimary && (
        <motion.div
          initial={contextVector.reduced_motion ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
          style={{ transformOrigin: 'left' }}
          className="absolute inset-x-0 top-0 h-[2px] rounded-t-[8px] bg-[#0F62FE]"
        />
      )}
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E3E6EB]">
        <motion.div layout="position" className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {inspectorOpen && (
              <span className="rounded-[4px] bg-[#F0F2F5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#0F172A] tabular-nums">
                {widget.id}
              </span>
            )}
            <h3
              ref={isPrimary ? headingRef : undefined}
              tabIndex={isPrimary ? -1 : undefined}
              className={`${
                isPrimary ? 'text-[16px] font-semibold' : 'text-[15px] font-medium'
              } text-[#0F172A] truncate focus:outline-none`}
            >
              {widget.name}
            </h3>
            {inspectorOpen && (
              <span className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-1.5 py-0.5 text-[11px] text-[#475569]">
                {size}, {density}
              </span>
            )}
          </div>
          {density === 'spacious' && (
            <p className="mt-1 text-[13px] text-[#475569] leading-relaxed max-w-[65ch]">
              {widget.description}
            </p>
          )}
        </motion.div>

        <div className="flex items-center gap-1.5 shrink-0">
          {inspectorOpen && (
            <span
              className="rounded-[4px] bg-[#F0F2F5] px-1.5 py-0.5 font-mono text-[11px] text-[#0F172A] tabular-nums"
              title="Compiler priority score"
            >
              Score {score.toFixed(0)}
            </span>
          )}

          {/* Overflow menu for Pin / Show less */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={`Widget options for ${widget.name}`}
              aria-expanded={menuOpen}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#475569] opacity-75 hover:opacity-100 hover:bg-[#F5F6F8] hover:text-[#0F172A] focus-visible:opacity-100"
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label={`${widget.name} options`}
                className="absolute right-0 top-full mt-1 z-30 w-44 rounded-[8px] bg-[#FFFFFF] ring-1 ring-[#E3E6EB] p-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    recordWidgetFeedback(widget.id, 1);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-[13px] text-[#0F172A] hover:bg-[#F5F6F8]"
                >
                  <Pin className="h-3.5 w-3.5 text-[#0F62FE]" strokeWidth={1.5} />
                  <span>Pin widget</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    recordWidgetFeedback(widget.id, 0);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-[13px] text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
                >
                  <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Show less</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className={density === 'compact' ? 'mt-2.5' : density === 'comfortable' ? 'mt-3' : 'mt-3.5'}>
        {children}
      </div>
    </motion.section>
  );
});
