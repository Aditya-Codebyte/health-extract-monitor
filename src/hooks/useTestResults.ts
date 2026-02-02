import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import type { TestResult } from '@/types/testResult';

const TEST_RESULTS_WEBHOOK = import.meta.env.VITE_WEBHOOK_TEST_RESULTS;

export function useTestResults(reportId: string | undefined) {
  return useQuery<TestResult[]>({
    queryKey: queryKeys.reportTests(reportId || ''),
    enabled: !!reportId,
    staleTime: 5 * 60 * 1000,

    queryFn: async () => {
      if (!reportId) {
        throw new Error('Report ID required');
      }

      const res = await fetch(TEST_RESULTS_WEBHOOK, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          report_id: reportId,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to fetch test results');
      }

      const data = await res.json();

      // n8n returns array
      return Array.isArray(data) ? data : [];
    },
  });
}
