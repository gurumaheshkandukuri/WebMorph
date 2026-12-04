import React, { useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useWebMorphStore } from '../store/useWebMorphStore';

export const FooterBar: React.FC = () => {
  const { contextVector } = useWebMorphStore();
  const [policyModal, setPolicyModal] = useState<'terms' | 'privacy' | null>(null);

  return (
    <>
      <footer className="mt-10 border-t border-[#E3E6EB] bg-[#FFFFFF] text-[12px] text-[#475569]">
        <div className="mx-auto max-w-[1600px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span className="font-semibold text-[#0F172A]">WebMorph Operations</span>
            <span className="inline-flex items-center gap-1.5 text-[#166534] font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              System ready
            </span>
            <span>Scenario time: {contextVector.playhead} IST</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setPolicyModal('terms')}
              className="hover:text-[#0F172A] underline underline-offset-2"
            >
              Terms of service
            </button>
            <button
              type="button"
              onClick={() => setPolicyModal('privacy')}
              className="hover:text-[#0F172A] underline underline-offset-2"
            >
              Privacy policy
            </button>
          </div>
        </div>
      </footer>

      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <div className="w-full max-w-lg rounded-[8px] bg-[#FFFFFF] ring-1 ring-[#E3E6EB] p-5 text-[#0F172A]">
            <div className="flex items-center justify-between border-b border-[#E3E6EB] pb-3">
              <h3 id="policy-modal-title" className="text-[16px] font-semibold">
                {policyModal === 'terms' ? 'Terms of service' : 'Privacy policy'}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close policy dialog"
                className="rounded-[4px] p-1 text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-[14px] text-[#475569] leading-relaxed max-w-[65ch]">
              {policyModal === 'terms' ? (
                <>
                  <p>
                    WebMorph provides deterministic operational layout compilation and simulated payment-gateway diagnostics for demonstration and evaluation.
                  </p>
                  <p>
                    All actions that modify operational state require explicit operator confirmation and remain disabled in read-only Executive Report mode.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    WebMorph runs locally in your browser using a seeded synthetic dataset. No external telemetry, tracking cookies, or personal data are transmitted.
                  </p>
                  <p>
                    Investigation context versions and widget preferences remain strictly in local browser storage during your session.
                  </p>
                </>
              )}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-[4px] bg-[#0F62FE] px-3.5 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
