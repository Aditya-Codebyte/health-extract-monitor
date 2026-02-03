import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import type { PatientProfile } from '@/types/patient';

export function usePatient(profileId: string | undefined) {
  return useQuery<PatientProfile | null>({
    queryKey: queryKeys.patient(profileId || ''),
    enabled: !!profileId,
    staleTime: 5 * 60 * 1000,

    queryFn: async () => {
      if (!profileId) {
        throw new Error('Profile ID required');
      }

      return api.get<PatientProfile>(`/profiles/${profileId}`);
    },
  });
}

export function useProfiles() {
  return useQuery<PatientProfile[]>({
    queryKey: queryKeys.profiles(),
    staleTime: 5 * 60 * 1000,
    placeholderData: [],

    queryFn: async () => {
      const result = await api.get<{ profiles: PatientProfile[] }>('/profiles');
      // The API returns { profiles: [...] }, extract the array
      return Array.isArray(result?.profiles) ? result.profiles : [];
    },
  });
}
