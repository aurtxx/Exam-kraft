import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  Mail,
  Monitor,
  Play,
  Server,
  ShieldCheck,
  Terminal,
  WifiOff,
} from 'lucide-react';
import { PreviewRole, PreviewRoute } from '../mockData';

interface Props {
  onNavigate: (route: PreviewRoute | 'compare' | 'landing', role?: PreviewRole) => void;
}

type OSMode = 'windows' | 'linux-mac' | 'render';

const DOCKER_COMMANDS: Record<OSMode, { title: string; subtitle: string; code: string }> = {
  windows: {
    title: 'Windows 10/11 (Docker Desktop + 1-Click Batch)',
    subtitle:
      'Download the Windows Release ZIP (or clone), start Docker Desktop, and run start_exam_kraft.bat.',
    code: `# 1. Clone or unzip Exam-Kraft-Windows-Docker.zip
git clone https://github.com/aurtxx/Exam-kraft.git
cd Exam-kraft

# 2. Launch via 1-Click Batch / PowerShell (auto-detects LAN IP & seeds demo data)
scripts\\windows\\start_exam_kraft.bat

# 3. Allow LAN / Router WAN traffic on Port 80 (Run PowerShell as Admin):
netsh advfirewall firewall add rule name="Exam-Kraft HTTP" dir=in action=allow protocol=TCP localport=80`,
  },
  'linux-mac': {
    title: 'Linux / macOS (Air-Gapped LAN or Router WAN Docker)',
    subtitle:
      'Single-command setup binding Nginx on 0.0.0.0:80 with LAN_MODE=1 and zero external CDN dependencies.',
    code: `git clone https://github.com/aurtxx/Exam-kraft.git
cd Exam-kraft

# Auto-detect LAN IP, generate .env.lan, build PostgreSQL + Redis + Django + React + Nginx
./scripts/lan_up.sh

# Seed Admin, Teacher, and Student demo accounts:
docker compose -f docker-compose.yml -f docker-compose.lan.yml --env-file .env.lan exec -T backend python manage.py seed_demo_data`,
  },
  render: {
    title: 'Cloud Free-Tier Blueprint (Render.com)',
    subtitle:
      'One-click Render Blueprint (render.yaml) provisions PostgreSQL, Redis, Daphne ASGI, and React Static Site.',
    code: `# 1. Open https://dashboard.render.com/ -> New -> Blueprint
# 2. Connect https://github.com/aurtxx/Exam-kraft
# 3. Render reads render.yaml automatically:
#    - exam-kraft-db (PostgreSQL)
#    - exam-kraft-redis (Redis 7)
#    - exam-kraft-backend (Django 5 + Daphne + auto-migrate + seed_demo_data)
#    - exam-kraft-frontend (React + Vite Static Site)`,
  },
};

export const LandingDocsPreview: React.FC<Props> = ({ onNavigate }) => {
  const [osMode, setOsMode] = useState<OSMode>('windows');
  const [copied, setCopied] = useState(false);

  const activeSnippet = DOCKER_COMMANDS[osMode];

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeSnippet.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="bg-[#F1F5F9] text-[#0F172A] animate-enter">
      {/* Hero Section */}
      <section className="bg-[#0F172A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-14 md:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-300 font-mono text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              OPEN-SOURCE • POST-QUANTUM ML-KEM-768 • LAN/WAN DOCKER
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-[1.1]">
              High-Contrast NTA CBT Exams,{' '}
              <span className="text-blue-400">Built for Labs &amp; Cloud.</span>
            </h1>
            <p className="text-slate-300 text-base md:text-lg leading-relaxed max-w-2xl">
              Full-stack Django 5 + Daphne + Redis + PostgreSQL + React examination platform with
              hybrid <strong className="text-white">ML-KEM-768 + RSA-OAEP</strong> answer-key
              encryption, offline AES-GCM browser sync, teacher capture helper, and AI Mind Chunk
              diagnostics.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('cbt', 'STUDENT')}
                className="px-5 py-3 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-2 transition-colors shadow-lg"
              >
                <Play className="w-4 h-4" /> Launch Interactive UI Preview
              </button>
              <a
                href="https://github.com/aurtxx/Exam-kraft/releases"
                target="_blank"
                rel="noreferrer"
                className="px-5 py-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" /> Windows Docker Release
              </a>
              <a
                href="https://exam-kraft-frontend.onrender.com"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                <Globe className="w-4 h-4" /> Live Render App
              </a>
              <a
                href="https://exam-kraft-backend.onrender.com/api/v1/health/"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-3 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-sm font-semibold"
              >
                Backend API Health
              </a>
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="px-4 py-3 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-sm font-semibold"
              >
                Compare Directions
              </button>
            </div>
          </div>

          {/* Animated Live Telemetry Card */}
          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-700 rounded-xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="font-mono text-xs text-blue-400 font-bold">
                LIVE ARCHITECTURE TELEMETRY
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                5/5 PG Concurrency OK
              </span>
            </div>
            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-800/70 border border-slate-700/70">
                <span className="text-slate-400">Vault Cipher</span>
                <span className="text-indigo-300 font-semibold">ML-KEM-768 + RSA-OAEP</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-800/70 border border-slate-700/70">
                <span className="text-slate-400">Browser Cache</span>
                <span className="text-emerald-300 font-semibold">AES-256-GCM + Jitter Sync</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-800/70 border border-slate-700/70">
                <span className="text-slate-400">Exam Delivery</span>
                <span className="text-blue-300 font-semibold">Redis Read-Through (0 DB hits)</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-800/70 border border-slate-700/70">
                <span className="text-slate-400">Result Export</span>
                <span className="text-amber-300 font-semibold">Auto-LaTeX Highlighted PDF</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Matrix */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 py-12 space-y-6">
        <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-[#2563EB]">
          <Cpu className="w-4 h-4" /> Core Capabilities
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              icon: ShieldCheck,
              title: 'Post-Quantum Answer Vault',
              desc: 'NIST FIPS 203 ML-KEM-768 + RSA-OAEP + AES-256-GCM protects answer keys until Admin enters Super Password.',
            },
            {
              icon: WifiOff,
              title: 'Offline-First Encrypted CBT',
              desc: 'Preloads exam + WebP diagrams into encrypted IndexedDB; locks in Upload Pending if offline at time-over.',
            },
            {
              icon: Monitor,
              title: 'Teacher Desktop Capture Helper',
              desc: 'Region snip + Enter confirm, local WebP + raw PNG, mandatory Type + Key gate, auto-wipes tmp/.',
            },
            {
              icon: BookOpen,
              title: 'Drag & Drop QBank + Result PDFs',
              desc: 'Compact/Relaxed density (10/20/50 per page), drag questions to Exam Papers, Auto-LaTeX color-coded PDFs.',
            },
            {
              icon: Terminal,
              title: 'Mind Chunk AI Diagnostics',
              desc: 'Detects mis-keyed questions & stalled attempts; exports JSON + prompt packet for Claude, Gemini, or Codex.',
            },
            {
              icon: Globe,
              title: 'Windows, LAN/WAN & Cloud Ready',
              desc: '1-click Windows Docker launcher, air-gapped Linux/macOS LAN script, Render.com Blueprint, and EC2.',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="bg-white rounded-xl border border-[#CBD5E1] p-5 shadow-sm space-y-2"
            >
              <f.icon className="w-5 h-5 text-[#2563EB]" />
              <h3 className="font-bold text-[#0F172A] text-base">{f.title}</h3>
              <p className="text-xs text-[#475569] leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Docker Configuration Explainer */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 pb-12 space-y-5">
        <div className="bg-white rounded-xl border border-[#CBD5E1] shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-[#CBD5E1] flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#F8FAFC]">
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                Docker &amp; Deployment Explainer
              </span>
              <h2 className="text-xl font-extrabold text-[#0F172A] mt-0.5">
                Configure Exam-Kraft in Under 3 Minutes
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['windows', 'Windows Docker'],
                  ['linux-mac', 'Linux / macOS LAN'],
                  ['render', 'Render.com Cloud'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOsMode(id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors ${
                    osMode === id
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-[#0F172A]">{activeSnippet.title}</h3>
                <p className="text-xs text-[#475569] mt-0.5">{activeSnippet.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-slate-50 flex items-center gap-1.5 self-start"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Commands'}
              </button>
            </div>
            <pre className="bg-[#0F172A] text-slate-100 rounded-lg p-4 text-xs font-mono overflow-x-auto leading-relaxed">
              {activeSnippet.code}
            </pre>

            <div className="grid md:grid-cols-3 gap-4 pt-2 text-xs">
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] flex items-start gap-2.5">
                <Server className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#0F172A]">7-Container Stack</div>
                  <div className="text-[#475569] mt-0.5">
                    Postgres 16, Redis 7, Migrate, Daphne ASGI, Celery Worker/Beat, React, Nginx.
                  </div>
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] flex items-start gap-2.5">
                <HardDrive className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#0F172A]">Persistent Media &amp; DB</div>
                  <div className="text-[#475569] mt-0.5">
                    Shared <code>media_volume</code> serves <code>/media/</code> directly from Nginx.
                  </div>
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#0F172A]">Zero-Internet LAN Mode</div>
                  <div className="text-[#475569] mt-0.5">
                    <code>LAN_MODE=1</code> enables RFC1918 LAN IPs &amp; router WAN port-forwarding.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Draw.io Project Flowchart Section */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 pb-12">
        <div className="bg-white rounded-xl border border-[#CBD5E1] shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#CBD5E1] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" /> Project Flowchart (Draw.io)
              </span>
              <h2 className="text-lg font-extrabold text-[#0F172A] mt-0.5">
                End-to-End Architecture &amp; Role Workflow
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://app.diagrams.net/?url=https://raw.githubusercontent.com/aurtxx/Exam-kraft/main/docs/assets/exam-kraft-flowchart.drawio"
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open in Draw.io
              </a>
              <a
                href="https://github.com/aurtxx/Exam-kraft/blob/main/docs/assets/exam-kraft-flowchart.drawio"
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
              >
                View .drawio XML
              </a>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="flex flex-col items-center space-y-3 text-xs">
              <div className="px-5 py-2.5 rounded-lg bg-[#0F172A] text-white font-bold border border-[#2563EB]">
                Single Login (/login) • JWT + Tenant Header → Role Router (403 on Mismatch)
              </div>
              <div className="text-slate-400 font-mono">▼</div>
              <div className="grid md:grid-cols-3 gap-4 w-full">
                <div className="p-4 rounded-xl border-2 border-[#2563EB] bg-[#EFF6FF]/60 space-y-1">
                  <div className="font-bold text-[#0F172A]">Admin (/admin-portal)</div>
                  <div className="text-[#475569]">1. Init ML-KEM-768 + RSA Vault</div>
                  <div className="text-[#475569]">2. Roles, Exams, Redis/DB Health</div>
                </div>
                <div className="p-4 rounded-xl border-2 border-[#16A34A] bg-emerald-50/50 space-y-1">
                  <div className="font-bold text-[#0F172A]">Teacher (/teacher)</div>
                  <div className="text-[#475569]">1. Capture Helper (Enter + Type/Key Gate)</div>
                  <div className="text-[#475569]">2. QBank Search + Drag &amp; Drop to Exam</div>
                </div>
                <div className="p-4 rounded-xl border-2 border-[#7C3AED] bg-violet-50/50 space-y-1">
                  <div className="font-bold text-[#0F172A]">Student (/student)</div>
                  <div className="text-[#475569]">1. Readiness Lobby + Preload</div>
                  <div className="text-[#475569]">2. NTA CBT (AES-GCM + Jitter Sync)</div>
                </div>
              </div>
              <div className="text-slate-400 font-mono">▼</div>
              <div className="grid md:grid-cols-2 gap-4 w-full">
                <div className="p-3.5 rounded-lg bg-indigo-50 border border-indigo-300 text-center font-semibold text-[#0F172A]">
                  Post-Quantum Key Vault (ML-KEM-768 + RSA-OAEP + AES-256-GCM)
                </div>
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-center font-semibold text-[#0F172A]">
                  Offline Time-Over Lock (Upload Pending) → Reconnect → Purge Cache
                </div>
              </div>
              <div className="text-slate-400 font-mono">▼</div>
              <div className="px-6 py-3 rounded-lg bg-[#0F172A] text-white font-bold border border-[#16A34A] text-center">
                Admin Super-Password Unlock → In-Memory Grading → Auto-LaTeX PDF &amp; Mind Chunk AI Diagnostics
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Email Delivery Configuration */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 pb-12">
        <div className="bg-white rounded-xl border border-[#CBD5E1] shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#2563EB]">
            <Mail className="w-4 h-4" /> Email Delivery Configuration (SMTP / Gmail App Password)
          </div>
          <p className="text-xs text-[#475569]">
            Django automatically uses <code>django.core.mail.backends.smtp.EmailBackend</code> when{' '}
            <code>EMAIL_HOST_USER</code> and <code>EMAIL_HOST_PASSWORD</code> are set in{' '}
            <code>.env</code>, and falls back to <code>console.EmailBackend</code> in air-gapped
            LAN mode.
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            <pre className="bg-[#0F172A] text-slate-100 rounded-lg p-4 text-xs font-mono overflow-x-auto leading-relaxed">{`# Add to .env or .env.lan (never commit passwords)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-institute@gmail.com
EMAIL_HOST_PASSWORD=xxxx-xxxx-xxxx-xxxx
DEFAULT_FROM_EMAIL=Exam-Kraft <your-institute@gmail.com>`}</pre>
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs space-y-2 text-[#475569]">
              <div className="font-bold text-[#0F172A]">Gmail App Password Steps:</div>
              <ol className="list-decimal list-inside space-y-1">
                <li>Enable 2-Step Verification at <code>myaccount.google.com</code>.</li>
                <li>Open <strong>Security → App Passwords</strong> and create one for <em>Mail</em>.</li>
                <li>Paste the 16-character App Password into <code>EMAIL_HOST_PASSWORD</code>.</li>
                <li>Restart Docker: <code>docker compose up -d</code>.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Demo Credentials & Interactive Portals */}
      <section className="max-w-7xl mx-auto px-4 md:px-8 pb-16">
        <div className="bg-white rounded-xl border border-[#CBD5E1] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                Default Demo Credentials (After <code>seed_demo_data</code>)
              </h2>
              <p className="text-xs text-[#475569]">
                Or click any role below to jump straight into the zero-credential UI preview.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-4 py-2 rounded-lg bg-[#0F172A] hover:bg-[#2563EB] text-white text-xs font-bold flex items-center gap-1.5 self-start transition-colors"
            >
              Open Login Screen <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                role: 'SuperAdmin',
                user: 'superadmin@exam-kraft.local',
                pass: 'Admin@123456',
                route: 'admin' as const,
                pRole: 'ADMIN' as const,
              },
              {
                role: 'OrgAdmin',
                user: 'orgadmin@exam-kraft.local',
                pass: 'OrgAdmin@123456',
                route: 'admin' as const,
                pRole: 'ADMIN' as const,
              },
              {
                role: 'Teacher (Faculty)',
                user: 'faculty@exam-kraft.local',
                pass: 'Faculty@123456',
                route: 'teacher' as const,
                pRole: 'TEACHER' as const,
              },
              {
                role: 'Student',
                user: 'student@exam-kraft.local',
                pass: 'Student@123456',
                route: 'student' as const,
                pRole: 'STUDENT' as const,
              },
            ].map((c) => (
              <button
                key={c.role}
                type="button"
                onClick={() => onNavigate(c.route, c.pRole)}
                className="text-left p-4 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-[#EFF6FF] transition-colors space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#0F172A]">{c.role}</span>
                  <KeyRound className="w-3.5 h-3.5 text-[#2563EB]" />
                </div>
                <div className="font-mono text-[11px] text-[#475569] truncate">{c.user}</div>
                <div className="font-mono text-[11px] font-semibold text-[#0F172A]">{c.pass}</div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
