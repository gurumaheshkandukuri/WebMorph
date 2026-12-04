import React from 'react';
import { X } from 'lucide-react';
import { useWebMorphStore } from '../store/useWebMorphStore';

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
      metric: 'Visible widget count',
      staticDash: '20 (fixed)',
      cssResponsive: '20 (reflowed)',
      webMorph: `${wmVisibleCount} active (${plan.arrangement.parked.length} hidden)`,
    },
    {
      metric: 'Estimated clicks to resolution',
      staticDash: '12 to 16 clicks',
      cssResponsive: '12 to 16 clicks',
      webMorph: `${wmEstimatedClicks} clicks (pre-filled actions)`,
    },
    {
      metric: 'Information hierarchy',
      staticDash: 'Flat 4-column grid',
      cssResponsive: 'Stacking order only',
      webMorph: `Ranked by role, urgency, and context`,
    },
    {
      metric: 'Structural morph behavior',
      staticDash: 'None (manual scanning)',
      cssResponsive: 'Column wrapping only',
      webMorph: `Dedicated workflow (${plan.archetype.replace('_', ' ')})`,
    },
    {
      metric: 'Urgency and accessibility adaptation',
      staticDash: 'Static alerts only',
      cssResponsive: 'Media queries only',
      webMorph: `Automated priority overrides (${contextVector.urgency_band})`,
    },
    {
      metric: 'Data-changing control safety',
      staticDash: 'All buttons exposed',
      cssResponsive: 'All buttons exposed',
      webMorph: plan.navigation.read_only
        ? 'Read-only: mutating controls removed'
        : 'Confirmation dialog and stale-context guard',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className="w-full max-w-3xl rounded-[8px] bg-[#FFFFFF] ring-1 ring-[#E3E6EB] p-5 text-[#0F172A]">
        <div className="flex items-start justify-between gap-3 border-b border-[#E3E6EB] pb-3">
          <div>
            <div className="text-[12px] font-medium text-[#475569]">Baseline comparison</div>
            <h3 id="compare-modal-title" className="mt-0.5 text-[16px] font-semibold text-[#0F172A]">
              Compare vs. Static UI: &ldquo;{intentText || 'Operations overview'}&rdquo;
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setCompareModalOpen(false)}
            aria-label="Close baseline comparison"
            className="rounded-[4px] p-1 text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-[8px] border border-[#E3E6EB]">
          <table className="w-full text-left text-[13px] tabular-nums">
            <thead className="border-b border-[#E3E6EB] bg-[#F5F6F8] text-[12px] font-medium text-[#475569]">
              <tr>
                <th className="px-3 py-2.5">Dimension</th>
                <th className="px-3 py-2.5">Static 20-widget dashboard</th>
                <th className="px-3 py-2.5">CSS responsive</th>
                <th className="px-3 py-2.5 text-[#0F62FE]">WebMorph</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E6EB] bg-[#FFFFFF]">
              {rows.map((r) => (
                <tr key={r.metric}>
                  <td className="px-3 py-2.5 font-medium text-[#0F172A]">{r.metric}</td>
                  <td className="px-3 py-2.5 text-[#475569]">{r.staticDash}</td>
                  <td className="px-3 py-2.5 text-[#475569]">{r.cssResponsive}</td>
                  <td className="px-3 py-2.5 font-medium text-[#166534]">{r.webMorph}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between text-[12px] text-[#475569]">
          <span>
            Active viewport: {contextVector.viewport} (Plan hash:{' '}
            <code className="font-mono text-[#0F172A]">{trace.header.output_hash}</code>)
          </span>
          <button
            type="button"
            onClick={() => setCompareModalOpen(false)}
            className="rounded-[4px] bg-[#0F62FE] px-3.5 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
