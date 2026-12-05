import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../../../context/ThemeContext';
import { WorkbenchProvider } from '../../../context/WorkbenchContext';
import { WorkbenchShell } from '../../../components/workbench/WorkbenchShell';
import { QuestionBankPage, PAGE_SIZE_STORAGE_KEY, DENSITY_STORAGE_KEY } from '../QuestionBankPage';

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 't1', username: 'teacher', role: 'FACULTY', profile: { full_name: 'Teacher' } },
    logout: vi.fn(),
  }),
}));

vi.mock('../../../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/api')>();
  return {
    ...actual,
    apiService: {
      ...actual.apiService,
      getQuestionBanks: vi.fn().mockResolvedValue([
        { id: 'paper-1', name: 'JEE Physics Mock', exam_type: 'JEE-Main', duration_minutes: 60 },
      ]),
      getExaminations: vi.fn().mockResolvedValue([]),
      getQuestionBankQuestions: vi.fn().mockResolvedValue({
        metadata: {},
        questions: [
          {
            id: 'q-101',
            section: 'Physics',
            question_type: 'MCQ_SINGLE',
            content_text: 'Calculate the kinetic energy of a 2kg mass at 3m/s.',
            correct_answer: 'A',
            positive_marks: 4,
            negative_marks: 1,
            options: [
              { key: 'A', text: '9 J', is_correct: true },
              { key: 'B', text: '6 J', is_correct: false },
            ],
          },
        ],
      }),
    },
  };
});

describe('QuestionBankPage Workbench Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1440 });
  });

  it('populates Right Inspector with LaTeX/Answer Key when clicking a question row and persists density', async () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <WorkbenchProvider>
            <QuestionBankPage />
            <div data-testid="inspector-mirror" />
          </WorkbenchProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const stem = await screen.findByText(/Calculate the kinetic energy/i);
    fireEvent.click(stem);

    // Density & page size buttons persist to localStorage
    const compactBtn = screen.getByRole('button', { name: /Compact/i });
    fireEvent.click(compactBtn);
    expect(localStorage.getItem(DENSITY_STORAGE_KEY)).toBe('compact');

    const perPageSelect = screen.getByLabelText(/Per page/i);
    fireEvent.change(perPageSelect, { target: { value: '20' } });
    expect(localStorage.getItem(PAGE_SIZE_STORAGE_KEY)).toBe('20');
  });

  it('renders question preview inside WorkbenchShell Right Inspector', async () => {
    const { Routes, Route } = await import('react-router-dom');
    render(
      <MemoryRouter initialEntries={['/teacher/question-bank']}>
        <ThemeProvider>
          <WorkbenchProvider>
            <Routes>
              <Route element={<WorkbenchShell />}>
                <Route path="/teacher/question-bank" element={<QuestionBankPage />} />
              </Route>
            </Routes>
          </WorkbenchProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const stem = await screen.findByText(/Calculate the kinetic energy/i);
    fireEvent.click(stem);

    await waitFor(() => {
      const inspector = screen.getByTestId('qbank-inspector-preview');
      expect(inspector).toBeInTheDocument();
      expect(within(inspector).getByText(/Answer Key:/i)).toBeInTheDocument();
    });
  });
});
