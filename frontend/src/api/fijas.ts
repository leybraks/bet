import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export interface Fija {
  event_id: number;
  home_team: string | null;
  away_team: string | null;
  league: string | null;
  commence_time: string | null;
  outcome: string;
  outcome_label: string;
  model_prob: number;
  best_price: number;
  bookmaker: string | null;
  edge: number;
  has_value: boolean;
}

export function useFijas(minProb = 0.6) {
  return useQuery({
    queryKey: ['fijas', minProb],
    queryFn: async () => (await api.get<{ data: Fija[] }>('/fijas', { params: { min_prob: minProb } })).data.data,
  });
}
