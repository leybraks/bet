import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { Bookmaker } from './types';

export function useBookmakers() {
  return useQuery({
    queryKey: ['bookmakers'],
    queryFn: async () => (await api.get<{ data: Bookmaker[] }>('/bookmakers')).data.data,
    staleTime: 1000 * 60 * 10,
  });
}
