import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Database,
  Users,
  Layers,
  MapPin,
  GraduationCap,
  Bell,
  Settings,
  Award,
  X,
  Filter,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkbench } from '../../context/WorkbenchContext';

export interface NavNode {
  label: string;
  to: string;
  icon: React.ReactNode;
  end?: boolean;
}

export function getWorkspaceNavForRole(role?: string): NavNode[] {
  if (role === 'SUPERADMIN' || role === 'ORG_ADMIN') {
    return [
      { label: 'Overview', to: '/admin-portal', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
      { label: 'Exams', to: '/admin-portal/exams', icon: <FileText className="w-4 h-4" /> },
      { label: 'Question Bank', to: '/admin-portal/question-bank', icon: <Database className="w-4 h-4" /> },
      { label: 'Students', to: '/admin-portal/students', icon: <Users className="w-4 h-4" /> },
      { label: 'Batches', to: '/admin-portal/batches', icon: <Layers className="w-4 h-4" /> },
      { label: 'Centers', to: '/admin-portal/centers', icon: <MapPin className="w-4 h-4" /> },
      { label: 'Faculty', to: '/admin-portal/faculty', icon: <GraduationCap className="w-4 h-4" /> },
      { label: 'Notices', to: '/admin-portal/notices', icon: <Bell className="w-4 h-4" /> },
      { label: 'Settings', to: '/admin-portal/settings', icon: <Settings className="w-4 h-4" /> },
    ];
  }
  if (role === 'FACULTY') {
    return [
      { label: 'Overview', to: '/teacher', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
      { label: 'Question Bank', to: '/teacher/question-bank', icon: <Database className="w-4 h-4" /> },
    ];
  }
  return [
    { label: 'My Exams', to: '/student', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
    { label: 'Results History', to: '/student/results', icon: <Award className="w-4 h-4" /> },
  ];
}

export const LeftExplorer: React.FC = () => {
  const { user } = useAuth();
  const { leftOpen, setLeftOpen, explorerFilters } = useWorkbench();
  const navItems = getWorkspaceNavForRole(user?.role);

  if (!leftOpen) return null;

  return (
    <>
      {/* Mobile backdrop (<1024px) */}
      <div
        className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
        onClick={() => setLeftOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Workspace Explorer"
        className="fixed lg:static inset-y-[44px] bottom-[26px] left-0 z-40 w-[220px] shrink-0 flex flex-col border-r overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-crisp)',
        }}
      >
        {/* Explorer Header */}
        <div
          className="h-9 px-3 flex items-center justify-between border-b text-[11px] font-bold uppercase tracking-wider shrink-0"
          style={{
            borderColor: 'var(--border-crisp)',
            color: 'var(--text-muted)',
          }}
        >
          <span>Explorer</span>
          <button
            type="button"
            onClick={() => setLeftOpen(false)}
            aria-label="Close Explorer"
            className="lg:hidden p-1 rounded hover:bg-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Workspace Tree */}
        <nav className="p-2 space-y-0.5" aria-label="Primary Workspace">
          <div
            className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Workspace
          </div>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                  setLeftOpen(false);
                }
              }}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-1.5 rounded text-[13px] font-medium transition-colors border ${
                  isActive
                    ? 'font-semibold border-transparent'
                    : 'border-transparent hover:bg-slate-200/60'
                }`
              }
              style={({ isActive }) =>
                isActive
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-primary)',
                      borderColor: 'var(--accent-primary)',
                    }
                  : { color: 'var(--text-primary)' }
              }
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Active Context Quick Filters */}
        {explorerFilters.length > 0 && (
          <div
            className="mt-2 p-2 border-t space-y-3"
            style={{ borderColor: 'var(--border-crisp)' }}
          >
            <div
              className="px-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              <Filter className="w-3 h-3" />
              <span>Quick Filters</span>
            </div>
            {explorerFilters.map((group) => (
              <div key={group.id} className="space-y-0.5">
                <div
                  className="px-2 text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {group.label}
                </div>
                {group.items.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={node.onClick}
                    className={`w-full flex items-center justify-between px-2.5 py-1 rounded text-xs transition-colors ${
                      node.active ? 'font-semibold' : 'hover:bg-slate-200/60'
                    }`}
                    style={
                      node.active
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-primary)',
                          }
                        : { color: 'var(--text-primary)' }
                    }
                  >
                    <span className="truncate">{node.label}</span>
                    {node.count !== undefined && (
                      <span className="font-mono text-[10px] opacity-75">{node.count}</span>
                    )}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </aside>
    </>
  );
};
