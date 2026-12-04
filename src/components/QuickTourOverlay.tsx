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
  cx: number;
  cy: number;
  r: number;
  top: number;
  left: number;
  width: number;
  height: number;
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
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      const r = Math.max(30, Math.min(180, Math.hypot(box.width, box.height) / 2 + 12));
      setRect({
        cx,
        cy,
        r,
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
      });
    };

    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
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

  const cardWidth = 340;
  const cardLeft = rect
    ? Math.max(16, Math.min(vw - cardWidth - 16, rect.cx - cardWidth / 2))
    : Math.max(16, vw / 2 - cardWidth / 2);
  const cardTop = rect
    ? rect.cy + rect.r + 220 < vh
      ? rect.cy + rect.r + 18
      : Math.max(16, rect.cy - rect.r - 210)
    : Math.max(16, vh / 2 - 110);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="WebMorph Quick Tour"
      data-testid="wm-quick-tour"
      className="fixed inset-0 z-50"
    >
      {/* VLC-style Dimmed Backdrop with Circular Cutout Mask */}
      <svg className="fixed inset-0 h-full w-full pointer-events-auto" onClick={onClose}>
        <defs>
          <mask id="wm-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {rect && (
              <circle cx={rect.cx} cy={rect.cy} r={rect.r} fill="black" />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.52)"
          mask="url(#wm-tour-spotlight-mask)"
        />
      </svg>

      {/* Animated Circle Spotlight Rings Around Focused Button */}
      {rect && (
        <div
          className="pointer-events-none fixed"
          style={{
            left: rect.cx - rect.r,
            top: rect.cy - rect.r,
            width: rect.r * 2,
            height: rect.r * 2,
          }}
        >
          <motion.div
            key={`ring-inner-${currentStep.id}`}
            initial={reducedMotion ? false : { scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
            className="h-full w-full rounded-full border-2 border-[#0F62FE]"
          />
          {!reducedMotion && (
            <motion.div
              key={`ring-pulse-${currentStep.id}`}
              animate={{ scale: [1, 1.14, 1], opacity: [0.75, 0.15, 0.75] }}
              transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full border border-[#0F62FE]"
            />
          )}
        </div>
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
            <span>{currentStep.badge}</span>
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
