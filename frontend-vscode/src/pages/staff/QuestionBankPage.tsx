import MathRenderer from '../../components/MathRenderer';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { apiService, importQuestionZip, addQuestionToExam } from '../../services/api';
import { QuestionBank, Question, QuestionOption, BulkImportResult, Examination } from '../../types';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  Plus,
  BookOpen,
  Trash2,
  Lock,
  FileQuestion,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  UploadCloud,
  FileArchive,
  FileSpreadsheet,
  FileJson,
  CheckCircle2,
  Image as ImageIcon,
  Search,
  GripVertical,
  PanelRight,
  Layers,
} from 'lucide-react';

type UploadTab = 'zip' | 'excel' | 'json';
type DiagramMode = 'webp' | 'raw';
export type DensityMode = 'compact' | 'relaxed';
export type PerPageOption = 10 | 20 | 50;

export const DENSITY_STORAGE_KEY = 'examkraft_qbank_density';
export const PAGE_SIZE_STORAGE_KEY = 'examkraft_qbank_page_size';

export function readPerPagePreference(): PerPageOption {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
      if (saved === 10 || saved === 20 || saved === 50) {
        return saved;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return 10;
}

export function savePerPagePreference(value: PerPageOption): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(value));
    }
  } catch {
    // Ignore storage errors
  }
}

export function readDensityPreference(): DensityMode {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(DENSITY_STORAGE_KEY);
      if (saved === 'compact' || saved === 'relaxed') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors in SSR or restricted contexts
  }
  return 'relaxed';
}

export function saveDensityPreference(mode: DensityMode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DENSITY_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function filterQuestions(questions: Question[], query: string): Question[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return questions;
  return questions.filter((q) => {
    const stem = (q.content_text || '').toLowerCase();
    const qType = (q.question_type || '').toLowerCase();
    const subject = (q.section || q.section_name || '').toLowerCase();
    return stem.includes(normalized) || qType.includes(normalized) || subject.includes(normalized);
  });
}

export function paginateQuestions(
  questions: Question[],
  page: number,
  perPage: PerPageOption
): { items: Question[]; totalPages: number; currentPage: number; startIndex: number; endIndex: number } {
  const totalPages = Math.max(1, Math.ceil(questions.length / perPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * perPage;
  const items = questions.slice(startIndex, startIndex + perPage);
  const endIndex = startIndex + items.length;
  return { items, totalPages, currentPage: safePage, startIndex, endIndex };
}

export const QuestionBankPage: React.FC = () => {
  const [papers, setPapers] = useState<QuestionBank[]>([]);
  const [selectedPaper, setSelectedPaper] = useState<QuestionBank | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loadingPapers, setLoadingPapers] = useState<boolean>(true);
  const [loadingQuestions, setLoadingQuestions] = useState<boolean>(false);

  // Upload Zone State
  const [uploadTab, setUploadTab] = useState<UploadTab>('zip');
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [jsonInput, setJsonInput] = useState<string>('');
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadResult, setUploadResult] = useState<BulkImportResult | null>(null);
  const [uploadError, setUploadError] = useState<string>('');

  // Diagram Preview Mode (WebP / Raw)
  const [defaultDiagramMode, setDefaultDiagramMode] = useState<DiagramMode>('webp');
  const [questionDiagramModes, setQuestionDiagramModes] = useState<Record<string, DiagramMode>>({});

  // New Paper Modal State
  const [newPaperModalOpen, setNewPaperModalOpen] = useState<boolean>(false);
  const [paperForm, setPaperForm] = useState({
    name: '',
    exam_type: 'JEE-Main',
    duration_minutes: 60,
    instructions: '',
  });

  // Question Authoring Modal State (#form-addq)
  const [qModalOpen, setQModalOpen] = useState<boolean>(false);
  const [qForm, setQForm] = useState<{
    section: string;
    question_type: string;
    content_text: string;
    explanation: string;
    key: string;
    positive_marks: number;
    negative_marks: number;
    partial_marks: number;
    coding_language: string;
    code_boilerplate: string;
    options: QuestionOption[];
  }>({
    section: 'Physics',
    question_type: 'MCQ_SINGLE',
    content_text: '',
    explanation: '',
    key: 'A',
    positive_marks: 4.0,
    negative_marks: 1.0,
    partial_marks: 0.0,
    coding_language: 'python',
    code_boilerplate: 'def solve():\n    pass',
    options: [
      { key: 'A', text: '', is_correct: true },
      { key: 'B', text: '', is_correct: false },
      { key: 'C', text: '', is_correct: false },
      { key: 'D', text: '', is_correct: false },
    ],
  });

  const [previewTab, setPreviewTab] = useState<'editor' | 'preview'>('editor');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const {
    setBreadcrumb,
    setExplorerFilters,
    setInspector,
    clearInspector,
    setRightOpen,
    setDirty,
    confirmIfDirty,
  } = useWorkbench();

  // Search, Density, Pagination & Drag-and-Drop to Exam Paper State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [density, setDensity] = useState<DensityMode>(() => readDensityPreference());
  const [perPage, setPerPage] = useState<PerPageOption>(() => readPerPagePreference());
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [loadingExams, setLoadingExams] = useState<boolean>(false);
  const [dropPanelOpen, setDropPanelOpen] = useState<boolean>(true);
  const [draggingQuestionId, setDraggingQuestionId] = useState<string | null>(null);
  const [dragOverExamId, setDragOverExamId] = useState<string | null>(null);
  const [addingToExamId, setAddingToExamId] = useState<string | null>(null);
  const [examPickerQuestionId, setExamPickerQuestionId] = useState<string | null>(null);
  const [dndToast, setDndToast] = useState<{ type: 'success' | 'error'; message: string; examId?: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchPapers = async () => {
    try {
      setLoadingPapers(true);
      const data = await apiService.getQuestionBanks();
      setPapers(data);
      if (data.length > 0 && !selectedPaper) {
        setSelectedPaper(data[0]);
      }
    } catch (err) {
      console.error('Failed to load question papers:', err);
    } finally {
      setLoadingPapers(false);
    }
  };

  const fetchExaminations = async () => {
    try {
      setLoadingExams(true);
      const data = await apiService.getExaminations();
      setExaminations(data);
    } catch (err) {
      console.error('Failed to load examinations:', err);
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    fetchPapers();
    fetchExaminations();
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchQuestions = async (paperId: string) => {
    try {
      setLoadingQuestions(true);
      const res = await apiService.getQuestionBankQuestions(paperId);
      setQuestions(res.questions || []);
    } catch (err) {
      console.error('Failed to load questions:', err);
    } finally {
      setLoadingQuestions(false);
    }
  };

  useEffect(() => {
    if (selectedPaper) {
      fetchQuestions(selectedPaper.id);
      setUploadResult(null);
      setUploadError('');
      setCurrentPage(1);
    }
  }, [selectedPaper]);

  const handleZipUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaper || !zipFile) return;

    try {
      setUploading(true);
      setUploadError('');
      setUploadResult(null);
      const res = await importQuestionZip(selectedPaper.id, zipFile);
      setUploadResult(res);
      setZipFile(null);
      await fetchQuestions(selectedPaper.id);
      await fetchPapers();
    } catch (err: any) {
      setUploadError(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          'Failed to import Capture ZIP bundle.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleCsvUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaper || !csvFile) return;

    if (!csvFile.name.toLowerCase().endsWith('.csv')) {
      setUploadError('Please upload a .csv file (or use Capture ZIP for bundled images).');
      return;
    }

    try {
      setUploading(true);
      setUploadError('');
      setUploadResult(null);

      const text = await csvFile.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        setUploadError('CSV must contain a header row and at least one question row.');
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      let createdCount = 0;
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim());
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] ?? '';
        });

        const content = row.content_text || row.question || '';
        if (!content) {
          errors.push(`Row ${i + 1}: missing content_text`);
          continue;
        }

        const key = (row.key || 'A').toUpperCase();
        const options: QuestionOption[] = ['A', 'B', 'C', 'D']
          .map((optKey) => ({
            key: optKey,
            text: row[`option_${optKey.toLowerCase()}`] || '',
            is_correct: key.split('|').includes(optKey) || key === optKey,
          }))
          .filter((o) => o.text.length > 0);

        try {
          await apiService.createQuestion(selectedPaper.id, {
            section: row.section || 'General',
            question_type: row.question_type || 'MCQ_SINGLE',
            content_text: content,
            key,
            positive_marks: parseFloat(row.positive_marks || '4') || 4,
            negative_marks: parseFloat(row.negative_marks || '1') || 0,
            partial_marks: parseFloat(row.partial_marks || '0') || 0,
            options,
          });
          createdCount += 1;
        } catch {
          errors.push(`Row ${i + 1}: failed to save question`);
        }
      }

      setUploadResult({
        status: errors.length > 0 && createdCount === 0 ? 'ERROR' : 'SUCCESS',
        created_count: createdCount,
        total_processed: lines.length - 1,
        errors,
      });
      setCsvFile(null);
      await fetchQuestions(selectedPaper.id);
      await fetchPapers();
    } catch {
      setUploadError('Failed to parse CSV file.');
    } finally {
      setUploading(false);
    }
  };

  const handleJsonUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaper || !jsonInput.trim()) return;

    try {
      setUploading(true);
      setUploadError('');
      setUploadResult(null);

      const parsed = JSON.parse(jsonInput);
      const items: Record<string, unknown>[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
          ? parsed.questions
          : [];

      if (items.length === 0) {
        setUploadError('JSON must be a non-empty array of question objects.');
        return;
      }

      let createdCount = 0;
      const errors: string[] = [];

      for (let i = 0; i < items.length; i++) {
        try {
          await apiService.createQuestion(selectedPaper.id, items[i]);
          createdCount += 1;
        } catch {
          errors.push(`Item ${i + 1}: failed to import`);
        }
      }

      setUploadResult({
        status: errors.length > 0 && createdCount === 0 ? 'ERROR' : 'SUCCESS',
        created_count: createdCount,
        total_processed: items.length,
        errors,
      });
      if (createdCount > 0) {
        setJsonInput('');
      }
      await fetchQuestions(selectedPaper.id);
      await fetchPapers();
    } catch {
      setUploadError('Invalid JSON payload. Check syntax and try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paperForm.name.trim()) return;
    try {
      setIsSubmitting(true);
      const newP = await apiService.createQuestionBank(paperForm);
      setNewPaperModalOpen(false);
      await fetchPapers();
      setSelectedPaper(newP);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to create question paper.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openAddQuestionModal = () => {
    setQForm({
      section: selectedPaper?.subjects?.[0] || 'Physics',
      question_type: 'MCQ_SINGLE',
      content_text: '',
      explanation: '',
      key: 'A',
      positive_marks: 4.0,
      negative_marks: 1.0,
      partial_marks: 0.0,
      coding_language: 'python',
      code_boilerplate: 'def solve():\n    pass',
      options: [
        { key: 'A', text: '', is_correct: true },
        { key: 'B', text: '', is_correct: false },
        { key: 'C', text: '', is_correct: false },
        { key: 'D', text: '', is_correct: false },
      ],
    });
    setErrorMsg('');
    setPreviewTab('editor');
    setQModalOpen(true);
  };

  const handleOptionChange = (idx: number, text: string) => {
    const updated = [...qForm.options];
    updated[idx].text = text;
    setQForm({ ...qForm, options: updated });
  };

  const handleOptionSelectSingle = (key: string) => {
    const updated = qForm.options.map((opt) => ({
      ...opt,
      is_correct: opt.key === key,
    }));
    setQForm({ ...qForm, options: updated, key });
  };

  const handleOptionToggleMulti = (key: string) => {
    const updated = qForm.options.map((opt) =>
      opt.key === key ? { ...opt, is_correct: !opt.is_correct } : opt
    );
    const correctKeys = updated.filter((o) => o.is_correct).map((o) => o.key).join(',');
    setQForm({ ...qForm, options: updated, key: correctKeys });
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaper) return;
    if (!qForm.content_text.trim()) {
      setErrorMsg('Question statement cannot be empty.');
      return;
    }
    if (qForm.negative_marks > qForm.positive_marks) {
      setErrorMsg('Negative marks penalty cannot exceed positive marks.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');

      const finalKey = qForm.key;
      let finalOptions = qForm.options;

      if (qForm.question_type === 'TRUE_FALSE') {
        finalOptions = [
          { key: 'A', text: 'True', is_correct: qForm.key === 'A' },
          { key: 'B', text: 'False', is_correct: qForm.key === 'B' },
        ];
      } else if (['NUMERICAL', 'SUBJECTIVE', 'CODING'].includes(qForm.question_type)) {
        finalOptions = [];
      }

      await apiService.createQuestion(selectedPaper.id, {
        ...qForm,
        key: finalKey,
        options: finalOptions,
      });

      setQModalOpen(false);
      fetchQuestions(selectedPaper.id);
      fetchPapers();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.code || 'Failed to author question.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (confirm('Are you sure you want to delete this question?')) {
      try {
        await apiService.deleteQuestion(id);
        if (selectedPaper) {
          fetchQuestions(selectedPaper.id);
        }
      } catch (err) {
        console.error('Failed to delete question:', err);
      }
    }
  };

  const getEffectiveDiagramMode = (q: Question): DiagramMode => {
    return questionDiagramModes[q.id] || defaultDiagramMode;
  };

  const setQuestionDiagramMode = (qId: string, mode: DiagramMode) => {
    setQuestionDiagramModes((prev) => ({ ...prev, [qId]: mode }));
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleDensityChange = (mode: DensityMode) => {
    setDensity(mode);
    saveDensityPreference(mode);
  };

  const handlePerPageChange = (value: PerPageOption) => {
    setPerPage(value);
    savePerPagePreference(value);
    setCurrentPage(1);
  };

  useEffect(() => {
    setBreadcrumb(['Question Bank', selectedPaper?.name || 'All Papers']);
  }, [setBreadcrumb, selectedPaper?.name]);

  useEffect(() => {
    const hasUnsavedAuthoring =
      qModalOpen && (qForm.content_text.trim().length > 0 || qForm.explanation.trim().length > 0);
    setDirty(hasUnsavedAuthoring);
  }, [qModalOpen, qForm.content_text, qForm.explanation, setDirty]);

  useEffect(() => {
    return () => {
      setExplorerFilters([]);
      clearInspector();
      setDirty(false);
    };
  }, [setExplorerFilters, clearInspector, setDirty]);

  const handleInspectQuestion = useCallback(
    (q: Question) => {
      confirmIfDirty(() => {
        setSelectedQuestionId(q.id);
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
          setRightOpen(true);
        }
        setInspector(
          `Question #${q.id.slice(0, 6)}`,
          <div className="space-y-3" data-testid="qbank-inspector-preview">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-crisp)' }}>
                {q.section || q.section_name || 'General'}
              </span>
              <span className="text-slate-500">
                +{q.positive_marks ?? 4} / -{q.negative_marks ?? 1}
              </span>
            </div>
            <div className="p-2.5 rounded border text-xs leading-relaxed" style={{ borderColor: 'var(--border-crisp)', backgroundColor: 'var(--bg-subtle)' }}>
              <MathRenderer content={q.content_text || ''} />
            </div>
            {Array.isArray(q.options) && q.options.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Options</div>
                {q.options.map((opt) => (
                  <div
                    key={opt.key}
                    className="p-2 rounded border text-xs flex items-start gap-2"
                    style={{
                      borderColor: opt.is_correct ? 'var(--status-answered)' : 'var(--border-crisp)',
                      backgroundColor: opt.is_correct ? '#F0FDF4' : 'var(--bg-surface)',
                    }}
                  >
                    <span className="font-mono font-bold">{opt.key}.</span>
                    <div className="flex-1 min-w-0">
                      <MathRenderer content={opt.text || ''} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="text-xs font-mono">
              <span className="text-slate-500">Answer Key: </span>
              <span className="font-bold">{q.key || '—'}</span>
            </div>
          </div>
        );
      });
    },
    [confirmIfDirty, setInspector, setRightOpen]
  );

  useEffect(() => {
    const counts = new Map<string, number>();
    for (const q of questions) {
      const sec = q.section || q.section_name || 'General';
      counts.set(sec, (counts.get(sec) || 0) + 1);
    }
    const items = [
      {
        id: 'ALL',
        label: 'All Subjects',
        count: questions.length,
        active: subjectFilter === 'ALL',
        onClick: () => {
          setSubjectFilter('ALL');
          setCurrentPage(1);
        },
      },
      ...Array.from(counts.entries()).map(([sec, count]) => ({
        id: sec,
        label: sec,
        count,
        active: subjectFilter === sec,
        onClick: () => {
          setSubjectFilter(sec);
          setCurrentPage(1);
        },
      })),
    ];
    setExplorerFilters([
      {
        id: 'qbank-subjects',
        label: 'Subjects in Paper',
        items,
      },
    ]);
  }, [questions, subjectFilter, setExplorerFilters]);

  const showDndToast = (toast: { type: 'success' | 'error'; message: string; examId?: string }) => {
    setDndToast(toast);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setDndToast(null);
    }, 3500);
  };

  const handleAddQuestionToExam = async (exam: Examination, questionId: string) => {
    if (!questionId) return;
    setAddingToExamId(exam.id);
    setExamPickerQuestionId(null);
    try {
      await addQuestionToExam(exam.id, questionId);
      showDndToast({
        type: 'success',
        message: `Added to ${exam.name}`,
        examId: exam.id,
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        `Failed to add question to ${exam.name}.`;
      showDndToast({
        type: 'error',
        message: msg,
        examId: exam.id,
      });
    } finally {
      setAddingToExamId(null);
    }
  };

  const filteredQuestions = useMemo(() => {
    const byQuery = filterQuestions(questions, searchQuery);
    if (subjectFilter === 'ALL') return byQuery;
    return byQuery.filter((q) => (q.section || q.section_name || 'General') === subjectFilter);
  }, [questions, searchQuery, subjectFilter]);

  const {
    items: paginatedQuestions,
    totalPages,
    currentPage: safePage,
    startIndex,
    endIndex,
  } = useMemo(
    () => paginateQuestions(filteredQuestions, currentPage, perPage),
    [filteredQuestions, currentPage, perPage]
  );

  const isCompact = density === 'compact';

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white rounded-xl p-6 border border-[#CBD5E1] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] mb-2">
            Question Bank Studio
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">
            Question Bank &amp; Capture Curation
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            Import Capture ZIP bundles, curate WebP/Raw diagrams, and author LaTeX questions with 3-tier marking.
          </p>
        </div>
        <button
          onClick={() => {
            setPaperForm({
              name: '',
              exam_type: 'JEE-Main',
              duration_minutes: 60,
              instructions: '',
            });
            setErrorMsg('');
            setNewPaperModalOpen(true);
          }}
          className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-4 py-2.5 rounded-lg font-semibold text-sm transition-colors"
        >
          <Plus size={18} />
          <span>New Question Paper</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Left Column: Question Papers List */}
        <div className="lg:col-span-1 bg-white rounded-xl border border-[#CBD5E1] p-4 space-y-3">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-[#CBD5E1]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569]">Question Papers</h2>
            <span className="font-mono text-xs font-bold text-[#2563EB] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded-md">
              {papers.length}
            </span>
          </div>

          {loadingPapers ? (
            <p className="text-xs text-[#475569] p-4 text-center">Loading papers...</p>
          ) : papers.length === 0 ? (
            <p className="text-xs text-[#475569] p-4 text-center">No papers found. Create one above.</p>
          ) : (
            <div className="space-y-1.5 max-h-[640px] overflow-y-auto custom-scrollbar">
              {papers.map((paper) => {
                const isSelected = selectedPaper?.id === paper.id;
                return (
                  <button
                    key={paper.id}
                    onClick={() => setSelectedPaper(paper)}
                    className={`w-full text-left p-3 rounded-lg transition-colors flex items-center justify-between border ${
                      isSelected
                        ? 'bg-[#EFF6FF] text-[#0F172A] border-[#2563EB]'
                        : 'bg-white hover:bg-[#F8FAFC] text-[#0F172A] border-transparent hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="overflow-hidden pr-2">
                      <p className="font-semibold text-sm truncate">{paper.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-[10px] font-bold uppercase bg-[#F1F5F9] text-[#0F172A] border border-[#CBD5E1] px-1.5 py-0.5 rounded">
                          {paper.exam_type}
                        </span>
                        <span className="font-mono text-[11px] text-[#475569]">
                          {paper.total_questions || 0} Qs
                        </span>
                      </div>
                    </div>
                    {paper.is_locked ? (
                      <Lock size={14} className="text-[#D97706] flex-shrink-0" />
                    ) : (
                      <ChevronRight
                        size={16}
                        className={isSelected ? 'text-[#2563EB] flex-shrink-0' : 'text-[#94A3B8] flex-shrink-0'}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Selected Paper Workspace */}
        <div className="lg:col-span-3 space-y-6">
          {selectedPaper ? (
            <>
              {/* Paper Details & Diagram Mode Header */}
              <div className="bg-white rounded-xl border border-[#CBD5E1] overflow-hidden">
                <div className="p-6 border-b border-[#CBD5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#F8FAFC]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-[#0F172A]">{selectedPaper.name}</h2>
                      <span className="font-mono text-[11px] font-semibold text-[#475569] bg-white border border-[#CBD5E1] px-2 py-0.5 rounded">
                        ID:{selectedPaper.id.slice(0, 8)}
                      </span>
                      {selectedPaper.is_locked && (
                        <span className="flex items-center gap-1 text-[11px] font-bold text-[#D97706] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 rounded-md">
                          <Lock size={12} /> Locked
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569] mt-1.5">
                      <span>
                        Type: <strong className="font-mono text-[#0F172A]">{selectedPaper.exam_type}</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Duration: <strong className="font-mono text-[#0F172A]">{selectedPaper.duration_minutes} mins</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Questions: <strong className="font-mono text-[#0F172A]">{questions.length}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Global WebP / Raw Diagram Toggle */}
                    <div className="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5">
                      <span className="px-2 text-[11px] font-semibold text-[#475569] flex items-center gap-1">
                        <ImageIcon size={12} />
                        Diagram:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDefaultDiagramMode('webp');
                          setQuestionDiagramModes({});
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors ${
                          defaultDiagramMode === 'webp'
                            ? 'bg-[#2563EB] text-white'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        WebP
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDefaultDiagramMode('raw');
                          setQuestionDiagramModes({});
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors ${
                          defaultDiagramMode === 'raw'
                            ? 'bg-[#0F172A] text-white'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        Raw
                      </button>
                    </div>

                    {!selectedPaper.is_locked && (
                      <button
                        onClick={openAddQuestionModal}
                        className="inline-flex items-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-white px-4 py-2 rounded-lg font-semibold text-xs transition-colors"
                      >
                        <Plus size={16} />
                        <span>Add Question</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Tabbed Upload Zone */}
                {!selectedPaper.is_locked && (
                  <div className="p-6 border-b border-[#CBD5E1] bg-white space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <UploadCloud size={18} className="text-[#2563EB]" />
                        <h3 className="text-sm font-bold text-[#0F172A]">Upload Zone</h3>
                      </div>

                      <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUploadTab('zip');
                            setUploadError('');
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                            uploadTab === 'zip'
                              ? 'bg-[#2563EB] text-white'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          <FileArchive size={14} />
                          <span>Capture ZIP</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadTab('excel');
                            setUploadError('');
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                            uploadTab === 'excel'
                              ? 'bg-[#2563EB] text-white'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          <FileSpreadsheet size={14} />
                          <span>Excel/CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadTab('json');
                            setUploadError('');
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                            uploadTab === 'json'
                              ? 'bg-[#2563EB] text-white'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          <FileJson size={14} />
                          <span>JSON</span>
                        </button>
                      </div>
                    </div>

                    {uploadError && (
                      <div className="flex items-center gap-2 p-3 text-xs text-[#DC2626] bg-[#FEF2F2] rounded-lg border border-[#FECACA]">
                        <AlertCircle size={15} className="flex-shrink-0" />
                        <span>{uploadError}</span>
                      </div>
                    )}

                    {uploadResult && (
                      <div className="flex items-center justify-between gap-2 p-3 text-xs text-[#16A34A] bg-[#F0FDF4] rounded-lg border border-[#BBF7D0]">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 size={15} className="flex-shrink-0" />
                          <span>
                            Import complete:{' '}
                            <strong className="font-mono">
                              {uploadResult.created_count ?? uploadResult.created ?? 0}
                            </strong>{' '}
                            created
                            {typeof uploadResult.total_processed === 'number' &&
                              ` / ${uploadResult.total_processed} processed`}
                            .
                          </span>
                        </div>
                        {uploadResult.errors && uploadResult.errors.length > 0 && (
                          <span className="font-mono text-[#DC2626]">
                            {uploadResult.errors.length} error(s)
                          </span>
                        )}
                      </div>
                    )}

                    {uploadTab === 'zip' && (
                      <form onSubmit={handleZipUpload} className="space-y-3">
                        <div className="border border-dashed border-[#CBD5E1] rounded-lg p-4 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-[#475569]">
                            <p className="font-semibold text-[#0F172A]">
                              Upload Teacher Capture Helper Bundle (.zip)
                            </p>
                            <p className="mt-0.5">
                              Supports <span className="font-mono text-[#0F172A]">manifest.json</span> + paired{' '}
                              <span className="font-mono text-[#0F172A]">_opt.webp</span> /{' '}
                              <span className="font-mono text-[#0F172A]">_raw.png</span> or raw screenshot archives.
                            </p>
                          </div>
                          <input
                            type="file"
                            accept=".zip"
                            onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                            className="text-xs text-[#475569] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#CBD5E1] file:text-xs file:font-semibold file:bg-white file:text-[#0F172A] hover:file:bg-[#F1F5F9]"
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-[#475569]">
                            {zipFile ? `Selected: ${zipFile.name}` : 'No .zip bundle selected'}
                          </span>
                          <button
                            type="submit"
                            disabled={!zipFile || uploading}
                            className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
                          >
                            <UploadCloud size={15} />
                            <span>{uploading ? 'Uploading ZIP…' : 'Import Capture ZIP'}</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {uploadTab === 'excel' && (
                      <form onSubmit={handleCsvUpload} className="space-y-3">
                        <div className="border border-dashed border-[#CBD5E1] rounded-lg p-4 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-[#475569]">
                            <p className="font-semibold text-[#0F172A]">Import CSV Question Sheet</p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#475569]">
                              Columns: section, question_type, content_text, option_a, option_b, option_c, option_d, key, positive_marks, negative_marks
                            </p>
                          </div>
                          <input
                            type="file"
                            accept=".csv"
                            onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                            className="text-xs text-[#475569] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#CBD5E1] file:text-xs file:font-semibold file:bg-white file:text-[#0F172A] hover:file:bg-[#F1F5F9]"
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-[#475569]">
                            {csvFile ? `Selected: ${csvFile.name}` : 'No .csv file selected'}
                          </span>
                          <button
                            type="submit"
                            disabled={!csvFile || uploading}
                            className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
                          >
                            <UploadCloud size={15} />
                            <span>{uploading ? 'Importing CSV…' : 'Import CSV Rows'}</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {uploadTab === 'json' && (
                      <form onSubmit={handleJsonUpload} className="space-y-3">
                        <textarea
                          rows={4}
                          value={jsonInput}
                          onChange={(e) => setJsonInput(e.target.value)}
                          placeholder='[{"section": "Physics", "question_type": "MCQ_SINGLE", "content_text": "...", "key": "A", "positive_marks": 4, "negative_marks": 1}]'
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                        />
                        <div className="flex items-center justify-end">
                          <button
                            type="submit"
                            disabled={!jsonInput.trim() || uploading}
                            className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
                          >
                            <FileJson size={15} />
                            <span>{uploading ? 'Importing JSON…' : 'Import JSON Questions'}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Search, Density, Pagination & Drop Panel Controls */}
                <div className="px-6 py-4 border-b border-[#CBD5E1] bg-[#F8FAFC] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* Real-time Search */}
                    <div className="relative flex-1 min-w-[220px]">
                      <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        placeholder="Search questions by stem, type, or subject..."
                        aria-label="Search questions"
                        className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Density Toggle (Compact / Relaxed) */}
                      <div
                        className="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5"
                        role="group"
                        aria-label="Question card density"
                      >
                        <button
                          type="button"
                          onClick={() => handleDensityChange('compact')}
                          aria-pressed={density === 'compact'}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                            density === 'compact'
                              ? 'bg-[#2563EB] text-white'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          Compact
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDensityChange('relaxed')}
                          aria-pressed={density === 'relaxed'}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                            density === 'relaxed'
                              ? 'bg-[#2563EB] text-white'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          Relaxed
                        </button>
                      </div>

                      {/* Per-Page Selector (10 / 20 / 50) */}
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                        <span>Per page:</span>
                        <select
                          aria-label="Questions per page"
                          value={perPage}
                          onChange={(e) => handlePerPageChange(Number(e.target.value) as PerPageOption)}
                          className="px-2 py-1 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] font-mono text-xs focus:outline-none focus:border-[#2563EB]"
                        >
                          <option value={10}>10</option>
                          <option value={20}>20</option>
                          <option value={50}>50</option>
                        </select>
                      </label>

                      {/* Collapsible Drop-to-Exam Panel Toggle */}
                      <button
                        type="button"
                        onClick={() => setDropPanelOpen((prev) => !prev)}
                        aria-expanded={dropPanelOpen}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                          dropPanelOpen
                            ? 'bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]'
                            : 'bg-white border-[#CBD5E1] text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        <PanelRight size={14} />
                        <span>{dropPanelOpen ? 'Hide Exam Drop' : 'Drop onto Exam'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Drag-and-drop / Add-to-Exam Toast Confirmation */}
                  {dndToast && (
                    <div
                      role="status"
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
                        dndToast.type === 'success'
                          ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                          : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {dndToast.type === 'success' ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <AlertCircle size={14} />
                        )}
                        <span>{dndToast.message}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDndToast(null)}
                        className="text-current opacity-70 hover:opacity-100 font-bold"
                        aria-label="Dismiss notification"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>

                {/* Questions List + Collapsible Right-Side "Drop onto Exam Paper" Panel */}
                <div className="p-6">
                  <div className="flex flex-col xl:flex-row gap-6 items-start">
                    <div className="flex-1 min-w-0 w-full">
                      {loadingQuestions ? (
                        <p className="text-center text-[#475569] py-12 text-sm">Loading questions...</p>
                      ) : questions.length === 0 ? (
                        <div className="text-center py-16 text-[#475569]">
                          <FileQuestion size={40} className="mx-auto mb-2 text-[#94A3B8]" />
                          <p className="font-semibold text-[#0F172A]">No questions in this paper yet.</p>
                          <p className="text-xs text-[#475569] mt-1">
                            Upload a Capture ZIP above or click &quot;Add Question&quot; to start authoring.
                          </p>
                        </div>
                      ) : filteredQuestions.length === 0 ? (
                        <div className="text-center py-12 text-[#475569]">
                          <Search size={32} className="mx-auto mb-2 text-[#94A3B8]" />
                          <p className="font-semibold text-[#0F172A]">No questions match &quot;{searchQuery}&quot;.</p>
                          <button
                            type="button"
                            onClick={() => handleSearchChange('')}
                            className="mt-2 text-xs font-semibold text-[#2563EB] hover:underline"
                          >
                            Clear search
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className={isCompact ? 'space-y-2.5' : 'space-y-4'}>
                            {paginatedQuestions.map((q, idx) => {
                              const diagramMode = getEffectiveDiagramMode(q);
                              const hasDiagram = Boolean(q.image_url || q.raw_image_url);
                              const activeImageSrc =
                                diagramMode === 'raw'
                                  ? q.raw_image_url || q.image_url || ''
                                  : q.image_url || q.raw_image_url || '';
                              const isPickerOpen = examPickerQuestionId === q.id;
                              const isDragging = draggingQuestionId === q.id;

                              return (
                                <div
                                  key={q.id}
                                  onClick={() => handleInspectQuestion(q)}
                                  draggable
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData('question_id', q.id);
                                    e.dataTransfer.setData('text/plain', q.id);
                                    e.dataTransfer.effectAllowed = 'copy';
                                    setDraggingQuestionId(q.id);
                                  }}
                                  onDragEnd={() => {
                                    setDraggingQuestionId(null);
                                    setDragOverExamId(null);
                                  }}
                                  className={`rounded-xl border transition-colors bg-white cursor-pointer ${
                                    isCompact ? 'p-3 space-y-2' : 'p-5 space-y-3'
                                  } ${
                                    isDragging || selectedQuestionId === q.id
                                      ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20'
                                      : 'border-[#CBD5E1] hover:border-[#94A3B8]'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <GripVertical
                                        size={14}
                                        className="text-[#94A3B8] flex-shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="font-mono px-2 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-bold text-xs">
                                        Q{q.question_number || startIndex + idx + 1}
                                      </span>
                                      <span className="font-mono text-[11px] text-[#475569] bg-[#F8FAFC] border border-[#CBD5E1] px-2 py-0.5 rounded">
                                        {q.id.slice(0, 8)}
                                      </span>
                                      <span className="text-xs font-bold text-[#2563EB] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded">
                                        {q.section || q.section_name || 'General'}
                                      </span>
                                      <span className="font-mono text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] px-2 py-0.5 rounded">
                                        {q.question_type}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-xs font-bold text-[#0F172A]">
                                        +{q.positive_marks} / -{q.negative_marks}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExamPickerQuestionId((prev) => (prev === q.id ? null : q.id))
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] text-[11px] font-semibold transition-colors"
                                        title="Add question to an examination"
                                      >
                                        <Plus size={12} />
                                        <span>Add to Exam</span>
                                      </button>
                                      {!selectedPaper.is_locked && (
                                        <button
                                          onClick={() => handleDeleteQuestion(q.id)}
                                          className="text-[#94A3B8] hover:text-[#DC2626] p-1 rounded transition-colors"
                                          title="Delete question"
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Accessible Fallback Exam Picker */}
                                  {isPickerOpen && (
                                    <div className="p-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/60 space-y-2">
                                      <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
                                          Select Exam Paper
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => setExamPickerQuestionId(null)}
                                          className="text-xs text-[#475569] hover:text-[#0F172A] font-semibold"
                                        >
                                          Close
                                        </button>
                                      </div>
                                      {examinations.length === 0 ? (
                                        <p className="text-xs text-[#475569]">No examinations available.</p>
                                      ) : (
                                        <div className="flex flex-wrap gap-1.5">
                                          {examinations.map((exam) => (
                                            <button
                                              key={exam.id}
                                              type="button"
                                              disabled={addingToExamId === exam.id}
                                              onClick={() => handleAddQuestionToExam(exam, q.id)}
                                              className="px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-white hover:border-[#2563EB] hover:text-[#2563EB] text-xs font-semibold text-[#0F172A] transition-colors disabled:opacity-50"
                                            >
                                              {exam.name}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Question Text */}
                                  <div
                                    className={`text-[#0F172A] whitespace-pre-wrap font-sans leading-relaxed ${
                                      isCompact ? 'text-xs' : 'text-sm'
                                    }`}
                                  >
                                    <MathRenderer content={q.content_text} />
                                  </div>

                                  {/* Diagram Preview with WebP / Raw Toggle */}
                                  {hasDiagram && (
                                    <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono text-[11px] font-semibold text-[#475569]">
                                          {diagramMode === 'raw' && q.raw_image_url
                                            ? 'DIAGRAM · RAW SOURCE'
                                            : 'DIAGRAM · OPT WEBP'}
                                        </span>
                                        <div className="inline-flex rounded-md border border-[#CBD5E1] bg-white p-0.5">
                                          <button
                                            type="button"
                                            onClick={() => setQuestionDiagramMode(q.id, 'webp')}
                                            className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold transition-colors ${
                                              diagramMode === 'webp'
                                                ? 'bg-[#2563EB] text-white'
                                                : 'text-[#475569] hover:text-[#0F172A]'
                                            }`}
                                          >
                                            WebP
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setQuestionDiagramMode(q.id, 'raw')}
                                            disabled={!q.raw_image_url}
                                            title={
                                              q.raw_image_url
                                                ? 'View raw high-resolution asset'
                                                : 'Raw asset unavailable'
                                            }
                                            className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold transition-colors disabled:opacity-40 ${
                                              diagramMode === 'raw'
                                                ? 'bg-[#0F172A] text-white'
                                                : 'text-[#475569] hover:text-[#0F172A]'
                                            }`}
                                          >
                                            Raw
                                          </button>
                                        </div>
                                      </div>
                                      <img
                                        src={activeImageSrc}
                                        alt={`Question ${q.question_number || idx + 1} diagram (${diagramMode})`}
                                        className={`rounded border border-[#CBD5E1] bg-white object-contain ${
                                          isCompact ? 'max-h-40' : 'max-h-72'
                                        }`}
                                      />
                                    </div>
                                  )}

                                  {/* Options if MCQ */}
                                  {q.options && q.options.length > 0 && (
                                    <div
                                      className={`grid grid-cols-1 sm:grid-cols-2 ${
                                        isCompact ? 'gap-1.5 pt-1' : 'gap-2 pt-2'
                                      }`}
                                    >
                                      {q.options.map((opt, oIdx) => {
                                        const isCorrect =
                                          opt.is_correct ||
                                          (q.key &&
                                            q.key.split(',').includes(opt.key || opt.option_key || ''));
                                        return (
                                          <div
                                            key={oIdx}
                                            className={`rounded-lg border text-xs flex items-center gap-2 ${
                                              isCompact ? 'p-1.5' : 'p-2.5'
                                            } ${
                                              isCorrect
                                                ? 'bg-[#F0FDF4] border-[#16A34A] text-[#0F172A] font-semibold'
                                                : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A]'
                                            }`}
                                          >
                                            <span className="font-mono w-5 h-5 rounded-full bg-white border border-[#CBD5E1] flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                                              {opt.key || opt.option_key || chr(65 + oIdx)}
                                            </span>
                                            <MathRenderer content={opt.text || opt.content_text || ''} />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Key & Explanation */}
                                  <div
                                    className={`flex flex-wrap items-center gap-4 text-xs text-[#475569] border-t border-[#E2E8F0] ${
                                      isCompact ? 'pt-1.5' : 'pt-2'
                                    }`}
                                  >
                                    <div>
                                      Answer Key:{' '}
                                      <strong className="font-mono text-[#0F172A]">{q.key || '—'}</strong>
                                    </div>
                                    {q.explanation && (
                                      <div>
                                        Explanation: <span className="text-[#475569]">{q.explanation}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Pagination Controls */}
                          <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs text-[#475569] font-mono">
                              Showing {startIndex + 1}–{endIndex} of {filteredQuestions.length}
                            </span>
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={safePage <= 1}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#0F172A] transition-colors"
                              >
                                <ChevronLeft size={14} />
                                <span>Previous</span>
                              </button>
                              <span className="font-mono text-xs font-semibold text-[#0F172A] px-2">
                                Page {safePage} of {totalPages}
                              </span>
                              <button
                                type="button"
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={safePage >= totalPages}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#0F172A] transition-colors"
                              >
                                <span>Next</span>
                                <ChevronRight size={14} />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Collapsible Right-Side "Drop onto Exam Paper" Panel */}
                    {dropPanelOpen && (
                      <aside
                        aria-label="Drop onto Exam Paper"
                        className="w-full xl:w-72 flex-shrink-0 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-[#CBD5E1]">
                          <div className="flex items-center gap-2">
                            <Layers size={15} className="text-[#2563EB]" />
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                              Drop onto Exam Paper
                            </h3>
                          </div>
                          <span className="font-mono text-[11px] font-bold text-[#2563EB] bg-[#EFF6FF] border border-[#BFDBFE] px-1.5 py-0.5 rounded">
                            {examinations.length}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#475569]">
                          Drag any question card onto an exam below to attach it directly.
                        </p>

                        {loadingExams ? (
                          <p className="text-xs text-[#475569] py-4 text-center">Loading examinations...</p>
                        ) : examinations.length === 0 ? (
                          <p className="text-xs text-[#475569] py-4 text-center">
                            No examinations found. Create one in Examinations first.
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-[540px] overflow-y-auto custom-scrollbar">
                            {examinations.map((exam) => {
                              const isDragOver = dragOverExamId === exam.id;
                              const isAdding = addingToExamId === exam.id;
                              const justAdded =
                                dndToast?.type === 'success' && dndToast.examId === exam.id;

                              return (
                                <div
                                  key={exam.id}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'copy';
                                    if (dragOverExamId !== exam.id) {
                                      setDragOverExamId(exam.id);
                                    }
                                  }}
                                  onDragLeave={() => {
                                    setDragOverExamId((prev) => (prev === exam.id ? null : prev));
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    setDragOverExamId(null);
                                    const droppedQId =
                                      e.dataTransfer.getData('question_id') ||
                                      e.dataTransfer.getData('text/plain') ||
                                      draggingQuestionId;
                                    if (droppedQId) {
                                      handleAddQuestionToExam(exam, droppedQId);
                                    }
                                  }}
                                  className={`p-3 rounded-lg border-2 border-dashed transition-all bg-white space-y-1.5 ${
                                    isDragOver
                                      ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                                      : justAdded
                                      ? 'border-[#16A34A] bg-[#F0FDF4]'
                                      : 'border-[#CBD5E1] hover:border-[#94A3B8]'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="font-semibold text-xs text-[#0F172A] leading-snug">
                                      {exam.name}
                                    </p>
                                    <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] flex-shrink-0">
                                      {exam.status}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-[#475569] font-mono">
                                    <span>{exam.code || exam.id.slice(0, 8)}</span>
                                    <span>{exam.duration_minutes}m</span>
                                  </div>
                                  {isAdding && (
                                    <p className="text-[11px] font-semibold text-[#2563EB]">
                                      Adding question...
                                    </p>
                                  )}
                                  {justAdded && !isAdding && (
                                    <p className="text-[11px] font-semibold text-[#15803D] flex items-center gap-1">
                                      <CheckCircle2 size={12} />
                                      <span>Added to {exam.name}</span>
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </aside>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-[#CBD5E1] p-16 text-center text-[#475569]">
              Select or create a question paper from the left panel.
            </div>
          )}
        </div>
      </div>

      {/* New Question Paper Modal */}
      {newPaperModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl border border-[#CBD5E1] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0F172A]">New Question Paper</h2>
              <button
                onClick={() => setNewPaperModalOpen(false)}
                className="text-[#475569] hover:text-[#0F172A] text-lg font-bold"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreatePaper} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                  Paper Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. JEE Main Mock Grand Test 01"
                  value={paperForm.name}
                  onChange={(e) => setPaperForm({ ...paperForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                  Exam Type / Curriculum
                </label>
                <select
                  value={paperForm.exam_type}
                  onChange={(e) => setPaperForm({ ...paperForm, exam_type: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                >
                  <option value="JEE-Main">JEE Main</option>
                  <option value="JEE-Advanced">JEE Advanced</option>
                  <option value="NEET">NEET</option>
                  <option value="GATE">GATE</option>
                  <option value="GENERAL">General / Assessment</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                  Duration (Minutes)
                </label>
                <input
                  type="number"
                  min="5"
                  value={paperForm.duration_minutes}
                  onChange={(e) =>
                    setPaperForm({ ...paperForm, duration_minutes: parseInt(e.target.value) || 60 })
                  }
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#CBD5E1]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setNewPaperModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Create Paper'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Type Question Authoring Modal (#form-addq) */}
      {qModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 backdrop-blur-sm p-4">
          <div
            id="form-addq"
            className="bg-white rounded-xl border border-[#CBD5E1] shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#CBD5E1] flex items-center justify-between bg-[#F8FAFC]">
              <div className="flex items-center gap-2">
                <BookOpen size={20} className="text-[#2563EB]" />
                <h2 className="text-lg font-bold text-[#0F172A]">Author Question</h2>
              </div>
              <button
                onClick={() => setQModalOpen(false)}
                className="text-[#475569] hover:text-[#0F172A] text-lg font-bold"
              >
                ×
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleQuestionSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              {errorMsg && (
                <div className="flex items-center gap-2 p-3 text-xs text-[#DC2626] bg-[#FEF2F2] rounded-lg border border-[#FECACA]">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Section & Question Type Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                    Section / Subject
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Physics / Maths / Chemistry"
                    value={qForm.section}
                    onChange={(e) => setQForm({ ...qForm, section: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                    Question Type (qtype)
                  </label>
                  <select
                    value={qForm.question_type}
                    onChange={(e) => setQForm({ ...qForm, question_type: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                  >
                    <option value="MCQ_SINGLE">MCQ Single Correct (1)</option>
                    <option value="MCQ_MULTI">MCQ Multi Correct (2)</option>
                    <option value="NUMERICAL">Numerical Value (3)</option>
                    <option value="TRUE_FALSE">True / False (21)</option>
                    <option value="SUBJECTIVE">Text Subjective (71)</option>
                    <option value="CODING">Code Execution (721)</option>
                  </select>
                </div>
              </div>

              {/* Question Statement with Preview Toggle */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#475569] uppercase">
                    Question Statement (Markdown &amp; LaTeX supported) *
                  </label>
                  <div className="flex items-center gap-1 bg-[#F1F5F9] border border-[#CBD5E1] p-0.5 rounded-lg text-xs">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('editor')}
                      className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                        previewTab === 'editor' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                      }`}
                    >
                      Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('preview')}
                      className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                        previewTab === 'preview' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                      }`}
                    >
                      Preview
                    </button>
                  </div>
                </div>

                {previewTab === 'editor' ? (
                  <textarea
                    rows={4}
                    required
                    placeholder="e.g. Calculate the determinant of matrix $A$ where $\det(A) = 4$..."
                    value={qForm.content_text}
                    onChange={(e) => setQForm({ ...qForm, content_text: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono focus:outline-none focus:border-[#2563EB]"
                  />
                ) : (
                  <div className="min-h-[96px] p-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-sm whitespace-pre-wrap text-[#0F172A]">
                    {qForm.content_text ? (
                      <MathRenderer content={qForm.content_text} />
                    ) : (
                      <span className="text-[#94A3B8] italic">No content typed yet.</span>
                    )}
                  </div>
                )}
              </div>

              {/* Dynamic Option Inputs for MCQs */}
              {['MCQ_SINGLE', 'MCQ_MULTI'].includes(qForm.question_type) && (
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <label className="block text-xs font-semibold text-[#475569] uppercase">
                    Options &amp; Correct Answer Choice
                  </label>
                  <div className="space-y-2">
                    {qForm.options.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        {qForm.question_type === 'MCQ_SINGLE' ? (
                          <input
                            type="radio"
                            name="single_correct_radio"
                            checked={opt.is_correct}
                            onChange={() => handleOptionSelectSingle(opt.key || chr(65 + idx))}
                            className="w-4 h-4 text-[#2563EB] focus:ring-[#2563EB]"
                          />
                        ) : (
                          <input
                            type="checkbox"
                            checked={opt.is_correct}
                            onChange={() => handleOptionToggleMulti(opt.key || chr(65 + idx))}
                            className="w-4 h-4 text-[#2563EB] rounded focus:ring-[#2563EB]"
                          />
                        )}
                        <span className="font-mono w-6 h-6 rounded bg-[#F1F5F9] border border-[#CBD5E1] font-bold text-xs flex items-center justify-center flex-shrink-0">
                          {opt.key || chr(65 + idx)}
                        </span>
                        <input
                          type="text"
                          required
                          placeholder={`Option ${opt.key} text`}
                          value={opt.text}
                          onChange={(e) => handleOptionChange(idx, e.target.value)}
                          className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-[#CBD5E1] focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Numerical Answer Key */}
              {qForm.question_type === 'NUMERICAL' && (
                <div className="pt-2 border-t border-[#E2E8F0]">
                  <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                    Numerical Correct Answer *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1024 or 3.1415"
                    value={qForm.key}
                    onChange={(e) => setQForm({ ...qForm, key: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono"
                  />
                </div>
              )}

              {/* True/False Selector */}
              {qForm.question_type === 'TRUE_FALSE' && (
                <div className="pt-2 border-t border-[#E2E8F0]">
                  <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                    Correct Option
                  </label>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="tf_radio"
                        checked={qForm.key === 'A'}
                        onChange={() => setQForm({ ...qForm, key: 'A' })}
                      />
                      <span>True (A)</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="tf_radio"
                        checked={qForm.key === 'B'}
                        onChange={() => setQForm({ ...qForm, key: 'B' })}
                      />
                      <span>False (B)</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Coding Box Details */}
              {qForm.question_type === 'CODING' && (
                <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">
                        Language
                      </label>
                      <select
                        value={qForm.coding_language}
                        onChange={(e) => setQForm({ ...qForm, coding_language: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1]"
                      >
                        <option value="python">Python 3</option>
                        <option value="cpp">C++ (GCC)</option>
                        <option value="java">Java 17</option>
                        <option value="javascript">JavaScript (Node)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] uppercase mb-1">
                      Starter Code / Boilerplate
                    </label>
                    <textarea
                      rows={3}
                      value={qForm.code_boilerplate}
                      onChange={(e) => setQForm({ ...qForm, code_boilerplate: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                </div>
              )}

              {/* 3-Tier Marking Scheme Inputs (.markings-inputs) */}
              <div className="markings-inputs p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Correct (cmk) *
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    required
                    value={qForm.positive_marks}
                    onChange={(e) =>
                      setQForm({ ...qForm, positive_marks: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#CBD5E1] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Penalty (imk)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={qForm.negative_marks}
                    onChange={(e) =>
                      setQForm({ ...qForm, negative_marks: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#CBD5E1] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Partial (pmk)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={qForm.partial_marks}
                    onChange={(e) =>
                      setQForm({ ...qForm, partial_marks: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#CBD5E1] bg-white"
                  />
                </div>
              </div>

              {/* Explanation */}
              <div>
                <label className="block text-xs font-semibold text-[#475569] uppercase mb-1.5">
                  Detailed Explanation / Solution Note
                </label>
                <textarea
                  rows={2}
                  placeholder="Step-by-step reasoning or formula rationale..."
                  value={qForm.explanation}
                  onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setQModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving Question...' : 'Save & Add Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

function chr(code: number): string {
  return String.fromCharCode(code);
}

export default QuestionBankPage;
