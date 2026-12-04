import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-[8px] bg-[#FFFFFF] ring-1 ring-[#E3E6EB] p-5 text-[#0F172A]">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E3E6EB]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[#92400E] shrink-0" strokeWidth={1.5} />
            <h3 id="confirm-modal-title" className="text-[16px] font-semibold text-[#0F172A]">
              Confirm operational action
            </h3>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-[4px] p-1 text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-[14px]">
          <div className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-3 space-y-2">
            <div>
              <div className="text-[12px] font-medium text-[#475569]">Action</div>
              <div className="mt-0.5 text-[14px] font-semibold text-[#0F172A]">{action}</div>
            </div>
            <div>
              <div className="text-[12px] font-medium text-[#475569]">Target</div>
              <div className="mt-0.5 text-[13px] font-medium text-[#0F172A]">{target}</div>
            </div>
          </div>
          <p className="text-[13px] text-[#475569] leading-relaxed">{details}</p>

          {needsBulkAck && (
            <label className="flex items-start gap-2.5 rounded-[4px] border border-[#FDE68A] bg-[#FEF3C7] p-3 text-[13px] font-medium text-[#92400E] cursor-pointer">
              <input
                type="checkbox"
                data-testid="wm-k1-bulk-ack"
                checked={bulkAckChecked}
                onChange={(e) => setBulkAckChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#0F62FE]"
              />
              <span className="tabular-nums">
                Apply to all {requireBulkAckCount.toLocaleString('en-IN')} transactions in the
                window (cluster selection was skipped)
              </span>
            </label>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCancel}
            style={{ minHeight: `${minTargetPx}px` }}
            className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            style={{ minHeight: `${minTargetPx}px` }}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0F62FE] px-3.5 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
            <span>Confirm and execute</span>
          </button>
        </div>
      </div>
    </div>
  );
};
