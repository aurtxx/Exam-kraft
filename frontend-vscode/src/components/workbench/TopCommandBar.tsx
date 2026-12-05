import React from 'react';
import {
  PanelLeft,
  PanelRight,
  Search,
  LogOut,
  Contrast,
  AlertTriangle,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme, MaterialTheme } from '../../context/ThemeContext';
import { useWorkbench } from '../../context/WorkbenchContext';
import { NetworkState } from '../../services/api';

interface TopCommandBarProps {
  networkState: NetworkState;
}

const THEME_OPTIONS: Array<{ id: MaterialTheme; label: string; swatch: string }> = [
  { id: 'cobalt', label: 'Cobalt', swatch: '#2563EB' },
  { id: 'teal', label: 'Teal', swatch: '#0D9488' },
  { id: 'indigo', label: 'Indigo', swatch: '#4F46E5' },
];

export const TopCommandBar: React.FC<TopCommandBarProps> = ({ networkState }) => {
  const { user, logout } = useAuth();
  const { theme, setTheme, highContrast, toggleHighContrast } = useTheme();
  const { leftOpen, rightOpen, toggleLeft, toggleRight, setPaletteOpen, confirmIfDirty } =
    useWorkbench();

  const roleLabel =
    user?.role === 'SUPERADMIN' || user?.role === 'ORG_ADMIN'
      ? 'Admin'
      : user?.role === 'FACULTY'
      ? 'Teacher'
      : 'Student';

  return (
    <header
      className="h-[44px] shrink-0 flex items-center justify-between px-3 border-b border-slate-800 text-white select-none z-30"
      style={{ backgroundColor: 'var(--bg-command)' }}
    >
      {/* Left: Pane Toggles + Brand */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={toggleLeft}
          aria-label="Toggle Explorer"
          title="Toggle Explorer (Ctrl/Cmd + B)"
          className={`p-1.5 rounded border transition-colors ${
            leftOpen
              ? 'bg-slate-800 border-slate-600 text-white'
              : 'border-transparent text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={toggleRight}
          aria-label="Toggle Inspector"
          title="Toggle Inspector (Ctrl/Cmd + J)"
          className={`p-1.5 rounded border transition-colors ${
            rightOpen
              ? 'bg-slate-800 border-slate-600 text-white'
              : 'border-transparent text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <PanelRight className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 pl-1 truncate">
          <span className="font-bold tracking-tight text-sm text-white truncate">
            Exam-Kraft
          </span>
          <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-slate-800 text-slate-200 border border-slate-700">
            {roleLabel} Studio
          </span>
        </div>
      </div>

      {/* Center: Command Palette Trigger */}
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-label="Open Command Palette"
        className="hidden md:flex items-center justify-between gap-4 w-72 lg:w-96 px-2.5 py-1 rounded bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 transition-colors"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">Jump to workspace, exam, or theme…</span>
        </span>
        <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
          ⌘K
        </kbd>
      </button>

      {/* Right: Network Alert + Theme Controls + User */}
      <div className="flex items-center gap-2">
        {networkState === 'waking' && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40"
          >
            <AlertTriangle className="w-3 h-3" />
            <span className="hidden sm:inline">Waking server…</span>
          </span>
        )}
        {networkState === 'offline' && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/20 text-red-300 border border-red-500/40"
          >
            <WifiOff className="w-3 h-3" />
            <span className="hidden sm:inline">Offline</span>
          </span>
        )}

        {/* Material Theme Swatches */}
        <div
          className="hidden sm:flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded px-1.5 py-0.5"
          aria-label="Material Theme"
        >
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              title={`${opt.label} Theme`}
              aria-label={`${opt.label} theme`}
              aria-pressed={theme === opt.id}
              className={`w-3.5 h-3.5 rounded-full border transition-transform ${
                theme === opt.id ? 'border-white scale-110' : 'border-slate-600 opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: opt.swatch }}
            />
          ))}
          <button
            type="button"
            onClick={toggleHighContrast}
            title="Toggle High Contrast"
            aria-label="Toggle High Contrast"
            aria-pressed={highContrast}
            className={`ml-1 px-1 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
              highContrast
                ? 'bg-white text-black border-white'
                : 'text-slate-300 border-slate-600 hover:text-white'
            }`}
          >
            <Contrast className="w-3 h-3 inline mr-0.5" />
            HC
          </button>
        </div>

        <span className="hidden lg:inline text-xs text-slate-300 font-medium max-w-[140px] truncate">
          {user?.profile?.full_name || user?.username}
        </span>

        <button
          type="button"
          onClick={() => confirmIfDirty(logout)}
          title="Sign Out"
          aria-label="Sign Out"
          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
};
