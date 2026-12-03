import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Clock,
  Award,
  AlertCircle,
  Camera,
  Maximize2,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import studentExamApi, { CandidateExamination } from '../../services/studentExamApi';

export const ExamLobbyPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [exam, setExam] = useState<CandidateExamination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [declared, setDeclared] = useState(false);
  const [webcamReady, setWebcamReady] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setExam(null);
    setError(null);
    setLoading(true);
    studentExamApi.getExamination(id).then(
      (exam) => { if (active) setExam(exam); },
      () => { if (active) setError('Could not open this examination. Check your candidate portal and try again.'); },
    ).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const now = Date.now();
  const startTime = exam?.start_window;
  const upcoming = startTime && Date.parse(startTime) > now;
  const closed = exam?.end_window && Date.parse(exam.end_window) <= now;

  const handleStartExam = async () => {
    if (!id || !exam || !declared || closed) return;
    try {
      setStarting(true);
      setError(null);
      const payload = await studentExamApi.startExam(id);
      // Navigate to test screen with attempt payload state
      navigate(`/student/exam/${id}/test`, {
        state: { attemptPayload: payload },
      });
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string; code?: string } } };
      const msg = e.response?.data?.message || 'Failed to start examination. Please check eligibility or try again.';
      setError(msg);
      setStarting(false);
    }
  };

  const handleTestWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (stream) {
        setWebcamReady(true);
        // Stop test stream after verification
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch {
      setWebcamReady(false);
      alert('Camera access denied or no webcam found. Please allow camera permissions.');
    }
  };

  const handleFullscreenRequest = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.warn('Fullscreen request failed', err);
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col font-sans text-[#0F172A]">
      {/* Top Command Bar */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800 px-6 py-3.5 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center text-white font-extrabold text-base flex-shrink-0">
              EK
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white leading-tight truncate">
                {exam?.name || 'Computer Based Test Examination Portal'}
              </h1>
              <p className="text-xs text-slate-400 font-medium truncate">
                National Testing Agency (NTA) Standard CBT Delivery Engine
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#16A34A]/15 text-[#4ADE80] border border-[#16A34A]/40">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse"></span>
            Server Ready & Synchronized
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto w-full p-6 flex-1 flex flex-col gap-5">
        <Link className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline w-fit" to="/student">
          ← My Examinations
        </Link>
        {loading && (
          <div role="status" aria-busy="true" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <span className="sr-only">Loading examination…</span>
            <div className="lg:col-span-2 bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-6 animate-pulse space-y-4">
              <div className="h-6 w-64 bg-slate-200 rounded" />
              <div className="space-y-2.5 pt-2">
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-5/6 bg-slate-100 rounded" />
                <div className="h-4 w-4/6 bg-slate-100 rounded" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
                <div className="h-12 bg-slate-100 rounded-lg" />
                <div className="h-12 bg-slate-100 rounded-lg" />
                <div className="h-12 bg-slate-100 rounded-lg" />
                <div className="h-12 bg-slate-100 rounded-lg" />
              </div>
            </div>
            <div className="space-y-5">
              <div className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-5 animate-pulse space-y-3">
                <div className="h-5 w-40 bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-3/4 bg-slate-100 rounded" />
              </div>
              <div className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-5 animate-pulse space-y-3">
                <div className="h-5 w-44 bg-slate-200 rounded" />
                <div className="h-10 w-full bg-slate-100 rounded-lg" />
                <div className="h-11 w-full bg-slate-200 rounded-lg" />
              </div>
            </div>
          </div>
        )}
        {upcoming && (
          <div className="bg-[#D97706]/10 border border-[#D97706]/30 text-[#D97706] p-4 rounded-xl flex items-center gap-3 text-sm font-medium">
            <Clock className="w-5 h-5 flex-shrink-0 text-[#D97706]" />
            <span>Opens {new Date(startTime).toLocaleString()}</span>
          </div>
        )}
        {closed && (
          <div className="bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] p-4 rounded-xl flex items-center gap-3 text-sm font-medium">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>This examination window has closed.</span>
          </div>
        )}
        {error && (
          <div className="bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] p-4 rounded-xl flex items-center gap-3 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {exam && <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Instructions & Guidelines */}
          <div className="lg:col-span-2 bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-6 flex flex-col gap-5">
            <div className="flex items-center gap-2 border-b border-[#CBD5E1] pb-3">
              <BookOpen className="w-5 h-5 text-[#2563EB]" />
              <h2 className="text-base font-bold text-[#0F172A]">General Examination Instructions</h2>
            </div>

            <div className="space-y-4 text-xs text-[#475569] leading-relaxed overflow-y-auto max-h-[500px] pr-2 custom-scrollbar">
              {exam.instructions && <p className="whitespace-pre-wrap text-[#0F172A]">{exam.instructions}</p>}
              <section>
                <h3 className="font-bold mb-1.5 flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#2563EB]">
                  1. Timing & Clock Enforcement
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-[#475569]">
                  <li>
                    The test clock will be automatically synchronized with the server clock. A countdown timer at the top right of your screen will display the remaining time available to you.
                  </li>
                  <li>
                    When the timer reaches zero, the examination will automatically conclude and submit your attempt. You are not required to terminate the test manually.
                  </li>
                </ul>
              </section>

              <section>
                <h3 className="font-bold mb-1.5 flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#2563EB]">
                  2. Question Palette & Navigation (5 Canonical States)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-2 text-[11px]">
                  <div className="flex items-center gap-2 p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-[#0F172A]">
                    <span className="w-6 h-6 rounded bg-[#E2E8F0] text-[#0F172A] font-mono font-bold flex items-center justify-center text-xs flex-shrink-0">
                      1
                    </span>
                    <span><strong>Not Visited</strong>: You have not visited this question yet.</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-[#DC2626]/5 border border-[#DC2626]/30 rounded-lg text-[#0F172A]">
                    <span className="w-6 h-6 rounded bg-[#DC2626] text-white font-mono font-bold flex items-center justify-center text-xs flex-shrink-0">
                      2
                    </span>
                    <span><strong>Not Answered</strong>: You have visited but not answered.</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-[#16A34A]/5 border border-[#16A34A]/30 rounded-lg text-[#0F172A]">
                    <span className="w-6 h-6 rounded bg-[#16A34A] text-white font-mono font-bold flex items-center justify-center text-xs flex-shrink-0">
                      3
                    </span>
                    <span><strong>Answered</strong>: You have selected an answer.</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-[#7C3AED]/5 border border-[#7C3AED]/30 rounded-lg text-[#0F172A]">
                    <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white font-mono font-bold flex items-center justify-center text-xs flex-shrink-0">
                      4
                    </span>
                    <span><strong>Marked for Review</strong>: Flagged for review without answer.</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-[#7C3AED]/5 border border-[#7C3AED]/30 rounded-lg sm:col-span-2 text-[#0F172A]">
                    <span className="w-6 h-6 rounded-md bg-[#7C3AED] text-white font-mono font-bold flex items-center justify-center text-xs relative flex-shrink-0">
                      5
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#16A34A] rounded-full border border-white"></span>
                    </span>
                    <span>
                      <strong>Answered & Marked for Review</strong>: Answer selected and flagged for review. <em>This question WILL be evaluated in final scoring.</em>
                    </span>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="font-bold mb-1.5 flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#DC2626]">
                  3. Proctoring & Anti-Cheating Protocol
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-[#475569]">
                  <li>
                    Navigating outside the examination tab or minimizing your browser window will log an infraction telemetry record.
                  </li>
                  <li>
                    Exceeding the allowable window switch limit (maximum {exam.max_window_switches} switches) will immediately trigger automated termination and lock your submission.
                  </li>
                  <li>
                    Periodic webcam snapshots will be captured to verify candidate identity and continuous test integrity.
                  </li>
                </ul>
              </section>
            </div>
          </div>

          {/* Right Column: Exam Details & Readiness Checklist */}
          <div className="flex flex-col gap-5">
            {/* Exam Snapshot Card */}
            <div className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#0F172A] border-b border-[#CBD5E1] pb-2">
                Examination Snapshot
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between text-[#475569]">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#2563EB]" /> Duration:
                  </span>
                  <span className="font-mono font-bold text-[#0F172A]">
                    {exam.duration_minutes} Minutes
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#475569]">
                  <span className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#D97706]" /> Total Marks:
                  </span>
                  <span className="font-mono font-bold text-[#0F172A]">
                    {exam?.total_marks ? `${exam.total_marks} Marks` : 'Configured on Test'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#475569]">
                  <span className="flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#7C3AED]" /> Max Tab Switches:
                  </span>
                  <span className="font-mono font-bold text-[#0F172A]">
                    {exam.max_window_switches} Allowed
                  </span>
                </div>
              </div>
            </div>

            {/* Hardware Readiness Card */}
            <div className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F172A]">System Readiness Check</h3>
              
              <div className="flex items-center justify-between p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-xs">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#475569]" />
                  <span className="text-[#0F172A] font-medium">Webcam Check:</span>
                </div>
                {webcamReady ? (
                  <span className="text-[#16A34A] font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Ready
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleTestWebcam}
                    className="text-[#2563EB] hover:text-[#1D4ED8] font-bold underline text-xs"
                  >
                    Test Camera
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-xs">
                <div className="flex items-center gap-2">
                  <Maximize2 className="w-4 h-4 text-[#475569]" />
                  <span className="text-[#0F172A] font-medium">Fullscreen Mode:</span>
                </div>
                <button
                  type="button"
                  onClick={handleFullscreenRequest}
                  className="text-[#2563EB] hover:text-[#1D4ED8] font-bold underline text-xs"
                >
                  Enable Fullscreen
                </button>
              </div>
            </div>

            {/* Declaration & Start Action */}
            <div className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-5 space-y-4">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#0F172A] select-none">
                <input
                  type="checkbox"
                  checked={declared}
                  onChange={(e) => setDeclared(e.target.checked)}
                  className="mt-0.5 w-4 h-4 text-[#2563EB] rounded border-[#CBD5E1] focus:ring-[#2563EB]"
                />
                <span className="leading-tight font-medium">
                  I have read and understood all instructions. I confirm that I will not use any unfair means during the test.
                </span>
              </label>

              <button
                type="button"
                disabled={!declared || starting || !!closed}
                onClick={handleStartExam}
                className="w-full py-3 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
              >
                {starting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Initializing Secure Session...
                  </>
                ) : (
                  <>
                    <span>Start Examination</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>}
      </main>
    </div>
  );
};

export default ExamLobbyPage;
