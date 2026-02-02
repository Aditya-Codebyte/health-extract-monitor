import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import type { Patient } from '@/types/patient';

const GET_PATIENT_WEBHOOK = import.meta.env.VITE_WEBHOOK_GET_PATIENT;

export function usePatient(patientId: string | undefined) {
  return useQuery<Patient | null>({
    queryKey: queryKeys.patient(patientId || ''),
    enabled: !!patientId,
    staleTime: 5 * 60 * 1000,

    queryFn: async () => {
      if (!patientId) {
        throw new Error('Patient ID required');
      }

      const res = await fetch(GET_PATIENT_WEBHOOK, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          patient_id: patientId,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to fetch patient');
      }

      const json = await res.json();
      // normalize n8n response
      if (Array.isArray(json)) {
        return json.length ? json[0] : null;
      }

      return json ?? null;
    },
  });
}
