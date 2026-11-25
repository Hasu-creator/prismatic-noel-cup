import { Trophy } from 'lucide-react';
import { teams } from '../data/mockData';

export default function Leaderboard() {
  return (
    <section className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
      <div className="w-full max-w-2xl rounded-3xl border border-purple-500/30 bg-slate-900/70 p-8 text-center shadow-[0_0_40px_rgba(168,85,247,0.15)] sm:p-12">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/40 bg-gradient-to-br from-purple-600/30 to-cyan-500/30 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.3)]">
          <Trophy className="h-7 w-7" />
        </div>

        <h1 className="bg-gradient-to-r from-purple-300 to-cyan-300 bg-clip-text text-2xl font-bold text-transparent sm:text-3xl">
          Bảng điểm - Sắp ra mắt
        </h1>

        <p className="mt-3 text-sm text-slate-400 sm:text-base">
          Giao diện xếp hạng và điểm số các đội thi đang được phát triển. Hiện đã kết nối sẵn dữ liệu mẫu gồm{' '}
          <span className="font-semibold text-cyan-300">{teams.length} đội</span> trong{' '}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-purple-300">
            src/data/mockData.js
          </code>
          .
        </p>
      </div>
    </section>
  );
}
