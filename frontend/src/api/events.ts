import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { EventDetail, EventSummary } from './types';

export function useEvents(sport?: string) {
  return useQuery({
    queryKey: ['events', sport ?? 'all'],
    queryFn: async () => {
      const res = await api.get<{ data: EventSummary[] }>('/events', {
        params: sport ? { sport } : undefined,
      });
      return res.data.data;
    },
  });
}

export function useEvent(id: number) {
  return useQuery({
    queryKey: ['event', id],
    queryFn: async () => {
      const res = await api.get<{ data: EventDetail }>(`/events/${id}`);
      return res.data.data;
    },
  });
}
