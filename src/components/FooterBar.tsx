import React, { useState } from 'react';
import { useWebMorphStore } from '../store/useWebMorphStore';
import { CloseMark } from './GeometricIcons';

export const FooterBar: React.FC = () => {
  const { contextVector } = useWebMorphStore();
  const [policyModal, setPolicyModal] = useState<'terms' | 'privacy' | null>(null);

  return (
    <>
      <footer className="mt-8 border-t border-[#D6D2C8] bg-[#EFECE6] text-[11px] text-[#52504A]">
        <div className="mx-auto max-w-[1600px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 tabular-nums">
            <span className="font-semibold text-[#141413]">WebMorph Operations</span>
            <span className="text-[#1B5E3A] font-medium">System Ready</span>
            <span>Active Window: {contextVector.playhead} IST</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setPolicyModal('terms')}
              className="underline underline-offset-2 hover:text-[#141413]"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => setPolicyModal('privacy')}
              className="underline underline-offset-2 hover:text-[#141413]"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <div className="w-full max-w-lg rounded-[2px] border border-[#141413] bg-[#F6F5F1] p-5 text-[#141413]">
            <div className="flex items-center justify-between border-b border-[#D6D2C8] pb-2.5">
              <h3 id="policy-modal-title" className="text-sm font-semibold">
                {policyModal === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close policy dialog"
                className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-1 hover:bg-[#E5E0D5]"
              >
                <CloseMark className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs text-[#52504A] leading-relaxed">
              {policyModal === 'terms' ? (
                <>
                  <p>
                    WebMorph provides deterministic operational layout compilation and simulated payment-gateway diagnostics for Milestone 1 evaluation.
                  </p>
                  <p>
                    All mutating controls (*) require explicit operator confirmation and remain disabled in read-only Executive Report mode.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    WebMorph Milestone 1 runs locally in your browser using a seeded synthetic dataset. No external telemetry, tracking cookies, or PII are transmitted.
                  </p>
                  <p>
                    Investigation context versions and affinity weights remain strictly in local client memory during your session.
                  </p>
                </>
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1 text-xs font-medium text-[#F6F5F1]"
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
