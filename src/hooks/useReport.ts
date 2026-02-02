import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import type { Report } from '@/types/report';

const GET_REPORT_WEBHOOK = import.meta.env.VITE_WEBHOOK_GET_REPORT;

export function useReport(reportId: string | undefined) {
  return useQuery<Report | null>({
    queryKey: queryKeys.report(reportId || ''),
    enabled: !!reportId,
    staleTime: 5 * 60 * 1000,

    queryFn: async () => {
      if (!reportId) {
        throw new Error('Report ID required');
      }

      const res = await fetch(GET_REPORT_WEBHOOK, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          report_id: reportId,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to fetch report');
      }

      const json = await res.json();

      /**
       * n8n may return:
       *  - [{...}]
       *  - {...}
       *  - []
       */
      if (Array.isArray(json)) {
        return json.length ? json[0] : null;
      }

      return json ?? null;
    },
  });
}
