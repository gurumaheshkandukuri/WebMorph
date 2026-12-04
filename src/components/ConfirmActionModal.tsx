import React, { useState } from 'react';
import { CloseMark } from './GeometricIcons';

interface ConfirmActionModalProps {
  isOpen: boolean;
  action: string;
  target: string;
  details: string;
  minTargetPx: number;
  requireBulkAckCount?: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  action,
  target,
  details,
  minTargetPx,
  requireBulkAckCount,
  onConfirm,
  onCancel,
}) => {
  const [bulkAckChecked, setBulkAckChecked] = useState(false);

  if (!isOpen) return null;

  const needsBulkAck = typeof requireBulkAckCount === 'number' && requireBulkAckCount > 0;
  const canConfirm = !needsBulkAck || bulkAckChecked;

  const handleCancel = () => {
    setBulkAckChecked(false);
    onCancel();
  };

  const handleConfirm = () => {
    setBulkAckChecked(false);
    onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-[2px] border border-[#141413] bg-[#F6F5F1] p-5 text-[#141413]">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#D6D2C8]">
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9A5B13]">
              [CONFIRM MUTATION]
            </span>
            <h3 id="confirm-modal-title" className="mt-0.5 text-sm font-semibold text-[#141413]">
              Confirm Mutating Action
            </h3>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-1.5 text-[#141413] hover:bg-[#E5E0D5]"
            aria-label="Close confirmation dialog"
          >
            <CloseMark className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] p-3 space-y-2">
            <div>
              <div className="font-mono text-[10px] uppercase text-[#59564F]">Action</div>
              <div className="mt-0.5 font-semibold text-[#9A5B13]">{action}</div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase text-[#59564F]">Target</div>
              <div className="mt-0.5 font-medium text-[#141413]">{target}</div>
            </div>
          </div>
          <p className="text-[#52504A] leading-relaxed">{details}</p>

          {needsBulkAck && (
            <label className="flex items-start gap-2 rounded-[2px] border border-[#9A5B13] bg-[#EFECE6] p-2.5 text-xs font-medium text-[#141413] cursor-pointer">
              <input
                type="checkbox"
                data-testid="wm-k1-bulk-ack"
                checked={bulkAckChecked}
                onChange={(e) => setBulkAckChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#141413]"
              />
              <span className="tabular-nums">
                [K1] Apply to all {requireBulkAckCount.toLocaleString('en-IN')} transactions in the
                window (Step 1 cluster selection skipped)
              </span>
            </label>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCancel}
            style={{ minHeight: `${minTargetPx}px` }}
            className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] px-3.5 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#E5E0D5]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            style={{ minHeight: `${minTargetPx}px` }}
            className="rounded-[2px] border border-[#141413] bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-[#F6F5F1] hover:bg-[#2A2A27] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Confirm &amp; Execute
          </button>
        </div>
      </div>
    </div>
  );
};
