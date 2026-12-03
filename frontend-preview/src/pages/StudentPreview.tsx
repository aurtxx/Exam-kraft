import React from 'react';
import { Award, Clock, HardDriveDownload, PlayCircle, Wifi } from 'lucide-react';
import { MOCK_EXAMS, PreviewRoute } from '../mockData';

interface Props {
  onNavigate: (route: PreviewRoute) => void;
}

export const StudentPreview: React.FC<Props> = ({ onNavigate }) => {
  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-8 space-y-8 animate-enter">
      {/* Banner */}
      <div className="bg-[#14181F] text-[#F7F6F2] rounded-3xl p-7 md:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-md">
        <div className="space-y-2">
          <span className="font-mono text-xs uppercase tracking-widest text-amber-300">
            Candidate Portal • JEE 2026 Alpha
          </span>
          <h1 className="font-serif text-3xl md:text-4xl">Welcome back, Aarav Kulkarni</h1>
          <p className="text-sm text-slate-300 max-w-xl">
            Your active examination preloads encrypted questions and WebP diagrams into your
            browser cache so brief internet drops never interrupt your attempt.
          </p>
        </div>
        <div className="flex items-center gap-3 bg-white/10 border border-white/15 rounded-2xl px-4 py-3 text-xs">
          <Wifi className="w-4 h-4 text-emerald-400" />
          <div>
            <div className="font-semibold">Sync Manager Ready</div>
            <div className="text-slate-300 font-mono">AES-GCM Local Cache Armed</div>
          </div>
        </div>
      </div>

      {/* Exam Cards */}
      <div className="grid md:grid-cols-3 gap-5">
        {MOCK_EXAMS.map((exam) => (
          <div
            key={exam.id}
            className="bg-white rounded-2xl border border-[#E5E2D9] p-6 shadow-sm flex flex-col justify-between space-y-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                    exam.status === 'LIVE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : exam.status === 'UPCOMING'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {exam.status}
                </span>
                {exam.cachedOffline && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                    <HardDriveDownload className="w-3.5 h-3.5 text-[#1D4ED8]" /> Preloaded
                  </span>
                )}
              </div>
              <h2 className="font-bold text-slate-900 text-lg leading-snug">{exam.title}</h2>
              <p className="text-xs text-slate-500">{exam.pattern}</p>
              <div className="flex items-center gap-4 text-xs font-mono text-slate-600 pt-1">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {exam.durationMin}m
                </span>
                <span>{exam.questionsCount} Qs</span>
                <span>{exam.totalMarks} Marks</span>
              </div>
            </div>

            {exam.status === 'LIVE' ? (
              <button
                type="button"
                onClick={() => onNavigate('cbt')}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <PlayCircle className="w-4 h-4" /> Enter CBT Exam Room
              </button>
            ) : exam.status === 'COMPLETED' ? (
              <button
                type="button"
                onClick={() => onNavigate('result')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Award className="w-4 h-4 text-amber-600" /> View Scorecard ({exam.score})
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-400 text-sm font-semibold cursor-not-allowed"
              >
                {exam.window}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
