import React from 'react';
import { Check } from 'lucide-react';
import { CBTQuestion, CBTResponseRecord, ResponseStatusType } from '../types';

interface QuestionPaletteProps {
  questions: CBTQuestion[];
  currentQuestionIndex: number;
  responses: Record<string, CBTResponseRecord>;
  visitedQuestionIds: Set<string | number>;
  onSelectQuestion: (index: number) => void;
  candidateName?: string;
  candidateAvatar?: string;
  rollNumber?: string;
}

export const QuestionPalette: React.FC<QuestionPaletteProps> = ({
  questions,
  currentQuestionIndex,
  responses,
  visitedQuestionIds,
  onSelectQuestion,
  candidateName = 'Aryabhata Sharma',
  candidateAvatar,
  rollNumber = '2026001',
}) => {
  // Determine status for each question
  const getQuestionStatus = (q: CBTQuestion): ResponseStatusType => {
    const qidKey = String(q.id);
    const resp = responses[qidKey];
    if (resp && resp.status) {
      return resp.status;
    }
    if (visitedQuestionIds.has(q.id) || visitedQuestionIds.has(String(q.id))) {
      return 'UNANSWERED';
    }
    return 'NOT_VISITED';
  };

  // Compute live counts
  let countAnswered = 0;
  let countNotAnswered = 0;
  let countNotVisited = 0;
  let countMarked = 0;
  let countAnsweredMarked = 0;

  questions.forEach((q) => {
    const st = getQuestionStatus(q);
    if (st === 'ANSWERED') countAnswered++;
    else if (st === 'MARKED_FOR_REVIEW') countMarked++;
    else if (st === 'ANSWERED_AND_MARKED') countAnsweredMarked++;
    else if (st === 'UNANSWERED') countNotAnswered++;
    else countNotVisited++;
  });

  const legends = [
    { label: 'Answered', count: countAnswered, colorBg: 'bg-[#16A34A]', text: 'text-white' },
    { label: 'Not Answered', count: countNotAnswered, colorBg: 'bg-[#DC2626]', text: 'text-white' },
    { label: 'Not Visited', count: countNotVisited, colorBg: 'bg-[#E2E8F0]', text: 'text-[#0F172A]' },
    { label: 'Marked for Review', count: countMarked, colorBg: 'bg-[#7C3AED]', text: 'text-white', isRound: true },
    {
      label: 'Ans & Marked (Evaluated)',
      count: countAnsweredMarked,
      colorBg: 'bg-[#7C3AED]',
      text: 'text-white',
      hasBadge: true,
    },
  ];

  return (
    <div className="w-80 flex-shrink-0 bg-[#FFFFFF] border-l border-[#CBD5E1] flex flex-col h-full">
      {/* Candidate Profile Widget */}
      <div className="p-3.5 border-b border-[#CBD5E1] bg-[#F8FAFC] flex items-center gap-3">
        <div className="w-11 h-11 rounded-full overflow-hidden bg-[#2563EB]/10 border border-[#2563EB]/30 flex items-center justify-center flex-shrink-0 text-[#2563EB] font-bold text-base">
          {candidateAvatar ? (
            <img src={candidateAvatar} alt={candidateName} className="w-full h-full object-cover" />
          ) : (
            candidateName.charAt(0).toUpperCase()
          )}
        </div>
        <div className="overflow-hidden">
          <div className="text-sm font-bold text-[#0F172A] truncate">{candidateName}</div>
          <div className="text-xs text-[#475569] font-mono">Roll: {rollNumber}</div>
          <div className="text-[11px] text-[#16A34A] font-medium flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse"></span>
            Camera Active
          </div>
        </div>
      </div>

      {/* NTA Status Legend Counters */}
      <div className="p-3 border-b border-[#CBD5E1] bg-[#FFFFFF] grid grid-cols-2 gap-2 text-xs">
        {legends.map((lg) => (
          <div key={lg.label} className="flex items-center gap-1.5 py-0.5">
            <div
              className={`w-6 h-6 flex-shrink-0 flex items-center justify-center text-[11px] font-mono font-bold ${
                lg.isRound ? 'rounded-full' : 'rounded-md'
              } ${lg.colorBg} ${lg.text} relative`}
            >
              {lg.count}
              {lg.hasBadge && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-[#16A34A] rounded-full flex items-center justify-center border border-white">
                  <Check className="w-2 h-2 text-white stroke-[3]" />
                </span>
              )}
            </div>
            <span className="text-[#475569] truncate text-[11px]">{lg.label}</span>
          </div>
        ))}
      </div>

      {/* Section / Palette Title */}
      <div className="px-3.5 py-2 bg-[#F1F5F9] border-b border-[#CBD5E1] flex items-center justify-between">
        <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wide">
          Question Palette
        </span>
        <span className="text-xs font-mono font-semibold text-[#2563EB]">
          Total: {questions.length}
        </span>
      </div>

      {/* Grid of Question Number Buttons */}
      <div className="flex-1 overflow-y-auto p-3.5 custom-scrollbar">
        <div className="grid grid-cols-5 gap-2.5">
          {questions.map((q, idx) => {
            const st = getQuestionStatus(q);
            const isCurrent = idx === currentQuestionIndex;

            let bgClass = 'bg-[#E2E8F0] text-[#0F172A] hover:bg-slate-300';
            let isRound = false;
            let hasBadge = false;

            if (st === 'ANSWERED') {
              bgClass = 'bg-[#16A34A] text-white hover:bg-[#15803D]';
            } else if (st === 'UNANSWERED') {
              bgClass = 'bg-[#DC2626] text-white hover:bg-[#B91C1C]';
            } else if (st === 'MARKED_FOR_REVIEW') {
              bgClass = 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]';
              isRound = true;
            } else if (st === 'ANSWERED_AND_MARKED') {
              bgClass = 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]';
              hasBadge = true;
            }

            return (
              <button
                key={String(q.id)}
                type="button"
                onClick={() => onSelectQuestion(idx)}
                className={`w-10 h-10 font-mono font-bold text-xs flex items-center justify-center transition-all relative ${
                  isRound ? 'rounded-full' : 'rounded-md'
                } ${bgClass} ${
                  isCurrent
                    ? 'ring-2 ring-offset-2 ring-[#2563EB] scale-105 z-10 font-extrabold'
                    : ''
                }`}
                title={`Q${q.question_number || idx + 1} (${st})`}
              >
                {q.question_number || idx + 1}
                {hasBadge && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-[#16A34A] rounded-full flex items-center justify-center border-2 border-white">
                    <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default QuestionPalette;
