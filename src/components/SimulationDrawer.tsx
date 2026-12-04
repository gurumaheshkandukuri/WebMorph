import React from 'react';
import { Monitor, RotateCcw, Smartphone, Tablet, X } from 'lucide-react';
import { useWebMorphStore } from '../store/useWebMorphStore';
import type { PlayheadId, ViewportClass } from '../types/webmorph';

interface SimulationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onResetDraftIntent: () => void;
}

const SCENARIO_TIMES: Array<{ id: PlayheadId; label: string; summary: string }> = [
  { id: '10:30', label: '10:30 Mild', summary: '3.0% failure rate, issuer maintenance' },
  { id: '11:50', label: '11:50 High', summary: '5.4% failure rate, PayNova latency spike' },
  { id: '12:15', label: '12:15 Critical', summary: '6.8% failure rate, active P1 incident' },
];

export const SimulationDrawer: React.FC<SimulationDrawerProps> = ({
  isOpen,
  onClose,
  onResetDraftIntent,
}) => {
  const {
    contextVector,
    plan,
    setPlayhead,
    setViewport,
    setCompareModalOpen,
    resetLearnedWeights,
    resetDashboard,
  } = useWebMorphStore();

  if (!isOpen) return null;

  const minTarget = plan.density_controls.min_target_px;

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-[#0F172A]/20 backdrop-blur-sm transition-opacity"
      />
      <aside
        aria-label="Simulation drawer"
        className="fixed inset-y-0 right-0 z-40 w-full max-w-sm bg-[#FFFFFF] ring-1 ring-[#E3E6EB] flex flex-col"
      >
      <div className="flex items-start justify-between gap-3 border-b border-[#E3E6EB] px-5 py-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Simulation controls</h2>
          <p className="mt-0.5 text-[12px] text-[#475569]">
            Demo tooling for testing scenario time, viewports, and baselines.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close simulation drawer"
          className="rounded-[4px] p-1.5 text-[#475569] hover:bg-[#F0F2F5] hover:text-[#0F172A]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6 text-[14px]">
        {/* Scenario time */}
        <section className="space-y-2.5">
          <h3 className="text-[13px] font-semibold text-[#0F172A]">Scenario time</h3>
          <div className="space-y-2">
            {SCENARIO_TIMES.map((item) => {
              const active = contextVector.playhead === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPlayhead(item.id)}
                  style={{ minHeight: `${minTarget}px` }}
                  className={`w-full rounded-[4px] border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-[#0F62FE] bg-[#0F62FE]/5 text-[#0F172A]'
                      : 'border-[#E3E6EB] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F5F6F8]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium tabular-nums">{item.label}</span>
                    {active && (
                      <span className="rounded-full bg-[#0F62FE] px-2 py-0.5 text-[11px] font-medium text-[#FFFFFF]">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#475569]">{item.summary}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Viewport */}
        <section className="space-y-2.5">
          <h3 className="text-[13px] font-semibold text-[#0F172A]">Viewport simulator</h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'desktop', label: 'Desktop', icon: Monitor },
                { id: 'tablet', label: 'Tablet', icon: Tablet },
                { id: 'mobile', label: 'Mobile', icon: Smartphone },
              ] as Array<{ id: ViewportClass; label: string; icon: React.FC<{ className?: string; strokeWidth?: number }> }>
            ).map((vp) => {
              const Icon = vp.icon;
              const active = contextVector.viewport === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewport(vp.id)}
                  style={{ minHeight: `${minTarget}px` }}
                  className={`inline-flex flex-col items-center justify-center gap-1 rounded-[4px] border px-2 py-2 text-[12px] font-medium transition-colors ${
                    active
                      ? 'border-[#0F62FE] bg-[#0F62FE] text-[#FFFFFF]'
                      : 'border-[#E3E6EB] bg-[#FFFFFF] text-[#475569] hover:text-[#0F172A] hover:bg-[#F5F6F8]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  <span>{vp.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Baseline & Reset actions */}
        <section className="space-y-2.5 border-t border-[#E3E6EB] pt-5">
          <h3 className="text-[13px] font-semibold text-[#0F172A]">Baselines and state</h3>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setCompareModalOpen(true);
                onClose();
              }}
              style={{ minHeight: `${minTarget}px` }}
              className="w-full rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-2 text-left text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
            >
              Compare vs. Static UI
            </button>
            <button
              type="button"
              onClick={resetLearnedWeights}
              style={{ minHeight: `${minTarget}px` }}
              className="w-full rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-2 text-left text-[13px] font-medium text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
            >
              Reset learned weights
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDraftIntent();
                resetDashboard();
              }}
              style={{ minHeight: `${minTarget}px` }}
              className="inline-flex w-full items-center gap-2 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-2 text-left text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
            >
              <RotateCcw className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
              <span>Reset to default 20-widget dashboard</span>
            </button>
          </div>
        </section>
      </div>
      </aside>
    </>
  );
};
