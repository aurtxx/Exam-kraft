import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  CheckCircle,
  Users,
  Settings,
  UserCheck,
  Building2,
  Bell,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Layers,
  LayoutDashboard,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose?: () => void;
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
];

const ADMIN_MANAGEMENT_ITEMS: NavItem[] = [
  { to: '/admin-portal/batches', label: 'Batches', icon: <Layers size={16} /> },
  { to: '/admin-portal/faculty', label: 'Faculty', icon: <UserCheck size={16} /> },
  { to: '/admin-portal/centers', label: 'Centres', icon: <Building2 size={16} /> },
  { to: '/admin-portal/notices', label: 'Notices', icon: <Bell size={16} /> },
];

const ADMIN_SYSTEM_ITEMS: NavItem[] = [
  { to: '/admin-portal/settings', label: 'Settings', icon: <Settings size={18} /> },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const [isManagementOpen, setIsManagementOpen] = useState(true);

  if (!isOpen) return null;

  const isTeacher = user?.role === 'FACULTY';
  const navItems = isTeacher ? TEACHER_NAV_ITEMS : ADMIN_NAV_ITEMS;

  const handleNavClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onClose?.();
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg font-medium text-sm transition-colors border ${
      isActive
        ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold border-[#2563EB]/20'
        : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] border-transparent'
    }`;

  return (
    <>
      {onClose && (
        <div
          className="fixed inset-0 top-16 z-30 bg-[#0F172A]/40 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside className="w-60 min-h-[calc(100vh-4rem)] bg-[#FFFFFF] border-r border-[#CBD5E1] flex flex-col flex-shrink-0 select-none fixed md:static inset-y-0 left-0 top-16 z-40 shadow-lg md:shadow-none">
        {/* Compact Identity Header */}
        <div className="bg-[#F8FAFC] border-b border-[#CBD5E1] p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0F172A] text-white flex items-center justify-center font-mono font-bold text-sm flex-shrink-0">
            {user?.username?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="overflow-hidden">
            <p className="font-semibold text-sm text-[#0F172A] truncate leading-tight">
              {user?.profile?.full_name || user?.username || 'Staff Member'}
            </p>
            <div className="flex items-center gap-1 mt-1">
              <span className="inline-block px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/20">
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
              onClick={handleNavClick}
              className={navLinkClass}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}

          {/* Institution Management Accordion (Admin only) */}
          {!isTeacher && (
            <>
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => setIsManagementOpen(!isManagementOpen)}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569] hover:text-[#0F172A]"
                >
                  <span>Institution Management</span>
                  {isManagementOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>

                {isManagementOpen && (
                  <div className="mt-1 space-y-1">
                    {ADMIN_MANAGEMENT_ITEMS.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={handleNavClick}
                        className={navLinkClass}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 mt-2 border-t border-[#CBD5E1] space-y-1">
                {ADMIN_SYSTEM_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={handleNavClick}
                    className={navLinkClass}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </>
          )}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
