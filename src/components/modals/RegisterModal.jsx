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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#051412]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-[24px] border border-[#e9c27a]/45 bg-gradient-to-b from-[#103631] to-[#0b2724] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại đăng ký"
          className="absolute top-4 right-4 cursor-pointer rounded-lg border border-[#e9c27a]/25 bg-black/25 p-1.5 text-[#fbefd2]/75 transition hover:border-[#e9c27a]/70 hover:text-[#ffe9b0]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e9c27a]/45 bg-gradient-to-br from-[#d9452b]/35 to-[#164a42] text-[#ffe9b0]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="register-modal-title"
              className="font-['Display',serif] text-lg font-bold text-[#fbefd2]"
            >
              Đăng ký DOUBLE UP CUP 2026
            </h2>
            <p className="text-xs font-medium text-[#e9c27a]/85">
              Thịnh Yến Hợp Bích · Biểu mẫu Ban Tổ Chức
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#e9c27a]/25 bg-black/25 p-4 text-sm leading-relaxed text-[#fbefd2]/85">
          Đăng ký đội thi đấu (Nickname In-game, Tên Đội, Size Áo) qua biểu mẫu Google Forms chính thức của Ban Tổ Chức để hoàn tất ghi danh.
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full border border-[#e9c27a]/30 bg-black/25 px-4 py-2 text-xs font-semibold tracking-wider text-[#fbefd2]/85 uppercase transition hover:border-[#e9c27a]/65 hover:text-white"
          >
            Đóng
          </button>
          <a
            href="https://forms.gle/sVBBLA7wR9eocLvi8"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-full border border-[#ffe29b]/75 bg-gradient-to-b from-[#f1ca78] to-[#b57a29] px-5 py-2 text-xs font-extrabold tracking-wider text-[#1c1208] uppercase shadow-[0_6px_16px_rgba(0,0,0,0.4)] transition hover:brightness-110"
          >
            Mở Form Đăng Ký
          </a>
        </div>
      </div>
    </div>
  );
}
