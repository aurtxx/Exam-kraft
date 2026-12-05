import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import studentExamApi, { CandidateExamination } from '../../services/studentExamApi';

function getWindowBadge(exam: CandidateExamination, nowMs: number) {
  const startsAt = exam.start_window ? Date.parse(exam.start_window) : null;
  const endsAt = exam.end_window ? Date.parse(exam.end_window) : null;

  if (endsAt && endsAt <= nowMs) {
    return {
      label: 'Closed',
      className: 'bg-[#E2E8F0] text-[#475569] border-[#CBD5E1]',
    };
  }
  if (startsAt && startsAt > nowMs) {
    return {
      label: 'Upcoming',
      className: 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30',
    };
  }
  return {
    label: 'Available Now',
    className: 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30',
  };
}

export default function CandidatePortal() {
  const { user, logout } = useAuth();
  const [exams, setExams] = useState<CandidateExamination[] | null>(null);
  const [failed, setFailed] = useState(false);

  const loadExaminations = useCallback(() => {
    let active = true;
    setFailed(false);
    setExams(null);
    studentExamApi.listExaminations().then(
      (items) => { if (active) setExams(items); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, []);

  useEffect(() => loadExaminations(), [loadExaminations]);

  const nowMs = Date.now();
  const candidateDisplayName = user?.profile?.full_name || user?.username || 'Candidate';
  const candidateRollNo = user?.username || '—';

  return (
    <div className="min-h-screen bg-[#F1F5F9] font-sans text-[#0F172A]">
      <header className="bg-[#0F172A] text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center text-white font-extrabold text-sm flex-shrink-0">
              EK
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white leading-tight truncate">
                My Examinations
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-300 truncate">
                <span className="truncate">{candidateDisplayName}</span>
                <span className="text-slate-600">•</span>
                <span className="font-mono text-[11px] text-slate-300 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                  Roll No: {candidateRollNo}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 transition-colors"
            onClick={() => void logout()}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 sm:px-6 py-6">
        {failed && (
          <div
            role="alert"
            className="bg-[#FFFFFF] rounded-xl border border-[#DC2626]/40 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center flex-shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Could not load examinations</h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Please check your connection and try refreshing your assigned tests.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadExaminations}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors flex-shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!failed && exams === null && (
          <div role="status" aria-busy="true" className="space-y-4">
            <span className="sr-only">Loading examinations…</span>
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-5 animate-pulse space-y-3"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="h-5 w-56 bg-slate-200 rounded" />
                  <div className="h-5 w-24 bg-slate-100 rounded-full" />
                </div>
                <div className="flex flex-wrap gap-3">
                  <div className="h-4 w-28 bg-slate-100 rounded" />
                  <div className="h-4 w-44 bg-slate-100 rounded" />
                </div>
                <div className="pt-2 flex justify-end">
                  <div className="h-9 w-32 bg-slate-200 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!failed && exams?.length === 0 && (
          <div className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#0F172A]">
              No current or upcoming examinations
            </h2>
            <p className="text-xs text-[#475569] max-w-sm mx-auto">
              Tests assigned to your batch or examination centre will appear here once published by your institution.
            </p>
            <button
              type="button"
              onClick={loadExaminations}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-slate-100 text-xs font-semibold text-[#0F172A] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check Again</span>
            </button>
          </div>
        )}

        {exams?.map((exam) => {
          const badge = getWindowBadge(exam, nowMs);
          return (
            <article
              key={exam.id}
              className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-5 hover:border-[#2563EB]/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-base text-[#0F172A] truncate">{exam.name}</h2>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{exam.duration_minutes} minutes</span>
                  </span>
                  {exam.start_window && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Opens {new Date(exam.start_window).toLocaleString()}</span>
                    </span>
                  )}
                  {exam.camera_proctoring && (
                    <span className="inline-flex items-center gap-1.5 text-[#475569]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Proctored</span>
                    </span>
                  )}
                </div>
              </div>

              <Link
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold transition-colors flex-shrink-0"
                to={`/student/exam/${exam.id}/lobby`}
              >
                <span>Open lobby</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </article>
          );
        })}
      </main>
    </div>
  );
}
