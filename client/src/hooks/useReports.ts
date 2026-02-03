import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import type { ReportListItem } from '@/types/reportList';
import type { PatientProfile } from '@/types/patient';

interface DashboardResponse {
  reports: ReportListItem[];
  profiles: PatientProfile[];
}

export function useReports(userId: string | undefined) {
  return useQuery<{
    reports: ReportListItem[];
    profiles: PatientProfile[];
    profilesMap: Record<string, PatientProfile>;
  }>({
    queryKey: queryKeys.reportList(userId || ''),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    placeholderData: {
      reports: [],
      profiles: [],
      profilesMap: {},
    },

    queryFn: async () => {
      if (!userId) {
        throw new Error('User ID required');
      }

      const data = await api.get<DashboardResponse>('/dashboard');

      const profilesMap: Record<string, PatientProfile> = {};
      data.profiles.forEach((p) => {
        profilesMap[p.id] = p;
      });

      return {
        reports: data.reports,
        profiles: data.profiles,
        profilesMap,
      };
    },
  });
}
