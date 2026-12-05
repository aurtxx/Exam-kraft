import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '../../../context/ThemeContext';
import { WorkbenchProvider, useWorkbench } from '../../../context/WorkbenchContext';
import { WorkbenchShell } from '../WorkbenchShell';

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', username: 'faculty1', full_name: 'Prof. Sharma', role: 'FACULTY' },
    logout: vi.fn(),
  }),
}));

const DirtyHarness: React.FC = () => {
  const { setDirty, confirmIfDirty } = useWorkbench();
  return (
    <div>
      <button type="button" onClick={() => setDirty(true)}>
        Make Dirty
      </button>
      <button type="button" onClick={() => confirmIfDirty(() => setDirty(false))}>
        Try Switch
      </button>
    </div>
  );
};

function renderShell(initialRoute = '/teacher') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <ThemeProvider>
        <WorkbenchProvider>
          <Routes>
            <Route element={<WorkbenchShell />}>
              <Route path="/teacher" element={<DirtyHarness />} />
              <Route path="/teacher/question-bank" element={<div>QBank Route</div>} />
            </Route>
          </Routes>
        </WorkbenchProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('WorkbenchShell', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1440 });
  });

  it('renders 5 layers and toggles Explorer & Inspector with localStorage persistence', () => {
    renderShell();
    expect(screen.getByLabelText('Workspace Explorer')).toBeInTheDocument();
    expect(screen.getByLabelText('Context Inspector')).toBeInTheDocument();
    expect(screen.getByLabelText('Workbench Status Bar')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Toggle Explorer'));
    expect(localStorage.getItem('examkraft_vs_left_open')).toBe('false');
    expect(screen.queryByLabelText('Workspace Explorer')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Toggle Inspector'));
    expect(localStorage.getItem('examkraft_vs_right_open')).toBe('false');
    expect(screen.queryByLabelText('Context Inspector')).not.toBeInTheDocument();
  });

  it('opens Command Palette with Ctrl+K and navigates to Question Bank', () => {
    renderShell();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByRole('dialog', { name: 'Command Palette' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Go to Question Bank'));
    expect(screen.getByText('QBank Route')).toBeInTheDocument();
  });

  it('displays Unsaved changes badge and blocks action when confirmIfDirty is cancelled', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderShell();
    fireEvent.click(screen.getByText('Make Dirty'));
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try Switch'));
    expect(confirmSpy).toHaveBeenCalled();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    confirmSpy.mockRestore();
  });
});
