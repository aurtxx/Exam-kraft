import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Palette, PanelLeft, PanelRight, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useWorkbench } from '../../context/WorkbenchContext';
import { getWorkspaceNavForRole } from './LeftExplorer';

interface PaletteAction {
  id: string;
  label: string;
  group: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const { user } = useAuth();
  const { setTheme, toggleHighContrast } = useTheme();
  const { paletteOpen, setPaletteOpen, toggleLeft, toggleRight, confirmIfDirty } = useWorkbench();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (paletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [paletteOpen]);

  const actions = useMemo<PaletteAction[]>(() => {
    const navActions: PaletteAction[] = getWorkspaceNavForRole(user?.role).map((item) => ({
      id: `nav:${item.to}`,
      label: `Go to ${item.label}`,
      group: 'Navigation',
      icon: <ArrowRight className="w-3.5 h-3.5" />,
      run: () => {
        confirmIfDirty(() => {
          setPaletteOpen(false);
          navigate(item.to);
        });
      },
    }));

    const viewActions: PaletteAction[] = [
      {
        id: 'pane:left',
        label: 'Toggle Left Explorer (⌘B)',
        group: 'Layout',
        icon: <PanelLeft className="w-3.5 h-3.5" />,
        run: () => {
          toggleLeft();
          setPaletteOpen(false);
        },
      },
      {
        id: 'pane:right',
        label: 'Toggle Right Inspector (⌘J)',
        group: 'Layout',
        icon: <PanelRight className="w-3.5 h-3.5" />,
        run: () => {
          toggleRight();
          setPaletteOpen(false);
        },
      },
      {
        id: 'theme:cobalt',
        label: 'Theme: Cobalt Blue (Default)',
        group: 'Appearance',
        icon: <Palette className="w-3.5 h-3.5" />,
        run: () => {
          setTheme('cobalt');
          setPaletteOpen(false);
        },
      },
      {
        id: 'theme:teal',
        label: 'Theme: Teal',
        group: 'Appearance',
        icon: <Palette className="w-3.5 h-3.5" />,
        run: () => {
          setTheme('teal');
          setPaletteOpen(false);
        },
      },
      {
        id: 'theme:indigo',
        label: 'Theme: Indigo',
        group: 'Appearance',
        icon: <Palette className="w-3.5 h-3.5" />,
        run: () => {
          setTheme('indigo');
          setPaletteOpen(false);
        },
      },
      {
        id: 'theme:hc',
        label: 'Toggle High Contrast Mode',
        group: 'Appearance',
        icon: <Palette className="w-3.5 h-3.5" />,
        run: () => {
          toggleHighContrast();
          setPaletteOpen(false);
        },
      },
    ];

    return [...navActions, ...viewActions];
  }, [user?.role, confirmIfDirty, navigate, setPaletteOpen, toggleLeft, toggleRight, setTheme, toggleHighContrast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!paletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].run();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-slate-900/50 px-4"
      onClick={() => setPaletteOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded border shadow-xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-crisp)',
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div
          className="flex items-center gap-2 px-3 py-2.5 border-b"
          style={{ borderColor: 'var(--border-crisp)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a workspace route, layout command, or theme…"
            aria-label="Command Palette Search"
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={() => setPaletteOpen(false)}
            aria-label="Close Command Palette"
            className="p-1 rounded hover:bg-slate-100"
          >
            <X className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No matching commands
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.run}
                  className="w-full px-3 py-2 flex items-center justify-between text-left text-xs transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-primary)',
                        }
                      : { color: 'var(--text-primary)' }
                  }
                >
                  <span className="flex items-center gap-2 font-medium">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[10px] uppercase tracking-wider opacity-70">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
