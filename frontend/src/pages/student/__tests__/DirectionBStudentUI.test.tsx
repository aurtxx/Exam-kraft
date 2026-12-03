import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QuestionPalette } from '../../../components/QuestionPalette';
import { FinishConfirmationModal } from '../../../components/FinishConfirmationModal';
import { ExamFinishPage } from '../ExamFinishPage';
import { CBTQuestion, CBTSection } from '../../../types';

const sampleQuestions: CBTQuestion[] = [
  {
    id: 'q1',
    question_number: 1,
    question_type: 'MCQ_SINGLE',
    content_text: 'Sample Q1',
    positive_marks: 4,
    negative_marks: 1,
    partial_marks: 0,
  },
  {
    id: 'q2',
    question_number: 2,
    question_type: 'MCQ_SINGLE',
    content_text: 'Sample Q2',
    positive_marks: 4,
    negative_marks: 1,
    partial_marks: 0,
  },
  {
    id: 'q3',
    question_number: 3,
    question_type: 'MCQ_SINGLE',
    content_text: 'Sample Q3',
    positive_marks: 4,
    negative_marks: 1,
    partial_marks: 0,
  },
  {
    id: 'q4',
    question_number: 4,
    question_type: 'MCQ_SINGLE',
    content_text: 'Sample Q4',
    positive_marks: 4,
    negative_marks: 1,
    partial_marks: 0,
  },
];

describe('Direction B Student UI Components', () => {
  it('QuestionPalette renders NTA 4-state Direction B colors and crisp #CBD5E1 borders', () => {
    const html = renderToStaticMarkup(
      <QuestionPalette
        questions={sampleQuestions}
        currentQuestionIndex={0}
        responses={{
          q1: { question_id: 'q1', selected_options: ['A'], status: 'ANSWERED', time_spent_seconds: 12 },
          q2: { question_id: 'q2', selected_options: [], status: 'UNANSWERED', time_spent_seconds: 5 },
          q3: { question_id: 'q3', selected_options: [], status: 'MARKED_FOR_REVIEW', time_spent_seconds: 8 },
        }}
        visitedQuestionIds={new Set(['q1', 'q2', 'q3'])}
        onSelectQuestion={() => {}}
        candidateName="Test Candidate"
        rollNumber="2026NTA01"
      />
    );

    expect(html).toContain('bg-[#16A34A]');
    expect(html).toContain('bg-[#DC2626]');
    expect(html).toContain('bg-[#7C3AED]');
    expect(html).toContain('bg-[#E2E8F0]');
    expect(html).toContain('border-[#CBD5E1]');
    expect(html).toContain('font-mono');
    expect(html).toContain('2026NTA01');
  });

  it('FinishConfirmationModal renders Summary of Attempt heading and Direction B palette', () => {
    const sections: CBTSection[] = [
      {
        id: 's1',
        name: 'Physics',
        title: 'Physics',
        order: 1,
        total_questions: 4,
        question_ids: ['q1', 'q2', 'q3', 'q4'],
        questions: sampleQuestions,
      },
    ];
    const html = renderToStaticMarkup(
      <FinishConfirmationModal
        isOpen={true}
        sections={sections}
        responses={{
          q1: { question_id: 'q1', selected_options: ['A'], status: 'ANSWERED', time_spent_seconds: 12 },
        }}
        visitedQuestionIds={new Set(['q1', 'q2'])}
        onClose={() => {}}
        onConfirmSubmit={() => {}}
      />
    );

    expect(html).toContain('Summary of Attempt');
    expect(html).toContain('bg-[#0F172A]');
    expect(html).toContain('border-[#CBD5E1]');
    expect(html).toContain('text-[#16A34A]');
    expect(html).toContain('text-[#DC2626]');
    expect(html).toContain('text-[#7C3AED]');
  });

  it('ExamFinishPage renders Direction B command bar and monospace Attempt ID card', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/student/exam/exam-1/finish',
            state: {
              examName: 'JEE Main Mock 01',
              submitResult: {
                attempt_id: 'att-99887766',
                submission_status: 'SUBMITTED',
                submitted_at: '2026-12-03T10:00:00Z',
              },
            },
          },
        ]}
      >
        <ExamFinishPage />
      </MemoryRouter>
    );

    expect(html).toContain('bg-[#0F172A]');
    expect(html).toContain('bg-[#F1F5F9]');
    expect(html).toContain('border-[#CBD5E1]');
    expect(html).toContain('att-99887766');
    expect(html).toContain('View Performance Report');
    expect(html).toContain('bg-[#2563EB]');
  });
});
