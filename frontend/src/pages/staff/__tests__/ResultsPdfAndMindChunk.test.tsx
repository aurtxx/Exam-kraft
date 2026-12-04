import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', username: 'admin', role: 'ORG_ADMIN', profile: { full_name: 'Admin User' } },
    organization: { id: 'org1', name: 'ExamKraft Academy', slug: 'examkraft' },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

import {
  ANALYTIC_TAG_META,
  computeAnalyticTag,
  paginateItems,
  readDensityPreference,
  saveDensityPreference,
} from '../../../utils/analyticTags';
import {
  BatchAnalyticsPage,
  BATCH_DENSITY_STORAGE_KEY,
} from '../BatchAnalyticsPage';
import {
  ExamResultReportPage,
  REPORT_DENSITY_STORAGE_KEY,
} from '../../student/ExamResultReportPage';
import { AdminDashboard } from '../../admin/AdminDashboard';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Task 3: Analytic tags, density persistence, and pagination', () => {
  it('computeAnalyticTag classifies strong, trap, slow, and neutral items', () => {
    expect(computeAnalyticTag({ outcome: 'CORRECT', marks: 4, time_spent_seconds: 30 })).toBe('strong');
    expect(computeAnalyticTag({ outcome: 'CANCELLED', marks: 0, time_spent_seconds: 10 })).toBe('strong');
    expect(computeAnalyticTag({ outcome: 'INCORRECT', marks: -1, time_spent_seconds: 40 })).toBe('trap');
    expect(computeAnalyticTag({ outcome: 'UNANSWERED', marks: 0, time_spent_seconds: 150 })).toBe('slow');
    expect(computeAnalyticTag({ outcome: 'UNANSWERED', marks: 0, time_spent_seconds: 20 })).toBe('neutral');
    expect(
      computeAnalyticTag({ analytic_tag: 'trap', outcome: 'CORRECT', marks: 4 })
    ).toBe('trap');
  });

  it('ANALYTIC_TAG_META uses exact emerald, crimson, and amber hex colors', () => {
    expect(ANALYTIC_TAG_META.strong.hex).toBe('#16A34A');
    expect(ANALYTIC_TAG_META.trap.hex).toBe('#DC2626');
    expect(ANALYTIC_TAG_META.slow.hex).toBe('#D97706');
  });

  it('persists Compact / Relaxed density preference in localStorage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    });

    expect(readDensityPreference(BATCH_DENSITY_STORAGE_KEY)).toBe('relaxed');
    saveDensityPreference(BATCH_DENSITY_STORAGE_KEY, 'compact');
    expect(readDensityPreference(BATCH_DENSITY_STORAGE_KEY)).toBe('compact');

    saveDensityPreference(REPORT_DENSITY_STORAGE_KEY, 'compact');
    expect(readDensityPreference(REPORT_DENSITY_STORAGE_KEY)).toBe('compact');
  });

  it('paginates items across 10 / 20 / 50 page sizes and clamps out-of-range pages', () => {
    const items = Array.from({ length: 55 }, (_, i) => i + 1);
    const p10 = paginateItems(items, 2, 10);
    expect(p10.totalPages).toBe(6);
    expect(p10.safePage).toBe(2);
    expect(p10.items).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);

    const p20 = paginateItems(items, 99, 20);
    expect(p20.totalPages).toBe(3);
    expect(p20.safePage).toBe(3);
    expect(p20.items).toHaveLength(15);

    const p50 = paginateItems(items, 1, 50);
    expect(p50.totalPages).toBe(2);
    expect(p50.items).toHaveLength(50);
  });
});

describe('Task 3: Print CSS & Page Rendering', () => {
  it('index.css defines @media print, .no-print, A4 @page, and print-color-adjust: exact', () => {
    const cssPath = path.resolve(__dirname, '../../../index.css');
    const css = fs.readFileSync(cssPath, 'utf-8');
    expect(css).toContain('@media print');
    expect(css).toContain('.no-print');
    expect(css).toContain('size: A4');
    expect(css).toContain('print-color-adjust: exact');
  });

  it('AdminDashboard renders Mind Chunk AI Agent Diagnostics card with JSON & MD export buttons', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );
    expect(html).toContain('Mind Chunk — AI Agent Diagnostics');
    expect(html).toContain('Download JSON');
    expect(html).toContain('Copy AI Prompt');
    expect(html).toContain('Download AI Prompt (.md)');
    expect(html).toContain('Question Anomalies');
    expect(html).toContain('Overdue Attempts');
    expect(html).toContain('System Issues');
  });

  it('BatchAnalyticsPage and ExamResultReportPage render without runtime errors', () => {
    const batchHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BatchAnalyticsPage />
      </MemoryRouter>
    );
    expect(batchHtml).toContain('Compiling Cohort Analytics');

    const reportHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ExamResultReportPage />
      </MemoryRouter>
    );
    expect(reportHtml).toContain('Generating Performance Report');
  });
});
