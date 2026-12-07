import { Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-[#e9c27a]/20 bg-[#081d1a]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-center text-sm text-white/65 sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <Sparkles className="h-4 w-4 text-[#e9c27a]" />
          <span className="bg-gradient-to-r from-[#fffdf7] to-[#e9c27a] bg-clip-text font-['Display',serif] font-bold tracking-wider text-transparent">
            THỊNH YẾN HỢP BÍCH
          </span>
          <span className="text-white/30">•</span>
          <span>Giải đấu TFT Year End Party 2026</span>
        </div>
        <p className="text-xs text-white/45">
          © 2026 CLB Sinh Hoạt · Hình ảnh Teamfight Tactics thuộc về Riot Games.
        </p>
      </div>
    </footer>
  );
}
