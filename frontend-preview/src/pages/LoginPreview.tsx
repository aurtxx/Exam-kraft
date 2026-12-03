import React, { useState } from 'react';
import { ArrowRight, KeyRound, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { PreviewRole, PreviewRoute } from '../mockData';

interface Props {
  onNavigate: (route: PreviewRoute, role?: PreviewRole) => void;
}

export const LoginPreview: React.FC<Props> = ({ onNavigate }) => {
  const [username, setUsername] = useState('aarav.kulkarni');
  const [password, setPassword] = useState('••••••••••••');

  return (
    <div className="min-h-[calc(100vh-52px)] grid lg:grid-cols-12 animate-enter">
      {/* Left Editorial Column */}
      <div className="lg:col-span-7 bg-[#14181F] text-[#F7F6F2] p-8 md:p-14 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #3B82F6 0%, transparent 45%), radial-gradient(circle at 80% 80%, #10B981 0%, transparent 40%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] flex items-center justify-center font-mono font-bold text-white shadow-lg">
            EK
          </div>
          <div>
            <span className="font-bold tracking-tight text-lg">Exam-Kraft</span>
            <span className="ml-2 text-[11px] font-mono uppercase tracking-widest px-2 py-0.5 rounded bg-white/10 text-blue-200">
              Open Source CBT
            </span>
          </div>
        </div>

        <div className="relative z-10 my-12 max-w-xl">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-blue-300 mb-4">
            Unified Examination Platform
          </p>
          <h1 className="font-serif text-4xl md:text-6xl leading-[1.06] tracking-tight mb-6">
            One doorway for <span className="italic text-blue-300">admins</span>,{' '}
            <span className="italic text-emerald-300">teachers</span>, and{' '}
            <span className="italic text-amber-300">candidates</span>.
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            Built for high-stakes JEE, NEET, and institutional testing—with offline-resilient
            encrypted browser caching, dual-format WebP/raw question diagrams, and super-password
            escrowed answer keys.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 text-xs">
          <div>
            <div className="font-mono text-slate-400">ENCRYPTED VAULT</div>
            <div className="font-semibold text-white mt-1">RSA-OAEP + AES-GCM</div>
          </div>
          <div>
            <div className="font-mono text-slate-400">CBT ENGINE</div>
            <div className="font-semibold text-white mt-1">Offline-First Sync</div>
          </div>
          <div>
            <div className="font-mono text-slate-400">INFRASTRUCTURE</div>
            <div className="font-semibold text-white mt-1">Redis + PostgreSQL</div>
          </div>
        </div>
      </div>

      {/* Right Login & Instant Demo Column */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-2xl border border-[#E5E2D9] shadow-sm p-7 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign in to Exam-Kraft</h2>
              <p className="text-sm text-slate-500 mt-1">
                Your account automatically routes to your assigned workspace.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onNavigate('student', 'STUDENT');
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Username or Roll Number
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#FAF9F6] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#FAF9F6] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-[#14181F] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
              >
                Sign In <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Instant Demo Role Cards */}
          <div className="bg-white/80 backdrop-blur rounded-2xl border border-dashed border-[#C9C3B4] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-600">
              <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Zero-Credential Preview Jump
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('admin', 'ADMIN')}
                className="p-3 rounded-xl border border-slate-200 bg-white hover:border-[#1D4ED8] hover:bg-blue-50/40 text-left transition-all group"
              >
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8] mb-1.5" />
                <div className="text-xs font-bold text-slate-900">Admin</div>
                <div className="text-[11px] text-slate-500">Roles & Unlock</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('teacher', 'TEACHER')}
                className="p-3 rounded-xl border border-slate-200 bg-white hover:border-emerald-600 hover:bg-emerald-50/40 text-left transition-all group"
              >
                <KeyRound className="w-4 h-4 text-emerald-600 mb-1.5" />
                <div className="text-xs font-bold text-slate-900">Teacher</div>
                <div className="text-[11px] text-slate-500">Upload & Keys</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('student', 'STUDENT')}
                className="p-3 rounded-xl border border-slate-200 bg-white hover:border-amber-600 hover:bg-amber-50/40 text-left transition-all group"
              >
                <UserCheck className="w-4 h-4 text-amber-600 mb-1.5" />
                <div className="text-xs font-bold text-slate-900">Student</div>
                <div className="text-[11px] text-slate-500">CBT & Results</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
