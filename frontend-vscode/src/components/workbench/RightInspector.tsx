import React from 'react';
import { X, Info, Keyboard } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { useTheme } from '../../context/ThemeContext';

export const RightInspector: React.FC = () => {
  const { rightOpen, setRightOpen, inspectorTitle, inspectorContent } = useWorkbench();
  const { theme, highContrast } = useTheme();

  if (!rightOpen) return null;

  return (
    <>
      {/* Backdrop for <1280px */}
      <div
        className="fixed inset-0 bg-slate-900/40 z-30 xl:hidden"
        onClick={() => setRightOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Context Inspector"
        className="fixed xl:static inset-y-[44px] bottom-[26px] right-0 z-40 w-[320px] shrink-0 flex flex-col border-l overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-crisp)',
        }}
      >
        <div
          className="h-9 px-3 flex items-center justify-between border-b shrink-0"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-crisp)',
          }}
        >
          <span
            className="text-[11px] font-bold uppercase tracking-wider truncate"
            style={{ color: 'var(--text-muted)' }}
          >
            {inspectorTitle}
          </span>
          <button
            type="button"
            onClick={() => setRightOpen(false)}
            aria-label="Close Inspector"
            className="p-1 rounded hover:bg-slate-200"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3 flex-1 overflow-y-auto text-sm" style={{ color: 'var(--text-primary)' }}>
          {inspectorContent ? (
            inspectorContent
          ) : (
            <div className="space-y-4">
              <div
                className="p-3 rounded border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-crisp)',
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <Info className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                  <span>Context Inspector</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Select a question, exam, or system panel in the main workspace to inspect its
                  live LaTeX preview, answer key, or telemetry right here.
                </p>
              </div>

              <div
                className="p-3 rounded border space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-crisp)',
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <Keyboard className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                  <span>Shortcuts</span>
                </div>
                <ul className="space-y-1.5 text-xs">
                  <li className="flex items-center justify-between">
                    <span style={{ color: 'var(--text-muted)' }}>Toggle Explorer</span>
                    <kbd className="font-mono px-1.5 py-0.5 rounded border text-[11px]">⌘/Ctrl + B</kbd>
                  </li>
                  <li className="flex items-center justify-between">
                    <span style={{ color: 'var(--text-muted)' }}>Toggle Inspector</span>
                    <kbd className="font-mono px-1.5 py-0.5 rounded border text-[11px]">⌘/Ctrl + J</kbd>
                  </li>
                  <li className="flex items-center justify-between">
                    <span style={{ color: 'var(--text-muted)' }}>Command Palette</span>
                    <kbd className="font-mono px-1.5 py-0.5 rounded border text-[11px]">⌘/Ctrl + K</kbd>
                  </li>
                </ul>
              </div>

              <div className="text-[11px] px-1" style={{ color: 'var(--text-muted)' }}>
                Active Appearance: <span className="font-semibold uppercase">{theme}</span>
                {highContrast ? ' + High Contrast' : ''}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
