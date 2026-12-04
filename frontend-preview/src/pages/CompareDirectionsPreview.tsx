import React, { useState } from 'react';
import { Check, Clock, Command, Maximize2, ShieldAlert, Wifi } from 'lucide-react';
import { PreviewRoute } from '../mockData';

interface Props {
  onNavigate: (route: PreviewRoute) => void;
}

export const CompareDirectionsPreview: React.FC<Props> = ({ onNavigate }) => {
  const [selectedOpt, setSelectedOpt] = useState('B');

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8 animate-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-300 pb-5">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-blue-700 font-bold">
            Live Web Comparison • 3 Design Directions
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 mt-1">
            Compare Direction A vs Direction B (Recommended) vs Direction C
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Same CBT Exam Question &amp; Admin/Teacher controls rendered in all three visual systems side-by-side.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('cbt')}
          className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-bold hover:bg-blue-700"
        >
          Open Full Interactive Screens →
        </button>
      </div>

      {/* 3-Column Side-by-Side Comparison */}
      <div className="grid lg:grid-cols-3 gap-6 items-stretch">
        {/* Direction A */}
        <div className="rounded-2xl border border-[#E5E2D9] bg-[#F7F6F2] p-5 flex flex-col justify-between space-y-4 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Direction A
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#E5E2D9] text-slate-600">
                Editorial Calm
              </span>
            </div>
            <h2 className="font-serif text-2xl text-[#14181F]">Editorial Academic Precision</h2>
            <p className="text-xs text-slate-600">
              Warm ivory canvas, soft borders, Instrument Serif headings. Feels like a refined
              reading journal.
            </p>

            {/* Mini Mockup */}
            <div className="rounded-xl bg-white border border-[#E5E2D9] overflow-hidden shadow-sm">
              <div className="bg-[#14181F] text-white px-3 py-2 flex items-center justify-between text-[11px]">
                <span className="font-medium">JEE Mock #14</span>
                <span className="font-mono text-emerald-300">02:41:18</span>
              </div>
              <div className="p-3.5 space-y-2.5">
                <div className="font-serif text-base text-[#14181F]">Question 7 of 75</div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Find displacement between t = 1 s and t = 2 s for v(t) = 2t² − 3t + 1.
                </p>
                {['5/3 m', '7/6 m'].map((opt, idx) => (
                  <div
                    key={opt}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs ${
                      idx === 1
                        ? 'border-[#1D4ED8] bg-blue-50/50 text-[#14181F] font-semibold'
                        : 'border-[#E5E2D9] text-slate-700'
                    }`}
                  >
                    {idx === 0 ? 'A)' : 'B)'} {opt}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-600 border-t border-[#E5E2D9] pt-3">
            <strong>Trade-off:</strong> Warm &amp; calm, but lower contrast on cheap lab monitors and
            less urgent for timed exams.
          </div>
        </div>

        {/* Direction B — Recommended */}
        <div className="rounded-xl border-2 border-[#2563EB] bg-[#F1F5F9] p-5 flex flex-col justify-between space-y-4 shadow-md relative">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                Direction B • Recommended
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#0F172A] text-white font-semibold flex items-center gap-1">
                <Check className="w-3 h-3 text-emerald-400" /> Alert NTA Mode
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-[#0F172A] tracking-tight">
              High-Contrast NTA Utility
            </h2>
            <p className="text-xs text-[#475569]">
              Cool slate + stark white + deep navy `#0F172A` bars + crisp `#CBD5E1` borders. Keeps
              candidates alert and focused.
            </p>

            {/* Mini Mockup */}
            <div className="rounded-lg bg-white border border-[#CBD5E1] overflow-hidden shadow-sm">
              <div className="bg-[#0F172A] text-white px-3 py-2 flex items-center justify-between text-[11px]">
                <span className="font-bold flex items-center gap-1.5">
                  <Wifi className="w-3 h-3 text-emerald-400" /> JEE MOCK #14
                </span>
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#DC2626] text-white flex items-center gap-1">
                  <Clock className="w-3 h-3" /> 04:12
                </span>
              </div>
              <div className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#0F172A]">Q.07 • +4 / -1</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 border border-[#CBD5E1] flex items-center gap-1">
                    <Maximize2 className="w-2.5 h-2.5 text-[#2563EB]" /> View in full
                  </span>
                </div>
                <p className="text-xs text-[#0F172A] font-medium leading-snug">
                  Find displacement between t = 1 s and t = 2 s for v(t) = 2t² − 3t + 1.
                </p>
                {['A) 5/3 m', 'B) 7/6 m'].map((opt) => {
                  const isSel = opt.startsWith(selectedOpt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedOpt(opt[0])}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        isSel
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#0F172A]'
                          : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
                <div className="flex gap-1.5 pt-1">
                  <span className="w-6 h-6 rounded bg-[#16A34A] text-white font-mono text-[10px] font-bold flex items-center justify-center">
                    1
                  </span>
                  <span className="w-6 h-6 rounded bg-[#DC2626] text-white font-mono text-[10px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <span className="w-6 h-6 rounded bg-[#7C3AED] text-white font-mono text-[10px] font-bold flex items-center justify-center">
                    3
                  </span>
                  <span className="w-6 h-6 rounded bg-[#E2E8F0] text-[#0F172A] font-mono text-[10px] font-bold flex items-center justify-center">
                    4
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-[#0F172A] border-t border-[#CBD5E1] pt-3">
            <strong>Why Recommended:</strong> Best contrast on lab monitors, instant NTA muscle
            memory, and subconscious exam alertness.
          </div>
        </div>

        {/* Direction C */}
        <div className="rounded-xl border border-slate-300 bg-slate-50 p-5 flex flex-col justify-between space-y-4 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Direction C
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-medium">
                Power Workspace
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">Command-First Split</h2>
            <p className="text-xs text-slate-600">
              Slim icon rail, <code className="font-mono">Cmd+K</code> bar, and master-detail split
              on every screen.
            </p>

            {/* Mini Mockup */}
            <div className="rounded-lg bg-white border border-slate-300 overflow-hidden shadow-sm">
              <div className="bg-slate-900 text-slate-200 px-3 py-2 flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 font-mono">
                  <Command className="w-3 h-3" /> Cmd+K Jump
                </span>
                <span className="text-amber-300 font-mono">Split Mode</span>
              </div>
              <div className="grid grid-cols-12 min-h-[168px]">
                <div className="col-span-4 bg-slate-100 border-r border-slate-200 p-2 space-y-1.5 text-[10px]">
                  <div className="p-1.5 rounded bg-white border border-blue-500 font-semibold">
                    Q.07 Physics
                  </div>
                  <div className="p-1.5 rounded bg-white/60 text-slate-600">Q.08 Chem</div>
                  <div className="p-1.5 rounded bg-white/60 text-slate-600">Q.09 Maths</div>
                </div>
                <div className="col-span-8 p-3 space-y-2 text-xs">
                  <div className="font-bold text-slate-900">Inline Inspector</div>
                  <p className="text-[11px] text-slate-600">
                    Fastest for teachers curating 180-question banks, denser for students.
                  </p>
                  <div className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200">
                    <ShieldAlert className="w-3 h-3" /> Steeper learning curve
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-3">
            <strong>Trade-off:</strong> Great for power users, but adds visual density that can
            distract first-time candidates.
          </div>
        </div>
      </div>
    </div>
  );
};
