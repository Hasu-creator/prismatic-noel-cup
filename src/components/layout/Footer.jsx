import { Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-purple-500/20 bg-slate-950">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-center text-sm text-slate-400 sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <span className="font-semibold text-slate-200">PRISMATIC NOEL CUP</span>
          <span className="text-slate-600">•</span>
          <span>Giải đấu mùa lễ hội</span>
        </div>
        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} PRISMATIC NOEL. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
