import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  CheckCircle,
  Users,
  Settings,
  CreditCard,
  Palette,
  PlayCircle,
  UserCheck,
  Building2,
  Bell,
  Star,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Layers,
  LayoutDashboard,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

const TEACHER_NAV_ITEMS: NavItem[] = [
  { to: '/teacher', label: 'Dashboard', icon: <LayoutDashboard size={18} />, end: true },
  { to: '/teacher/question-bank', label: 'Question Bank', icon: <BookOpen size={18} /> },
];

const ADMIN_NAV_ITEMS: NavItem[] = [
  { to: '/admin-portal', label: 'Dashboard', icon: <LayoutDashboard size={18} />, end: true },
  { to: '/admin-portal/exams', label: 'Exams', icon: <CheckCircle size={18} /> },
  { to: '/admin-portal/question-bank', label: 'Question Bank', icon: <BookOpen size={18} /> },
  { to: '/admin-portal/students', label: 'Students', icon: <Users size={18} /> },
  { to: '/admin-portal/settings', label: 'Settings', icon: <Settings size={18} /> },
  { to: '/admin-portal/plans', label: 'Payments & Plans', icon: <CreditCard size={18} /> },
  { to: '/admin-portal/customize', label: 'Customize Site', icon: <Palette size={18} /> },
  { to: '/admin-portal/demo-videos', label: 'Demo Videos', icon: <PlayCircle size={18} /> },
];

const ADMIN_MANAGEMENT_ITEMS: NavItem[] = [
  { to: '/admin-portal/batches', label: 'Batches', icon: <Layers size={16} /> },
  { to: '/admin-portal/faculty', label: 'Faculty', icon: <UserCheck size={16} /> },
  { to: '/admin-portal/centers', label: 'Centres', icon: <Building2 size={16} /> },
  { to: '/admin-portal/notices', label: 'Notices', icon: <Bell size={16} /> },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen }) => {
  const { user } = useAuth();
  const [isManagementOpen, setIsManagementOpen] = useState(true);

  if (!isOpen) return null;

  const isTeacher = user?.role === 'FACULTY';
  const navItems = isTeacher ? TEACHER_NAV_ITEMS : ADMIN_NAV_ITEMS;

  return (
    <aside className="w-64 min-h-[calc(100vh-4rem)] bg-white border-r border-slate-200 flex flex-col flex-shrink-0 select-none">
      {/* User Profile Card Banner */}
      <div className="bg-gradient-to-r from-navy-900 to-primary-600 p-4 text-white flex items-center gap-3 shadow-inner">
        <div className="w-12 h-12 rounded-full border-2 border-white/60 bg-white/20 flex items-center justify-center font-bold text-lg">
          {user?.username?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div className="overflow-hidden">
          <p className="font-semibold text-sm truncate leading-tight">
            {user?.profile?.full_name || user?.username || 'Staff Member'}
          </p>
          <div className="flex items-center gap-1 mt-0.5">
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white/20 text-white">
              {user?.role || 'Staff'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Navigation Menu */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto custom-scrollbar">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all ${
                isActive
                  ? 'bg-primary-50 text-primary-600 font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-primary-600 hover:bg-slate-50'
              }`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}

        {/* Institution Management Accordion (Admin only) */}
        {!isTeacher && (
          <div className="pt-2">
            <button
              onClick={() => setIsManagementOpen(!isManagementOpen)}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
            >
              <span>Institution Management</span>
              {isManagementOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {isManagementOpen && (
              <div className="mt-1 space-y-1 pl-2">
                {ADMIN_MANAGEMENT_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-primary-50 text-primary-600 font-semibold'
                          : 'text-slate-600 hover:text-primary-600 hover:bg-slate-50'
                      }`
                    }
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Bottom Upgrade CTA (Admin only) */}
      {!isTeacher && (
        <div className="p-3 border-t border-slate-200">
          <div className="bg-gradient-to-br from-amber-50 to-amber-100/60 border border-amber-200 rounded-2xl p-3">
            <div className="flex items-center gap-2 text-amber-800 font-semibold text-xs">
              <Star size={16} className="text-amber-500 fill-amber-500" />
              <span>Exam-Kraft Dedicated</span>
            </div>
            <p className="text-[11px] text-amber-700 mt-1 leading-snug">
              Support for 500+ concurrent live candidates and dedicated database.
            </p>
            <button className="mt-2.5 w-full bg-accent-gold hover:bg-[#e69b14] text-white py-1.5 px-3 rounded-xl text-xs font-bold transition-colors shadow-sm">
              Upgrade Plan
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
