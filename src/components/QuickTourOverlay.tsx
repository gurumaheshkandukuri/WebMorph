import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { useWebMorphStore } from '../store/useWebMorphStore';
import { playClickTick, playSuccessChime } from '../utils/soundFx';

export interface TourStep {
  id: string;
  targetTestId: string;
  title: string;
  body: string;
  badge: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'search',
    targetTestId: 'wm-tour-search',
    badge: 'NLP + Fuzzy Search',
    title: 'Natural-language intent & entity bar',
    body: 'Type plain English, typos (e.g. "PyaNova"), negations ("excluding PayNova"), or thresholds ("amount > 5000"). WebMorph extracts filters and morphs the layout deterministically.',
  },
  {
    id: 'quick-prompts',
    targetTestId: 'wm-tour-quick-prompts',
    badge: '1-Click Demo',
    title: 'Judge quick-prompt scenarios',
    body: 'Click any prompt to jump straight into an Investigation Stepper, Issuer Decline analysis, or Executive Report with live scoped data.',
  },
  {
    id: 'a11y',
    targetTestId: 'wm-tour-a11y',
    badge: 'Adaptive A11y',
    title: 'Accessibility & cognitive load rules',
    body: 'Toggle Screen Reader (linear reading + live announcements), 48px Large Targets, High Contrast, Reduced Motion, or Low Cognitive Load (max 2 widgets).',
  },
  {
    id: 'simulator',
    targetTestId: 'wm-tour-simulator',
    badge: 'Context Engine',
    title: 'Context Simulator',
    body: 'Test urgency escalations (10:30 Mild → 11:50 High → 12:15 Critical), switch Desktop/Tablet/Mobile viewports, or compare against the static 20-widget UI.',
  },
  {
    id: 'why',
    targetTestId: 'wm-tour-why',
    badge: 'Explainability',
    title: '"Why This Layout?" explainability drawer',
    body: 'Inspect what WebMorph understood, which widgets were prioritized vs. parked, and run the 100x Determinism Self-Test.',
  },
  {
    id: 'sound',
    targetTestId: 'wm-tour-sound',
    badge: 'Audio & History',
    title: 'Synthesized Sound FX & Undo/Redo',
    body: 'Toggle subtle Web Audio whoosh/tick feedback on layout morphs and step backward or forward through investigation history.',
  },
];

interface QuickTourOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SpotlightRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
  cx: number;
  cy: number;
  circleR: number;
  isCompact: boolean;
}

export const QuickTourOverlay: React.FC<QuickTourOverlayProps> = ({ isOpen, onClose }) => {
  const reducedMotion = useWebMorphStore((s) => s.contextVector.reduced_motion);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  const currentStep = TOUR_STEPS[stepIdx];

  useEffect(() => {
    if (!isOpen) return;

    const measure = () => {
      const el = document.querySelector(`[data-testid="${currentStep.targetTestId}"]`);
      if (!el) {
        setRect(null);
        return;
      }
      const box = el.getBoundingClientRect();
      const padX = 8;
      const padY = 6;
      const isCompact = box.width <= 190;
      const circleR = Math.max(box.width, box.height) / 2 + 8;

      if (isCompact && box.width <= 64) {
        // Exact tight circle around icon buttons (e.g. Sound FX)
        const d = circleR * 2;
        setRect({
          x: box.left + box.width / 2 - circleR,
          y: box.top + box.height / 2 - circleR,
          w: d,
          h: d,
          rx: circleR,
          cx: box.left + box.width / 2,
          cy: box.top + box.height / 2,
          circleR,
          isCompact: true,
        });
      } else {
        // Tight pill around text buttons or rounded frame around wide bars
        const w = box.width + padX * 2;
        const h = box.height + padY * 2;
        const rx = isCompact ? Math.round(h / 2) : 10;
        setRect({
          x: box.left - padX,
          y: box.top - padY,
          w,
          h,
          rx,
          cx: box.left + box.width / 2,
          cy: box.top + box.height / 2,
          circleR: Math.max(26, Math.min(44, h / 2 + 6)),
          isCompact,
        });
      }
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, currentStep.targetTestId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (stepIdx < TOUR_STEPS.length - 1) {
          playClickTick(reducedMotion);
          setStepIdx((i) => i + 1);
        } else {
          playSuccessChime(reducedMotion);
          setStepIdx(0);
          onClose();
        }
      } else if (e.key === 'ArrowLeft' && stepIdx > 0) {
        playClickTick(reducedMotion);
        setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, stepIdx, reducedMotion, onClose]);

  if (!isOpen) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  const cardWidth = 344;
  const cardLeft = rect
    ? Math.max(16, Math.min(vw - cardWidth - 16, rect.cx - cardWidth / 2))
    : Math.max(16, vw / 2 - cardWidth / 2);
  const cardTop = rect
    ? rect.y + rect.h + 225 < vh
      ? rect.y + rect.h + 16
      : Math.max(16, rect.y - 210)
    : Math.max(16, vh / 2 - 110);

  const glideTransition = reducedMotion
    ? { duration: 0.05 }
    : { type: 'spring' as const, stiffness: 320, damping: 28, mass: 0.85 };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="WebMorph Quick Tour"
      data-testid="wm-quick-tour"
      className="fixed inset-0 z-50"
    >
      {/* VLC-style Dimmed Backdrop with Precision Cutout Mask */}
      <svg className="fixed inset-0 h-full w-full pointer-events-auto" onClick={onClose}>
        <defs>
          <mask id="wm-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {rect && (
              <motion.rect
                initial={false}
                animate={{
                  x: rect.x,
                  y: rect.y,
                  width: rect.w,
                  height: rect.h,
                  rx: rect.rx,
                  ry: rect.rx,
                }}
                transition={glideTransition}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.54)"
          mask="url(#wm-tour-spotlight-mask)"
        />
      </svg>

      {/* Gliding Precision Spotlight Frame + Dual Pulse Ripples */}
      {rect && (
        <motion.div
          className="pointer-events-none fixed"
          initial={false}
          animate={{
            left: rect.x,
            top: rect.y,
            width: rect.w,
            height: rect.h,
            borderRadius: rect.rx,
          }}
          transition={glideTransition}
        >
          {/* Crisp Primary Ring */}
          <div
            style={{ borderRadius: rect.rx }}
            className="h-full w-full border-2 border-[#0F62FE]"
          />

          {/* Dual Expanding Ripple Waves */}
          {!reducedMotion && (
            <>
              <motion.div
                key={`ripple-1-${currentStep.id}`}
                initial={{ scale: 1, opacity: 0.8 }}
                animate={{ scale: [1, 1.12, 1.2], opacity: [0.8, 0.35, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
                style={{ borderRadius: rect.rx }}
                className="absolute -inset-1 border-2 border-[#0F62FE]"
              />
              <motion.div
                key={`ripple-2-${currentStep.id}`}
                initial={{ scale: 1, opacity: 0.7 }}
                animate={{ scale: [1, 1.14, 1.24], opacity: [0.7, 0.25, 0] }}
                transition={{
                  duration: 1.5,
                  delay: 0.75,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                style={{ borderRadius: rect.rx }}
                className="absolute -inset-1 border border-[#0F62FE]"
              />
            </>
          )}

          {/* Rotating Precision Dashed Circle Reticle Centered on Target */}
          {!reducedMotion && (
            <motion.svg
              key={`reticle-${currentStep.id}`}
              width={rect.circleR * 2}
              height={rect.circleR * 2}
              viewBox={`0 0 ${rect.circleR * 2} ${rect.circleR * 2}`}
              animate={{ rotate: 360 }}
              transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
              style={{
                left: rect.w / 2 - rect.circleR,
                top: rect.h / 2 - rect.circleR,
              }}
              className="absolute pointer-events-none"
            >
              <circle
                cx={rect.circleR}
                cy={rect.circleR}
                r={rect.circleR - 2}
                fill="none"
                stroke="#0F62FE"
                strokeWidth="1.5"
                strokeDasharray="6 6"
                strokeOpacity="0.65"
              />
            </motion.svg>
          )}
        </motion.div>
      )}

      {/* Judge-Friendly Tour Card */}
      <motion.div
        key={currentStep.id}
        initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
        style={{ left: cardLeft, top: cardTop, width: cardWidth }}
        className="fixed z-50 rounded-[8px] border border-[#E3E6EB] bg-[#FFFFFF] p-4 text-[#0F172A] ring-1 ring-[#0F172A]/10"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-2.5 py-0.5 text-[11px] font-medium text-[#F5F6F8]">
            <Compass className="h-3 w-3" strokeWidth={1.5} />
            <span>
              {stepIdx + 1}/{TOUR_STEPS.length} · {currentStep.badge}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick tour"
            className="rounded-[4px] p-1 text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <h3 className="mt-2.5 text-[15px] font-semibold text-[#0F172A]">
          {currentStep.title}
        </h3>
        <p className="mt-1.5 text-[13px] text-[#475569] leading-relaxed">
          {currentStep.body}
        </p>

        {/* Progress Dots + Navigation */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E3E6EB] pt-3">
          <div className="flex items-center gap-1">
            {TOUR_STEPS.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                aria-label={`Go to tour step ${idx + 1}`}
                onClick={() => {
                  playClickTick(reducedMotion);
                  setStepIdx(idx);
                }}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx ? 'w-5 bg-[#0F62FE]' : 'w-2 bg-[#E3E6EB] hover:bg-[#475569]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => {
                  playClickTick(reducedMotion);
                  setStepIdx((i) => i - 1);
                }}
                className="inline-flex items-center gap-1 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (stepIdx < TOUR_STEPS.length - 1) {
                  playClickTick(reducedMotion);
                  setStepIdx((i) => i + 1);
                } else {
                  playSuccessChime(reducedMotion);
                  setStepIdx(0);
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1 rounded-[4px] bg-[#0F172A] px-3 py-1 text-[12px] font-medium text-[#F5F6F8] hover:bg-[#1E293B]"
            >
              <span>{stepIdx === TOUR_STEPS.length - 1 ? 'Finish' : 'Next'}</span>
              {stepIdx < TOUR_STEPS.length - 1 && (
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
