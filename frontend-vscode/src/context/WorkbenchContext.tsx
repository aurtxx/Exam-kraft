import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

export interface ExplorerFilterGroup {
  id: string;
  label: string;
  items: Array<{
    id: string;
    label: string;
    count?: number;
    active: boolean;
    onClick: () => void;
  }>;
}

interface WorkbenchContextValue {
  leftOpen: boolean;
  rightOpen: boolean;
  setLeftOpen: (open: boolean) => void;
  setRightOpen: (open: boolean) => void;
  toggleLeft: () => void;
  toggleRight: () => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  isDirty: boolean;
  setDirty: (dirty: boolean) => void;
  confirmIfDirty: (action: () => void, message?: string) => boolean;
  breadcrumb: string[];
  setBreadcrumb: (crumbs: string[]) => void;
  utilityActions: ReactNode;
  setUtilityActions: (node: ReactNode) => void;
  explorerFilters: ExplorerFilterGroup[];
  setExplorerFilters: (groups: ExplorerFilterGroup[]) => void;
  inspectorTitle: string;
  inspectorContent: ReactNode;
  setInspector: (title: string, content: ReactNode) => void;
  clearInspector: () => void;
}

const LEFT_STORAGE_KEY = 'examkraft_vs_left_open';
const RIGHT_STORAGE_KEY = 'examkraft_vs_right_open';

function getInitialLeftOpen(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem(LEFT_STORAGE_KEY);
  if (saved !== null) return saved === 'true';
  return window.innerWidth >= 1024;
}

function getInitialRightOpen(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem(RIGHT_STORAGE_KEY);
  if (saved !== null) return saved === 'true';
  return window.innerWidth >= 1280;
}

const WorkbenchContext = createContext<WorkbenchContextValue | undefined>(undefined);

export const WorkbenchProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [leftOpen, setLeftOpenState] = useState<boolean>(getInitialLeftOpen);
  const [rightOpen, setRightOpenState] = useState<boolean>(getInitialRightOpen);
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
  const [isDirty, setDirty] = useState<boolean>(false);
  const [breadcrumb, setBreadcrumb] = useState<string[]>(['Workspace']);
  const [utilityActions, setUtilityActions] = useState<ReactNode>(null);
  const [explorerFilters, setExplorerFilters] = useState<ExplorerFilterGroup[]>([]);
  const [inspectorTitle, setInspectorTitle] = useState<string>('Inspector');
  const [inspectorContent, setInspectorContent] = useState<ReactNode>(null);

  const setLeftOpen = useCallback((open: boolean) => {
    setLeftOpenState(open);
    try {
      localStorage.setItem(LEFT_STORAGE_KEY, String(open));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const setRightOpen = useCallback((open: boolean) => {
    setRightOpenState(open);
    try {
      localStorage.setItem(RIGHT_STORAGE_KEY, String(open));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const toggleLeft = useCallback(() => {
    setLeftOpen(!leftOpen);
  }, [leftOpen, setLeftOpen]);

  const toggleRight = useCallback(() => {
    setRightOpen(!rightOpen);
  }, [rightOpen, setRightOpen]);

  const setInspector = useCallback((title: string, content: ReactNode) => {
    setInspectorTitle(title);
    setInspectorContent(content);
  }, []);

  const clearInspector = useCallback(() => {
    setInspectorTitle('Inspector');
    setInspectorContent(null);
  }, []);

  const confirmIfDirty = useCallback(
    (action: () => void, message = 'You have unsaved changes. Discard them and continue?') => {
      if (!isDirty) {
        action();
        return true;
      }
      const ok = window.confirm(message);
      if (ok) {
        setDirty(false);
        action();
      }
      return ok;
    },
    [isDirty]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        setLeftOpen(!leftOpen);
      } else if (key === 'j') {
        e.preventDefault();
        setRightOpen(!rightOpen);
      } else if (key === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [leftOpen, rightOpen, setLeftOpen, setRightOpen]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  return (
    <WorkbenchContext.Provider
      value={{
        leftOpen,
        rightOpen,
        setLeftOpen,
        setRightOpen,
        toggleLeft,
        toggleRight,
        paletteOpen,
        setPaletteOpen,
        isDirty,
        setDirty,
        confirmIfDirty,
        breadcrumb,
        setBreadcrumb,
        utilityActions,
        setUtilityActions,
        explorerFilters,
        setExplorerFilters,
        inspectorTitle,
        inspectorContent,
        setInspector,
        clearInspector,
      }}
    >
      {children}
    </WorkbenchContext.Provider>
  );
};

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) {
    throw new Error('useWorkbench must be used inside WorkbenchProvider');
  }
  return ctx;
}
