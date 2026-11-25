import { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';

export default function RegisterModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-purple-500/35 bg-slate-900 p-6 shadow-[0_0_40px_rgba(168,85,247,0.3)]"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại đăng ký"
          className="absolute top-4 right-4 cursor-pointer rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-400 transition hover:border-cyan-400/50 hover:text-cyan-300"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/40 bg-gradient-to-br from-purple-600/30 to-cyan-500/30 text-cyan-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 id="register-modal-title" className="text-lg font-bold text-white">
              Đăng ký tham gia PRISMATIC NOEL
            </h2>
            <p className="text-xs text-cyan-300/80">Biểu mẫu giữ chỗ (Placeholder)</p>
          </div>
        </div>

        <div className="rounded-xl border border-dashed border-purple-500/30 bg-slate-950/60 p-4 text-sm leading-relaxed text-slate-300">
          Khu vực biểu mẫu đăng ký đội thi đang được hoàn thiện. Bạn có thể đóng popup này để tiếp tục trải nghiệm khung điều hướng của giải đấu.
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-gradient-to-r from-purple-600 to-cyan-500 px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
