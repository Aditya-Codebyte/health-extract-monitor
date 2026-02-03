import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import type { Report } from '@/types/report';

export function useReport(reportId: string | undefined) {
  return useQuery<Report | null>({
    queryKey: queryKeys.report(reportId || ''),
    enabled: !!reportId,
    staleTime: 5 * 60 * 1000,

    queryFn: async () => {
      if (!reportId) {
        throw new Error('Report ID required');
      }

      return api.get<Report>(`/reports/${reportId}`);
    },
  });
}
