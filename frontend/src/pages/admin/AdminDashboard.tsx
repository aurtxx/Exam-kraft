import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle,
  BarChart3,
  Layers,
  Building2,
  UserCheck,
  Users,
  Bell,
  BookOpen,
  Activity,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface QuickLinkItem {
  title: string;
  description: string;
  to: string;
  icon: React.ReactNode;
  colorClass: string;
}

const ADMIN_QUICK_LINKS: QuickLinkItem[] = [
  {
    title: 'Examinations',
    description: 'Create, schedule, publish, and monitor CBT exam sessions.',
    to: '/admin-portal/exams',
    icon: <CheckCircle size={20} />,
    colorClass: 'bg-blue-50 text-primary-600',
  },
  {
    title: 'Results & Reports',
    description: 'Review candidate scores, rank lists, and batch analytics.',
    to: '/admin-portal/reports',
    icon: <BarChart3 size={20} />,
    colorClass: 'bg-emerald-50 text-emerald-600',
  },
  {
    title: 'Batches',
    description: 'Organize student cohorts and assign exam schedules.',
    to: '/admin-portal/batches',
    icon: <Layers size={20} />,
    colorClass: 'bg-indigo-50 text-indigo-600',
  },
  {
    title: 'Centers',
    description: 'Manage examination centers, rooms, and capacity.',
    to: '/admin-portal/centers',
    icon: <Building2 size={20} />,
    colorClass: 'bg-amber-50 text-amber-600',
  },
  {
    title: 'Faculty',
    description: 'Manage teacher accounts and subject-matter permissions.',
    to: '/admin-portal/faculty',
    icon: <UserCheck size={20} />,
    colorClass: 'bg-purple-50 text-purple-600',
  },
  {
    title: 'Students',
    description: 'Enroll candidates, manage rosters, and reset credentials.',
    to: '/admin-portal/students',
    icon: <Users size={20} />,
    colorClass: 'bg-cyan-50 text-cyan-600',
  },
  {
    title: 'Notices',
    description: 'Broadcast announcements to batches, centers, or staff.',
    to: '/admin-portal/notices',
    icon: <Bell size={20} />,
    colorClass: 'bg-rose-50 text-rose-600',
  },
  {
    title: 'Question Bank',
    description: 'Inspect curated question papers and answer keys.',
    to: '/admin-portal/question-bank',
    icon: <BookOpen size={20} />,
    colorClass: 'bg-slate-100 text-slate-700',
  },
];

export const AdminDashboard: React.FC = () => {
  const { user, organization } = useAuth();

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-navy-900/10 text-navy-900 mb-2">
            Admin Portal · {user?.role}
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Welcome back, {user?.profile?.full_name || user?.username}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Active Institution:{' '}
            <span className="font-semibold text-primary-600">{organization?.name || '—'}</span>
            {organization?.slug && (
              <span className="text-xs text-slate-400 ml-2">({organization.slug})</span>
            )}
          </p>
        </div>

        <Link
          to="/admin-portal/exams"
          className="inline-flex items-center gap-2 bg-primary-500 hover:bg-primary-600 text-white font-semibold text-sm px-4 py-2.5 rounded-xl transition-all shadow-sm"
        >
          <CheckCircle size={16} />
          <span>Manage Examinations</span>
        </Link>
      </div>

      {/* Quick Links Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ADMIN_QUICK_LINKS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:border-primary-300 transition-all group flex flex-col justify-between"
          >
            <div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${item.colorClass}`}>
                {item.icon}
              </div>
              <h2 className="font-bold text-slate-900 flex items-center justify-between text-sm">
                <span>{item.title}</span>
                <ArrowRight size={15} className="text-slate-400 group-hover:text-primary-600 transition-colors" />
              </h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{item.description}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* System & Cache Health Placeholder Section (for Task 3) */}
      <section
        aria-label="System and Cache Health"
        className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Activity size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">System &amp; Cache Health</h3>
              <p className="text-xs text-slate-500">
                Service telemetry, Redis cache status, and worker diagnostics
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
            Telemetry Ready
          </span>
        </div>
        <p className="text-sm text-slate-500">
          Live cache hit rates, database latency, and system health diagnostics will appear here.
        </p>
      </section>
    </div>
  );
};

export default AdminDashboard;
