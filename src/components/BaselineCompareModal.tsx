import React from 'react';
import { useWebMorphStore } from '../store/useWebMorphStore';
import { CloseMark } from './GeometricIcons';

export const BaselineCompareModal: React.FC = () => {
  const {
    compareModalOpen,
    setCompareModalOpen,
    intentText,
    plan,
    contextVector,
    trace,
  } = useWebMorphStore();

  if (!compareModalOpen) return null;

  const wmVisibleCount = plan.arrangement.slots.length;
  const wmEstimatedClicks =
    plan.playbook_id === 'A'
      ? 4
      : plan.playbook_id === 'B'
      ? 2
      : plan.playbook_id === 'C'
      ? 1
      : 12;

  const rows = [
    {
      metric: 'Visible Widget Count',
      staticDash: '20 (fixed)',
      cssResponsive: '20 (reflowed)',
      webMorph: `${wmVisibleCount} active (${plan.arrangement.parked.length} parked)`,
    },
    {
      metric: 'Estimated Clicks to Resolution',
      staticDash: '12 - 16 clicks',
      cssResponsive: '12 - 16 clicks',
      webMorph: `${wmEstimatedClicks} clicks (pre-filled P5)`,
    },
    {
      metric: 'Information Hierarchy',
      staticDash: 'Flat 4-col grid (equal weight)',
      cssResponsive: 'Stacking order only (viewport)',
      webMorph: `Ranked by R, B, A, U, D (${plan.archetype})`,
    },
    {
      metric: 'Structural Morph Behavior',
      staticDash: 'None (manual hunting)',
      cssResponsive: 'Column wrapping only',
      webMorph: `Playbook ${plan.playbook_id} (${trace.header.parse_tier.split(':')[0]})`,
    },
    {
      metric: 'Urgency & A11y Adaptation',
      staticDash: 'Static alerts only',
      cssResponsive: 'Media queries only',
      webMorph: `A > V > U > Playbook (x=${contextVector.x.toFixed(2)}, ${contextVector.urgency_band})`,
    },
    {
      metric: 'Mutating Control Safety',
      staticDash: 'All buttons exposed',
      cssResponsive: 'All buttons exposed',
      webMorph: plan.navigation.read_only
        ? 'Read-only: * controls stripped'
        : 'Confirm modal + E5 stale gate',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className="w-full max-w-3xl rounded-[2px] border border-[#141413] bg-[#F6F5F1] p-5 text-[#141413]">
        <div className="flex items-start justify-between gap-3 border-b border-[#D6D2C8] pb-3">
          <div>
            <div className="font-mono text-[10px] font-semibold uppercase text-[#59564F]">
              [JUDGE BASELINE COMPARISON]
            </div>
            <h3 id="compare-modal-title" className="mt-0.5 text-sm font-semibold text-[#141413]">
              Compare vs. Static UI: &ldquo;{intentText || 'Default 20-Widget Dashboard'}&rdquo;
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setCompareModalOpen(false)}
            aria-label="Close baseline comparison"
            className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-1.5 text-[#141413] hover:border-[#141413]"
          >
            <CloseMark className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-[2px] border border-[#D6D2C8]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-[#D6D2C8] bg-[#EFECE6] font-mono text-[11px] uppercase tracking-wider text-[#59564F]">
              <tr>
                <th className="px-3 py-2 font-semibold text-[#141413]">Dimension</th>
                <th className="px-3 py-2 font-semibold">Static 20-Widget Dashboard</th>
                <th className="px-3 py-2 font-semibold">CSS Responsive</th>
                <th className="px-3 py-2 font-semibold text-[#1B5E3A]">WebMorph (Compiled)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6D2C8] bg-[#F6F5F1]">
              {rows.map((r) => (
                <tr key={r.metric}>
                  <td className="px-3 py-2 font-medium text-[#141413]">{r.metric}</td>
                  <td className="px-3 py-2 text-[#52504A]">{r.staticDash}</td>
                  <td className="px-3 py-2 text-[#52504A]">{r.cssResponsive}</td>
                  <td className="px-3 py-2 font-mono text-[11px] font-semibold text-[#1B5E3A]">
                    {r.webMorph}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px] text-[#52504A]">
          <span className="font-mono">
            Active Viewport: {contextVector.viewport} | Compile Hash: {trace.header.output_hash}
          </span>
          <button
            type="button"
            onClick={() => setCompareModalOpen(false)}
            className="rounded-[2px] border border-[#141413] bg-[#141413] px-3.5 py-1.5 text-xs font-medium text-[#F6F5F1] hover:bg-[#2A2A27]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
