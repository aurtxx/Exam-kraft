import apiClient from './api';
import { BatchAnalyticsPayload, ExamReportPayload } from '../types';

export interface StudentResultItem {
  id: string;
  attempt_id?: string;
  exam_id?: string;
  exam_title?: string;
  total_score?: number;
  max_score?: number;
  percentage?: number;
  rank?: number;
  percentile?: number;
  evaluated_at?: string;
  submitted_at?: string;
}

export const analyticsApi = {
  async getAttemptReport(attemptId: string): Promise<ExamReportPayload> {
    const res = await apiClient.get<ExamReportPayload>(`/attempts/${attemptId}/report/`);
    return res.data;
  },

  async getExamResults(examId: string): Promise<BatchAnalyticsPayload> {
    const res = await apiClient.get<BatchAnalyticsPayload>(`/examinations/${examId}/results/`);
    return res.data;
  },

  async getStudentResults(): Promise<StudentResultItem[]> {
    const res = await apiClient.get<{ results?: StudentResultItem[] } | StudentResultItem[]>('/analytics/results/');
    return Array.isArray(res.data) ? res.data : res.data.results || [];
  },

  async evaluateExam(examId: string): Promise<{ status: string; evaluated_count: number; summary: unknown }> {
    const res = await apiClient.post<{ status: string; evaluated_count: number; summary: unknown }>(
      `/examinations/${examId}/evaluate/`
    );
    return res.data;
  },

  async downloadScorecardCsv(resultId: string): Promise<Blob> {
    const res = await apiClient.get(`/analytics/results/${resultId}/scorecard/download/`, {
      responseType: 'blob',
    });
    return res.data;
  },
};

export default analyticsApi;
