import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { subscribeNetworkStatus, NetworkState } from '../../services/api';
import { TopCommandBar } from './TopCommandBar';
import { LeftExplorer } from './LeftExplorer';
import { RightInspector } from './RightInspector';
import { BottomStatusBar } from './BottomStatusBar';
import { CommandPalette } from './CommandPalette';

export const WorkbenchShell: React.FC = () => {
  const { breadcrumb, utilityActions } = useWorkbench();
  const [networkState, setNetworkState] = useState<NetworkState>('connected');

  useEffect(() => {
    return subscribeNetworkStatus(setNetworkState);
  }, []);

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Layer 1: Top Command Bar */}
      <TopCommandBar networkState={networkState} />

      {/* Middle Row: Layer 2 (Left) + Layer 3 (Center) + Layer 4 (Right) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <LeftExplorer />

        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* Breadcrumb + Utility Strip */}
          <div
            className="h-9 shrink-0 px-4 flex items-center justify-between border-b gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-crisp)',
            }}
          >
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
              {breadcrumb.map((crumb, idx) => (
                <React.Fragment key={`${crumb}-${idx}`}>
                  {idx > 0 && (
                    <ChevronRight
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    />
                  )}
                  <span
                    className={`truncate ${
                      idx === breadcrumb.length - 1 ? 'font-semibold' : ''
                    }`}
                    style={{
                      color:
                        idx === breadcrumb.length - 1
                          ? 'var(--text-primary)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {crumb}
                  </span>
                </React.Fragment>
              ))}
            </nav>

            {utilityActions && (
              <div className="flex items-center gap-2 shrink-0">{utilityActions}</div>
            )}
          </div>

          {/* Scrollable Page Surface */}
          <div className="flex-1 overflow-y-auto p-4 md:p-5">
            <Outlet />
          </div>
        </main>

        <RightInspector />
      </div>

      {/* Layer 5: Bottom Status Bar */}
      <BottomStatusBar networkState={networkState} />

      <CommandPalette />
    </div>
  );
};
