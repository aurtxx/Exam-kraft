import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Menu, Search, HelpCircle, Bell } from 'lucide-react';
import ProfileDropdown from './ProfileDropdown';

interface HeaderProps {
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar, isSidebarOpen }) => {
  const { organization } = useAuth();

  return (
    <header className="h-16 bg-[#FFFFFF] border-b border-[#CBD5E1] px-4 flex items-center justify-between z-30 sticky top-0">
      {/* Left: Menu toggle & Brand */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-expanded={isSidebarOpen}
          className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] border border-transparent hover:border-[#CBD5E1] transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
          aria-label="Toggle Sidebar"
        >
          <Menu size={20} />
        </button>

        <div className="flex items-center gap-2.5">
          {organization?.settings?.logo_url ? (
            <img
              src={organization.settings.logo_url}
              alt={organization.name}
              className="h-8 max-w-[120px] object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0F172A] flex items-center justify-center text-white font-mono font-bold text-sm">
                EK
              </div>
              <span className="font-bold text-base text-[#0F172A] tracking-tight">
                {organization?.name || 'Exam-Kraft'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Center: Search Bar */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-8">
        <div className="relative w-full">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            placeholder="Find Students, Exams, or Batches..."
            className="w-full pl-9 pr-4 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-colors placeholder:text-[#475569]/70"
          />
        </div>
      </div>

      {/* Right: Utility Actions & User Profile */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell size={18} />
        </button>

        <button
          type="button"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors"
          title="Help & Support"
          aria-label="Help & Support"
        >
          <HelpCircle size={18} />
        </button>

        <div className="h-6 w-px bg-[#CBD5E1] mx-1" />

        <ProfileDropdown />
      </div>
    </header>
  );
};

export default Header;
