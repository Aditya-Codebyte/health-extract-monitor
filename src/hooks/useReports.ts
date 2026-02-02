import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import type { ReportListItem } from '@/types/reportList';

const DASHBOARD_WEBHOOK = import.meta.env.VITE_WEBHOOK_DASHBOARD;

export function useReports(userId: string | undefined) {
  return useQuery<{
    reports: ReportListItem[];
    patients: Map<string, { patients_nickname: string | null; relation: string | null }>;
  }>({
    queryKey: queryKeys.reportList(userId || ''),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,

    queryFn: async () => {
      if (!userId) {
        throw new Error('User ID required');
      }

      const res = await fetch(DASHBOARD_WEBHOOK, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: userId,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const rows: ReportListItem[] = await res.json();

      /**
       * Build patients map (same structure as before)
       */
      const patientsMap = new Map<
        string,
        { patients_nickname: string | null; relation: string | null }
      >();

      rows.forEach((r) => {
        if (!patientsMap.has(r.patient_id)) {
          patientsMap.set(r.patient_id, {
            patients_nickname: r.patients_nickname,
            relation: r.relation,
          });
        }
      });

      return {
        reports: rows,
        patients: patientsMap,
      };
    },
  });
}
