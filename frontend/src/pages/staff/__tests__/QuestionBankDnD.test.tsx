import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import apiClient, {
  apiService,
  addQuestionToExam,
  getMindChunk,
  getResultsExport,
} from '../../../services/api';
import {
  QuestionBankPage,
  filterQuestions,
  paginateQuestions,
  readDensityPreference,
  saveDensityPreference,
  DENSITY_STORAGE_KEY,
} from '../QuestionBankPage';
import type { Question } from '../../../types';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const makeQuestion = (overrides: Partial<Question> & { id: string }): Question => ({
  question_number: 1,
  question_type: 'MCQ_SINGLE',
  content_text: 'Sample question stem',
  positive_marks: 4,
  negative_marks: 1,
  partial_marks: 0,
  ...overrides,
});

describe('Task 2 API methods (addQuestionToExam, getMindChunk, getResultsExport)', () => {
  it('addQuestionToExam posts question_id to /examinations/:id/add-question/', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { status: 'added', exam_id: 'exam-1', question_id: 'q-99' },
    } as never);

    const res = await addQuestionToExam('exam-1', 'q-99');
    expect(postSpy).toHaveBeenCalledWith('/examinations/exam-1/add-question/', {
      question_id: 'q-99',
    });
    expect(res).toEqual({ status: 'added', exam_id: 'exam-1', question_id: 'q-99' });
    expect(apiService.addQuestionToExam).toBe(addQuestionToExam);
  });

  it('getMindChunk fetches /analytics/mind-chunk/', async () => {
    const mockPayload = {
      generated_at: '2026-12-04T04:00:00Z',
      summary: { total_attempts: 25 },
      anomalies: [],
    };
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: mockPayload,
    } as never);

    const res = await getMindChunk();
    expect(getSpy).toHaveBeenCalledWith('/analytics/mind-chunk/');
    expect(res).toEqual(mockPayload);
    expect(apiService.getMindChunk).toBe(getMindChunk);
  });

  it('getResultsExport fetches /analytics/results-export/ with query params', async () => {
    const mockExport = { scope: 'monthly', month: '2026-12', rows: [] };
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: mockExport,
    } as never);

    const params = { scope: 'monthly' as const, month: '2026-12' };
    const res = await getResultsExport(params);
    expect(getSpy).toHaveBeenCalledWith('/analytics/results-export/', { params });
    expect(res).toEqual(mockExport);
    expect(apiService.getResultsExport).toBe(getResultsExport);
  });

  it('getResultsExport supports student and selected scopes', async () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ data: { rows: [] } } as never);

    await getResultsExport({ scope: 'student', student_id: 'stu-7' });
    expect(getSpy).toHaveBeenCalledWith('/analytics/results-export/', {
      params: { scope: 'student', student_id: 'stu-7' },
    });

    await getResultsExport({ scope: 'selected', attempt_ids: 'a1,a2,a3' });
    expect(getSpy).toHaveBeenCalledWith('/analytics/results-export/', {
      params: { scope: 'selected', attempt_ids: 'a1,a2,a3' },
    });
  });
});

describe('QuestionBankPage filtering & pagination helpers', () => {
  const sampleQuestions: Question[] = [
    makeQuestion({
      id: 'q1',
      question_number: 1,
      section: 'Physics',
      question_type: 'MCQ_SINGLE',
      content_text: 'Calculate the escape velocity of Earth.',
    }),
    makeQuestion({
      id: 'q2',
      question_number: 2,
      section_name: 'Chemistry',
      question_type: 'NUMERICAL',
      content_text: 'Find the pH of 0.01M HCl solution.',
    }),
    makeQuestion({
      id: 'q3',
      question_number: 3,
      section: 'Mathematics',
      question_type: 'MCQ_MULTI',
      content_text: 'Evaluate the definite integral of sin(x).',
    }),
  ];

  it('returns all questions when search query is empty or whitespace', () => {
    expect(filterQuestions(sampleQuestions, '')).toHaveLength(3);
    expect(filterQuestions(sampleQuestions, '   ')).toHaveLength(3);
  });

  it('filters questions by stem text, question_type, and subject case-insensitively', () => {
    expect(filterQuestions(sampleQuestions, 'escape velocity').map((q) => q.id)).toEqual(['q1']);
    expect(filterQuestions(sampleQuestions, 'numerical').map((q) => q.id)).toEqual(['q2']);
    expect(filterQuestions(sampleQuestions, 'chemistry').map((q) => q.id)).toEqual(['q2']);
    expect(filterQuestions(sampleQuestions, 'mcq_multi').map((q) => q.id)).toEqual(['q3']);
    expect(filterQuestions(sampleQuestions, 'nonexistent')).toEqual([]);
  });

  it('paginates questions for 10, 20, and 50 per page and clamps out-of-range pages', () => {
    const fiftyFive = Array.from({ length: 55 }, (_, i) =>
      makeQuestion({ id: `q-${i + 1}`, question_number: i + 1 })
    );

    const p1 = paginateQuestions(fiftyFive, 1, 10);
    expect(p1.totalPages).toBe(6);
    expect(p1.currentPage).toBe(1);
    expect(p1.items).toHaveLength(10);
    expect(p1.startIndex).toBe(0);
    expect(p1.endIndex).toBe(10);

    const p6 = paginateQuestions(fiftyFive, 6, 10);
    expect(p6.items).toHaveLength(5);
    expect(p6.startIndex).toBe(50);
    expect(p6.endIndex).toBe(55);

    const p20 = paginateQuestions(fiftyFive, 2, 20);
    expect(p20.totalPages).toBe(3);
    expect(p20.items).toHaveLength(20);
    expect(p20.items[0].id).toBe('q-21');

    const p50 = paginateQuestions(fiftyFive, 2, 50);
    expect(p50.totalPages).toBe(2);
    expect(p50.items).toHaveLength(5);

    const clampedHigh = paginateQuestions(fiftyFive, 99, 20);
    expect(clampedHigh.currentPage).toBe(3);

    const clampedLow = paginateQuestions(fiftyFive, 0, 10);
    expect(clampedLow.currentPage).toBe(1);

    const empty = paginateQuestions([], 1, 10);
    expect(empty.totalPages).toBe(1);
    expect(empty.currentPage).toBe(1);
    expect(empty.items).toEqual([]);
  });
});

describe('QuestionBankPage density persistence & SSR render', () => {
  it('persists and reads Compact / Relaxed density preference from localStorage', () => {
    const store: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
    });

    expect(readDensityPreference()).toBe('relaxed');
    saveDensityPreference('compact');
    expect(store[DENSITY_STORAGE_KEY]).toBe('compact');
    expect(readDensityPreference()).toBe('compact');
    saveDensityPreference('relaxed');
    expect(readDensityPreference()).toBe('relaxed');
  });

  it('renders QuestionBankPage cleanly without throwing', () => {
    const html = renderToStaticMarkup(<QuestionBankPage />);
    expect(html).toContain('Question Bank Studio');
    expect(html).toContain('New Question Paper');
  });
});
