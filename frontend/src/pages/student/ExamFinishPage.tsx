import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Award, ArrowLeft } from 'lucide-react';
import { SubmitResult } from '../../services/studentExamApi';

export const ExamFinishPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as { submitResult?: SubmitResult; examName?: string } | undefined;
  const result = state?.submitResult;
  const examName = state?.examName || 'Examination';

  if (!result) return <Navigate to="/student" replace />;

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col font-sans text-[#0F172A]">
      <header className="bg-[#0F172A] text-white border-b border-slate-800 px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center text-white font-extrabold text-sm flex-shrink-0">
              EK
            </div>
            <span className="text-sm sm:text-base font-bold text-white truncate">{examName}</span>
          </div>
          <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#16A34A]/15 text-[#4ADE80] border border-[#16A34A]/40">
            Submitted
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="bg-[#FFFFFF] rounded-xl max-w-lg w-full p-8 border border-[#CBD5E1] text-center flex flex-col items-center space-y-6">
          {/* Success Icon */}
          <div className="w-16 h-16 rounded-full bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/30 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
          </div>

          {/* Title & Message */}
          <div className="space-y-2">
            <span className="inline-block text-xs font-bold uppercase tracking-widest text-[#16A34A] bg-[#16A34A]/10 px-3 py-1 rounded-full border border-[#16A34A]/30">
              Attempt Submitted Successfully
            </span>
            <h1 className="text-2xl font-extrabold text-[#0F172A]">{examName}</h1>
            <p className="text-xs text-[#475569] max-w-sm mx-auto leading-relaxed">
              Your answers and telemetry have been securely synchronized with the central evaluation server.
            </p>
          </div>

          {/* Monospace Attempt ID & Metadata Details Card */}
          <div className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl p-4 text-xs space-y-2.5 text-[#0F172A]">
            <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-2">
              <span className="text-[#475569] font-medium">Status:</span>
              <span className="font-mono font-bold text-[#16A34A] uppercase">
                {result.submission_status}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-2">
              <span className="text-[#475569] font-medium">Attempt ID:</span>
              <span className="font-mono text-[#0F172A] font-bold">
                {result.attempt_id}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#475569] font-medium">Submitted At:</span>
              <span className="font-mono text-[#0F172A]">
                {new Date(result.submitted_at).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="bg-[#EFF6FF] border border-[#2563EB]/30 rounded-xl p-3.5 text-xs text-[#0F172A] leading-relaxed flex items-center gap-2.5 text-left">
            <Award className="w-5 h-5 text-[#2563EB] flex-shrink-0" />
            <span>
              Results, scores, and comparative cohort analytics will be published by your institution once grading is finalized.
            </span>
          </div>

          {/* Action Buttons */}
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate(`/student/attempts/${result.attempt_id}/report`)}
              className="w-full sm:flex-1 py-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2"
            >
              <Award className="w-4 h-4" />
              <span>View Performance Report</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/student')}
              className="w-full sm:flex-1 py-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-bold text-xs transition-colors flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>My Examinations</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ExamFinishPage;
