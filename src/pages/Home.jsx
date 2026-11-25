import { Sparkles } from 'lucide-react';

export default function Home() {
  return (
    <section className="relative flex min-h-[calc(100vh-8rem)] items-center justify-center overflow-hidden px-4 py-16 sm:px-6 lg:px-8">
      {/* Neon ambient glow */}
      <div className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-purple-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />

      <div className="relative w-full max-w-4xl rounded-3xl border border-purple-500/30 bg-slate-900/70 p-8 text-center shadow-[0_0_50px_rgba(168,85,247,0.18)] backdrop-blur-sm sm:p-14">
        <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold tracking-widest text-cyan-300 uppercase">
          <Sparkles className="h-3.5 w-3.5" />
          PRISMATIC NOEL CUP
        </div>

        <h1 className="bg-gradient-to-r from-purple-300 via-white to-cyan-300 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-5xl">
          Khu vực Landing Page - Sẵn sàng ghép giao diện chính
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Khung Hero nền tối đã được thiết lập sẵn với hệ thống điều hướng và dữ liệu mẫu. Bạn có thể đổ mã nguồn prototype Landing Page trực tiếp vào trang này.
        </p>
      </div>
    </section>
  );
}
