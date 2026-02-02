import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import type { ExtraInfo } from '@/types/extraInfo';

const EXTRA_INFO_WEBHOOK = import.meta.env.VITE_WEBHOOK_GET_EXTRA_INFO;

export function useExtraInfo(patientId: string | undefined) {
  return useQuery<ExtraInfo | null>({
    queryKey: queryKeys.extraInfo(patientId || ''),
    enabled: !!patientId,
    staleTime: 5 * 60 * 1000,

    queryFn: async () => {
      if (!patientId) {
        throw new Error('Patient ID required');
      }

      const res = await fetch(EXTRA_INFO_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: patientId }),
      });

      if (!res.ok) {
        throw new Error('Failed to fetch extra info');
      }

      const json = await res.json();

      // normalize n8n response
      return Array.isArray(json) ? json[0] ?? null : json;
    },
  });
}
