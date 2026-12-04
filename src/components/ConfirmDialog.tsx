import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  question?: string;
  itemDetail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title = 'Konfirmasi Hapus Data',
  question = 'Apakah Anda yakin untuk menghapus data ini?',
  itemDetail,
  confirmLabel = 'Ya, Hapus',
  cancelLabel = 'Batal',
  destructive = true,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#1a1a1a]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="w-full max-w-md bg-[#faf8f5] border border-[#1a1a1a]/20 shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {destructive && (
              <div className="w-8 h-8 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-700 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
            )}
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#1a1a1a]/50">
                Konfirmasi Tindakan
              </p>
              <h3
                id="confirm-dialog-title"
                className="font-serif text-2xl font-semibold text-[#1a1a1a] leading-tight"
              >
                {title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
            className="p-1.5 text-[#1a1a1a]/45 hover:text-[#1a1a1a] rounded-full hover:bg-[#1a1a1a]/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#1a1a1a]/80 leading-relaxed">{question}</p>

        {itemDetail && (
          <div className="px-3.5 py-2.5 bg-white/80 border border-[#1a1a1a]/12 text-xs text-[#1a1a1a]/75 leading-relaxed">
            {itemDetail}
          </div>
        )}

        <div className="pt-2 border-t border-[#1a1a1a]/10 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1a1a1a]/70 hover:text-[#1a1a1a] border border-[#1a1a1a]/20 hover:border-[#1a1a1a] rounded-full transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] font-semibold text-[#f2efeb] rounded-full transition-colors cursor-pointer whitespace-nowrap ${
              destructive
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-[#1a1a1a] hover:bg-[#2c3e50]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
