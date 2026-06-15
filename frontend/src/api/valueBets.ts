import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { ValueBet } from './types';

export type Confidence = 'alta' | 'media' | 'baja';

export function useValueBets(confidence?: Confidence) {
  return useQuery({
    queryKey: ['value-bets', confidence ?? 'all'],
    queryFn: async () => {
      const res = await api.get<{ data: ValueBet[] }>('/value-bets', {
        params: confidence ? { confidence } : undefined,
      });
      return res.data.data;
    },
  });
}
