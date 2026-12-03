import React, { useState } from 'react';
import { CheckCircle2, Crop, Lock, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { MOCK_TEACHER_CAPTURES } from '../mockData';

export const TeacherPreview: React.FC = () => {
  const [selectedType, setSelectedType] = useState<string>('');
  const [answerKey, setAnswerKey] = useState<string>('');
  const [batchUploaded, setBatchUploaded] = useState(false);

  const canProceed = selectedType.trim() !== '' && answerKey.trim() !== '';

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8 animate-enter">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E2D9] pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-emerald-700 font-semibold">
            Teacher Question Studio • FACULTY
          </span>
          <h1 className="font-serif text-3xl md:text-4xl text-slate-900 mt-1">
            Question Upload, Type Gate & Encrypted Keys
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Scoped strictly to authoring questions, editing diagrams, and sealing answer keys.
          </p>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          <ShieldCheck className="w-4 h-4" /> Org Public Key Loaded • Keys Encrypted Locally
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Interactive Floating Helper Simulator */}
        <div className="lg:col-span-5 bg-[#14181F] text-[#F7F6F2] rounded-2xl p-6 space-y-5 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crop className="w-4 h-4 text-emerald-400" />
              <span className="font-mono text-xs uppercase tracking-wider text-emerald-300">
                Desktop Capture Helper Preview
              </span>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/10">Enter = Confirm</span>
          </div>

          <div className="rounded-xl border border-dashed border-white/25 bg-white/5 p-4 text-center space-y-2">
            <div className="text-xs font-mono text-slate-300">Captured Region: q004_optics_prism.png</div>
            <div className="text-[11px] text-slate-400">
              Saved to <code className="text-amber-300">tmp/</code> → Raw PNG (580 KB) + WebP (16 KB)
            </div>
          </div>

          {/* Mandatory Gate */}
          <div className="space-y-3 bg-white/5 rounded-xl p-4 border border-white/10">
            <div className="text-xs font-semibold text-amber-300">
              Mandatory Gate: Select Type & Answer Key to unlock Next
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                1. Question Type *
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#1F2530] border border-white/15 text-sm text-white"
              >
                <option value="">-- Select Question Type --</option>
                <option value="MCQ_SINGLE">MCQ_SINGLE (Single Correct)</option>
                <option value="MCQ_MULTI">MCQ_MULTI (Multiple Correct)</option>
                <option value="NUMERICAL">NUMERICAL (Integer / Decimal)</option>
                <option value="SUBJECTIVE">SUBJECTIVE (Descriptive)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                2. Answer Key (Encrypted with Teacher + Admin Key) *
              </label>
              <input
                type="text"
                placeholder="e.g. A or 42.5"
                value={answerKey}
                onChange={(e) => setAnswerKey(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#1F2530] border border-white/15 text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={!canProceed}
                onClick={() => setBatchUploaded(true)}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  canProceed
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                {canProceed ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                {canProceed ? 'Save & Next Question' : 'Blocked Until Type + Key Set'}
              </button>
            </div>
          </div>

          {batchUploaded && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs flex items-center gap-2">
              <Trash2 className="w-4 h-4 shrink-0" />
              Uploaded ZIP with encrypted manifest; local <code className="font-mono">tmp/</code> wiped.
            </div>
          )}
        </div>

        {/* Question Bank Curation Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5E2D9] shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-6 py-4 border-b border-[#E5E2D9] flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Captured & Curated Questions</h2>
              <button
                type="button"
                onClick={() => setBatchUploaded(true)}
                className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-blue-700"
              >
                <UploadCloud className="w-3.5 h-3.5" /> Upload ZIP / Excel
              </button>
            </div>
            <div className="divide-y divide-[#F0EDE5]">
              {MOCK_TEACHER_CAPTURES.map((item) => (
                <div key={item.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1D4ED8]">{item.id}</span>
                      <span className="font-semibold text-sm text-slate-900">{item.title}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 font-mono">
                      {item.type} • WebP {item.webpSize} / Raw {item.rawSize}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                      <Lock className="w-3 h-3 text-emerald-600" /> {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="px-6 py-3 bg-[#FAF9F6] border-t border-[#E5E2D9] text-xs text-slate-500">
            Plaintext answer keys are never stored in the database; only Admin super-password unlock evaluates results.
          </div>
        </div>
      </div>
    </div>
  );
};
