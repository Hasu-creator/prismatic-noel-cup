import { Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-[#e9c27a]/20 bg-[#081d1a]">
      <div className="site-footer-inner text-sm text-white/65">
        <div className="site-footer-brand">
          <Sparkles className="h-4 w-4 shrink-0 text-[#e9c27a] md:h-[18px] md:w-[18px]" />
          <span className="whitespace-nowrap bg-gradient-to-r from-[#fffdf7] to-[#e9c27a] bg-clip-text font-['Chonburi','Maitree',serif] font-normal tracking-wider text-transparent md:text-base">
            THỊNH YẾN HỢP BÍCH
          </span>
          <span className="hidden text-white/30 sm:inline" aria-hidden="true">
            •
          </span>
          <span className="md:text-[15px]">Giải đấu TFT Year End Party 2026</span>
        </div>
        <p className="site-footer-copy text-xs text-white/45 md:text-[13px]">
          © 2026 CLB Sinh Hoạt · Hình ảnh Teamfight Tactics thuộc về Riot Games.
        </p>
      </div>
    </footer>
  );
}
