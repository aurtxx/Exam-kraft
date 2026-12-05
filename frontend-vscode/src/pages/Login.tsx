import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { homeForRole } from '../components/layout/ProtectedRoutes';
import { useAuth } from '../context/AuthContext';
import { Lock, User, AlertCircle, ArrowRight } from 'lucide-react';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname;
  const reasonParam = new URLSearchParams(location.search).get('reason');
  const sessionBanner =
    reasonParam === 'inactive'
      ? 'Unauthorized — Session expired due to inactivity. Please verify your identity.'
      : reasonParam === 'unauthorized' || reasonParam === 'logged_out'
      ? 'Unauthorized — Verify your identity to continue.'
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = username.trim();
    const cleanPassword = password.trim();
    if (!cleanUsername || !cleanPassword) {
      setError('Please enter both your username and password.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const { user } = await login(cleanUsername, cleanPassword);
      const validReturn =
        user.role === 'STUDENT'
          ? from === '/student' || from?.startsWith('/student/') || from?.startsWith('/online-exams/')
          : user.role === 'FACULTY'
            ? from === '/teacher' || from?.startsWith('/teacher/')
            : from === '/admin-portal' ||
              from?.startsWith('/admin-portal/') ||
              from === '/staff' ||
              from?.startsWith('/staff/');
      navigate(validReturn && from ? from : homeForRole(user.role), { replace: true });
    } catch (err: unknown) {
      const axiosError = err as {
        response?: { status?: number; headers?: Record<string, string>; data?: { message?: string; detail?: string } };
      };
      if (axiosError.response?.status === 429) {
        const retryAfter = axiosError.response.headers?.['retry-after'];
        setError(
          retryAfter
            ? `Too many login attempts. Please wait ${retryAfter} seconds before retrying.`
            : 'Too many login attempts. Please wait a minute before retrying.'
        );
      } else {
        setError(
          axiosError.response?.data?.message ||
            axiosError.response?.data?.detail ||
            'Invalid credentials or tenant mismatch. Please verify your details.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBorderClass = error
    ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
    : 'border-[#CBD5E1] focus:border-[#2563EB] focus:ring-[#2563EB]/20';

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F9] text-[#0F172A]">
      {/* High-Contrast NTA Command Bar */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800 px-4 sm:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white font-mono font-bold text-sm flex items-center justify-center tracking-tight">
            EK
          </div>
          <span className="font-bold text-sm sm:text-base tracking-tight">
            Exam-Kraft Portal
          </span>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300 border border-slate-700 bg-slate-900/80 px-2.5 py-1 rounded">
          NTA Utility Mode
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full">
          {/* Card */}
          <div className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] shadow-sm overflow-hidden">
            {/* #0F172A Top Accent Bar */}
            <div className="h-1.5 bg-[#0F172A]" />

            <div className="p-6 sm:p-8">
              {/* Brand Header */}
              <div className="flex items-center gap-3.5 mb-6 pb-5 border-b border-[#CBD5E1]">
                <div className="w-11 h-11 rounded-lg bg-[#0F172A] text-white font-mono font-extrabold text-lg flex items-center justify-center flex-shrink-0">
                  EK
                </div>
                <div>
                  <h1 className="text-xl font-bold text-[#0F172A] tracking-tight">
                    Candidate &amp; Staff Sign In
                  </h1>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Access examinations, cohorts, and encrypted question banks
                  </p>
                </div>
              </div>

              {sessionBanner && !error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#DC2626] text-[#DC2626] flex items-start gap-2.5 text-sm font-medium"
                >
                  <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
                  <span>{sessionBanner}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#DC2626] text-[#DC2626] flex items-start gap-2.5 text-sm font-medium"
                >
                  <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-bold text-[#0F172A] uppercase tracking-wider mb-1.5"
                  >
                    Username or Roll Number
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#475569]">
                      <User size={17} />
                    </div>
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      aria-invalid={Boolean(error)}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="admin, roll number, or email"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-lg border bg-[#FFFFFF] text-sm text-[#0F172A] focus:outline-none focus:ring-2 transition-colors placeholder:text-slate-400 ${inputBorderClass}`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold text-[#0F172A] uppercase tracking-wider mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#475569]">
                      <Lock size={17} />
                    </div>
                    <input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      aria-invalid={Boolean(error)}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="••••••••••••"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-lg border bg-[#FFFFFF] text-sm text-[#0F172A] focus:outline-none focus:ring-2 transition-colors placeholder:text-slate-400 ${inputBorderClass}`}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[#475569] pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]/30"
                    />
                    <span>Remember this workstation</span>
                  </label>
                  <a href="#reset" className="text-[#2563EB] hover:text-[#1D4ED8] hover:underline font-semibold">
                    Forgot password?
                  </a>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Footer */}
          <div className="text-center mt-5 font-mono text-[11px] text-[#475569]">
            Self-Hosted Examination Architecture &middot; Multi-Tenant Isolated
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
