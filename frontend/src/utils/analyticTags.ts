export type AnalyticTag = 'strong' | 'trap' | 'slow' | 'neutral';
export type DensityMode = 'compact' | 'relaxed';
export type PerPageOption = 10 | 20 | 50;

export const PER_PAGE_OPTIONS: PerPageOption[] = [10, 20, 50];

export interface AnalyticTagMeta {
  tag: AnalyticTag;
  label: string;
  hex: string;
  borderClass: string;
  badgeClass: string;
}

export const ANALYTIC_TAG_META: Record<AnalyticTag, AnalyticTagMeta> = {
  strong: {
    tag: 'strong',
    label: 'Strong',
    hex: '#16A34A',
    borderClass: 'border-l-4 border-l-[#16A34A]',
    badgeClass: 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30',
  },
  trap: {
    tag: 'trap',
    label: 'Trap',
    hex: '#DC2626',
    borderClass: 'border-l-4 border-l-[#DC2626]',
    badgeClass: 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30',
  },
  slow: {
    tag: 'slow',
    label: 'Slow',
    hex: '#D97706',
    borderClass: 'border-l-4 border-l-[#D97706]',
    badgeClass: 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30',
  },
  neutral: {
    tag: 'neutral',
    label: 'Standard',
    hex: '#64748B',
    borderClass: 'border-l-4 border-l-[#CBD5E1]',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
  },
};

export function computeAnalyticTag(input: {
  analytic_tag?: string | null;
  outcome?: string;
  marks?: number;
  marks_awarded?: number;
  time_spent_seconds?: number;
}): AnalyticTag {
  if (
    input.analytic_tag === 'strong' ||
    input.analytic_tag === 'trap' ||
    input.analytic_tag === 'slow' ||
    input.analytic_tag === 'neutral'
  ) {
    return input.analytic_tag;
  }
  if (input.outcome === 'CORRECT' || input.outcome === 'CANCELLED') {
    return 'strong';
  }
  const marks = Number(input.marks_awarded ?? input.marks ?? 0);
  if (marks < 0) {
    return 'trap';
  }
  if (
    (input.time_spent_seconds ?? 0) > 120 &&
    (input.outcome === 'INCORRECT' || input.outcome === 'UNANSWERED')
  ) {
    return 'slow';
  }
  return 'neutral';
}

export function readDensityPreference(storageKey: string): DensityMode {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved === 'compact' || saved === 'relaxed') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return 'relaxed';
}

export function saveDensityPreference(storageKey: string, mode: DensityMode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(storageKey, mode);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function paginateItems<T>(
  items: T[],
  currentPage: number,
  perPage: number
): { items: T[]; totalPages: number; safePage: number } {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    totalPages,
    safePage,
  };
}
