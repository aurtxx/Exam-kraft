import React, { useState } from 'react';
import {
  Calculator,
  Clock,
  Lock,
  Maximize2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { MOCK_QUESTIONS, PreviewRoute } from '../mockData';

interface Props {
  onNavigate: (route: PreviewRoute) => void;
}

export const CBTExamPreview: React.FC<Props> = ({ onNavigate }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({ Q1: 'A' });
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [showFullImg, setShowFullImg] = useState(false);
  const [showCalc, setShowCalc] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [uploadPending, setUploadPending] = useState(false);

  const q = MOCK_QUESTIONS[activeIdx];

  return (
    <div className="min-h-[calc(100vh-52px)] flex flex-col bg-[#F7F6F2] animate-enter">
      {/* Top Exam Bar */}
      <div className="bg-[#14181F] text-white px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-bold text-sm md:text-base">JEE Main Full Syllabus Mock #14</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/10">
            {isOffline ? (
              <>
                <WifiOff className="w-3 h-3 text-amber-400" /> Offline • Encrypted in IndexedDB
              </>
            ) : (
              <>
                <Wifi className="w-3 h-3 text-emerald-400" /> Synced
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsOffline((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-mono"
          >
            {isOffline ? 'Simulate Online' : 'Simulate Offline'}
          </button>
          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1"
          >
            <Calculator className="w-3.5 h-3.5" /> Calc
          </button>
          <div className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] font-mono text-sm font-bold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> 02:41:18
          </div>
          <button
            type="button"
            onClick={() => {
              if (isOffline) {
                setUploadPending(true);
              } else {
                onNavigate('result');
              }
            }}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold"
          >
            Submit Exam
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid lg:grid-cols-12 gap-6">
        {/* Question Canvas */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5E2D9] shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-[#F0EDE5] pb-3">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-sm font-bold text-[#1D4ED8]">
                  Question {activeIdx + 1} of {MOCK_QUESTIONS.length}
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                  {q.section} • {q.type}
                </span>
              </div>
              <span className="font-mono text-xs font-semibold text-emerald-700">{q.marks}</span>
            </div>

            <p className="text-base md:text-lg text-slate-900 leading-relaxed font-medium">
              {q.prompt}
            </p>

            {q.hasDiagram && (
              <div className="rounded-xl border border-[#E5E2D9] bg-[#FAF9F6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs font-mono text-slate-600">{q.diagramLabel}</div>
                <button
                  type="button"
                  onClick={() => setShowFullImg(true)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-[#1D4ED8] text-xs font-semibold text-slate-800 flex items-center gap-1.5 self-start"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#1D4ED8]" /> View in full
                </button>
              </div>
            )}

            {/* Answer Input */}
            {q.options.length > 0 ? (
              <div className="space-y-2.5 pt-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                      className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all flex items-center gap-3 ${
                        selected
                          ? 'border-[#1D4ED8] bg-blue-50/70 ring-2 ring-[#1D4ED8]/15'
                          : 'border-[#E5E2D9] hover:border-slate-400 bg-white'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center ${
                          selected ? 'bg-[#1D4ED8] text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {opt.id}
                      </span>
                      <span className="text-sm font-medium text-slate-900">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="pt-2 max-w-xs">
                <label className="block text-xs font-mono uppercase text-slate-500 mb-1.5">
                  Numerical Answer
                </label>
                <input
                  type="text"
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Enter integer or decimal"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-mono text-base focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EDE5] pt-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold"
              >
                {flagged[q.id] ? 'Unmark Review' : 'Mark for Review'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setAnswers((prev) => {
                    const copy = { ...prev };
                    delete copy[q.id];
                    return copy;
                  })
                }
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold"
              >
                Clear
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={activeIdx === 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => Math.min(MOCK_QUESTIONS.length - 1, i + 1))}
                className="px-4 py-2 rounded-xl bg-[#14181F] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
              >
                Save & Next
              </button>
            </div>
          </div>
        </div>

        {/* Right Question Palette */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-[#E5E2D9] shadow-sm p-5 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">Question Palette</h3>
            <div className="grid grid-cols-4 gap-2.5">
              {MOCK_QUESTIONS.map((item, idx) => {
                const isAns = Boolean(answers[item.id]);
                const isFlag = Boolean(flagged[item.id]);
                const isCurr = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`h-10 rounded-xl font-mono text-xs font-bold transition-all ${
                      isCurr ? 'ring-2 ring-[#14181F] ring-offset-2 ' : ''
                    }${
                      isFlag
                        ? 'bg-amber-500 text-white'
                        : isAns
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] text-slate-600 border-t border-[#F0EDE5]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-emerald-600" /> Answered
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-amber-500" /> Marked
              </span>
            </div>
          </div>

          {showCalc && (
            <div className="bg-[#14181F] text-white rounded-2xl p-4 font-mono text-xs space-y-2 shadow-md">
              <div className="flex justify-between items-center text-slate-400">
                <span>Virtual Calculator</span>
                <button type="button" onClick={() => setShowCalc(false)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="bg-black/40 p-2.5 rounded-lg text-right text-base">0.8660</div>
              <div className="text-[11px] text-slate-400">sin(60°) = √3/2</div>
            </div>
          )}
        </div>
      </div>

      {/* View in Full Modal */}
      {showFullImg && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-slate-800">
                Original Full-Quality Diagram (Raw PNG)
              </span>
              <button
                type="button"
                onClick={() => setShowFullImg(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-56 rounded-xl bg-[#FAF9F6] border border-[#E5E2D9] flex items-center justify-center text-xs font-mono text-slate-500">
              [High-Resolution Original Diagram Preview]
            </div>
          </div>
        </div>
      )}

      {/* Upload Pending Offline Lock */}
      {uploadPending && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-7 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 mx-auto flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Upload Pending</h2>
            <p className="text-sm text-slate-600">
              Your encrypted responses are locked in local browser storage. Connect to the internet
              to upload and purge the local cache.
            </p>
            <button
              type="button"
              onClick={() => {
                setIsOffline(false);
                setUploadPending(false);
                onNavigate('result');
              }}
              className="w-full py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800"
            >
              Reconnect, Upload & Purge Cache
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
