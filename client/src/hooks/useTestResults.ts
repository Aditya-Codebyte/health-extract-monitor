import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import type { TestResult } from '@/types/testResult';

export function useTestResults(reportId: string | undefined) {
  return useQuery<TestResult[]>({
    queryKey: queryKeys.reportTests(reportId || ''),
    enabled: !!reportId,
    staleTime: 5 * 60 * 1000,
    placeholderData: [],

    queryFn: async () => {
      if (!reportId) {
        throw new Error('Report ID required');
      }

      return api.get<TestResult[]>(`/reports/${reportId}/test-results`);
    },
  });
}

export function useTestHistory(profileId: string | undefined) {
  return useQuery<TestResult[]>({
    queryKey: queryKeys.testHistory(profileId || ''),
    enabled: !!profileId,
    staleTime: 5 * 60 * 1000,
    placeholderData: [],

    queryFn: async () => {
      if (!profileId) {
        throw new Error('Profile ID required');
      }

      return api.get<TestResult[]>(`/profiles/${profileId}/test-history`);
    },
  });
}

export function useTestTrend(profileId: string | undefined, groupingKey: string | undefined) {
  return useQuery<TestResult[]>({
    queryKey: queryKeys.testTrend(profileId || '', groupingKey || ''),
    enabled: !!profileId && !!groupingKey,
    staleTime: 5 * 60 * 1000,
    placeholderData: [],

    queryFn: async () => {
      if (!profileId || !groupingKey) {
        throw new Error('Profile ID and grouping key required');
      }

      return api.get<TestResult[]>(`/profiles/${profileId}/test-trends/${encodeURIComponent(groupingKey)}`);
    },
  });
}
