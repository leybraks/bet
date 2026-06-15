import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export interface Bet {
  id: number;
  event_id: number | null;
  home_team: string | null;
  away_team: string | null;
  bookmaker: string | null;
  market: string;
  outcome: string;
  stake: number;
  odds_taken: number;
  status: 'pending' | 'won' | 'lost' | 'void';
  profit: number;
  placed_at: string | null;
}

export interface Performance {
  total_bets: number;
  pending: number;
  settled: number;
  wins: number;
  losses: number;
  win_rate: number;
  total_staked: number;
  total_won: number;
  total_lost: number;
  net_profit: number;
  roi: number;
}

export interface NewBet {
  event_id?: number | null;
  market?: string;
  outcome: string;
  stake: number;
  odds_taken: number;
}

export function useBets() {
  return useQuery({
    queryKey: ['bets'],
    queryFn: async () => (await api.get<{ data: Bet[] }>('/bets')).data.data,
  });
}

export function usePerformance() {
  return useQuery({
    queryKey: ['performance'],
    queryFn: async () => (await api.get<Performance>('/me/performance')).data,
  });
}

export function useCreateBet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (bet: NewBet) => (await api.post<{ data: Bet }>('/bets', bet)).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bets'] });
      qc.invalidateQueries({ queryKey: ['performance'] });
    },
  });
}

export function useUpdateBet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: Bet['status'] }) =>
      (await api.patch<{ data: Bet }>(`/bets/${id}`, { status })).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bets'] });
      qc.invalidateQueries({ queryKey: ['performance'] });
    },
  });
}

export function useDeleteBet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => api.delete(`/bets/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bets'] });
      qc.invalidateQueries({ queryKey: ['performance'] });
    },
  });
}
