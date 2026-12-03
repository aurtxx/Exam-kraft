import React from 'react';
import { ArrowLeft, Award, CheckCircle2, XCircle } from 'lucide-react';
import { MOCK_QUESTIONS, PreviewRoute } from '../mockData';

interface Props {
  onNavigate: (route: PreviewRoute) => void;
}

export const ResultPreview: React.FC<Props> = ({ onNavigate }) => {
  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-8 space-y-8 animate-enter">
      <button
        type="button"
        onClick={() => onNavigate('student')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Student Portal
      </button>

      {/* Scorecard Hero */}
      <div className="bg-white rounded-3xl border border-[#E5E2D9] p-7 md:p-9 shadow-sm grid md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-7 space-y-2">
          <span className="font-mono text-xs uppercase tracking-widest text-emerald-700 font-semibold">
            Evaluated Scorecard • Vault Unlocked
          </span>
          <h1 className="font-serif text-3xl md:text-4xl text-slate-900">
            Electrostatics & Magnetism Diagnostic
          </h1>
          <p className="text-sm text-slate-500">
            Candidate: Aarav Kulkarni • Attempted 23 / 25 questions • Time taken: 49m 12s
          </p>
        </div>
        <div className="md:col-span-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#14181F] text-white p-4">
            <div className="text-[11px] font-mono text-slate-400">TOTAL SCORE</div>
            <div className="text-2xl font-mono font-bold mt-1">84 / 100</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
            <div className="text-[11px] font-mono text-emerald-700">PERCENTILE</div>
            <div className="text-2xl font-mono font-bold text-emerald-900 mt-1 flex items-center gap-1.5">
              97.4% <Award className="w-5 h-5 text-amber-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Question Breakdown */}
      <div className="bg-white rounded-2xl border border-[#E5E2D9] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E2D9]">
          <h2 className="font-bold text-slate-900">Question-by-Question Review</h2>
        </div>
        <div className="divide-y divide-[#F0EDE5]">
          {MOCK_QUESTIONS.map((q, idx) => {
            const isCorrect = idx !== 2;
            return (
              <div key={q.id} className="px-6 py-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1D4ED8]">{q.id}</span>
                    <span className="text-xs font-medium text-slate-500">{q.section}</span>
                  </div>
                  <p className="text-sm text-slate-900 font-medium">{q.prompt}</p>
                  <p className="text-xs font-mono text-slate-500">Correct Key: {q.correct}</p>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                    isCorrect
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> +4
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" /> -1
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
