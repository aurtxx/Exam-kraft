import React from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useWorkbench } from '../../context/WorkbenchContext';
import { NetworkState } from '../../services/api';

interface BottomStatusBarProps {
  networkState: NetworkState;
}

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({ networkState }) => {
  const { theme, highContrast } = useTheme();
  const { isDirty } = useWorkbench();
  const location = useLocation();

  const statusConfig =
    networkState === 'waking'
      ? { dot: '#F59E0B', text: 'Waking server…' }
      : networkState === 'offline'
      ? { dot: '#EF4444', text: 'Offline' }
      : { dot: '#22C55E', text: 'Connected' };

  return (
    <footer
      aria-label="Workbench Status Bar"
      className="h-[26px] shrink-0 px-3 flex items-center justify-between border-t border-slate-800 text-[11px] font-mono text-slate-300 select-none z-30"
      style={{ backgroundColor: 'var(--bg-command)' }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: statusConfig.dot }}
            aria-hidden="true"
          />
          <span>{statusConfig.text}</span>
        </span>
        <span className="hidden sm:inline text-slate-500">|</span>
        <span className="hidden sm:inline truncate text-slate-400">{location.pathname}</span>
      </div>

      <div className="flex items-center gap-3">
        {isDirty && (
          <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-sans font-semibold text-[10px]">
            Unsaved changes
          </span>
        )}
        <span className="uppercase text-slate-300">
          {theme}
          {highContrast ? ' · HC' : ''}
        </span>
        <span className="hidden md:inline text-slate-400">
          ⌘B Explorer · ⌘J Inspector · ⌘K Command
        </span>
      </div>
    </footer>
  );
};
