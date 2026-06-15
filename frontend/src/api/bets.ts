import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export interface BetSelectionDTO {
  id?: number;
  event_id: number | null;
  market: string;
  outcome: string;
  point: number | null;
  odds: number;
  match_label: string;
  market_label?: string | null;
  outcome_label: string;
  status?: 'pending' | 'won' | 'lost' | 'void';
}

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
  status: 'pending' | 'won' | 'lost' | 'void' | 'cashed_out';
  profit: number;
  placed_at: string | null;
  bet_type: 'simple' | 'combo';
  effective_odds: number | null;
  cashout_amount: number | null;
  notes: string | null;
  selections: BetSelectionDTO[] | null;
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
  initial_bankroll: number;
  current_bankroll: number;
  safety_cushion: number;
  avg_winning_odds: number;
}

export interface BankrollSettings {
  initial_bankroll: number;
  safety_cushion: number;
}

export type NewBet =
  | {
      bet_type?: 'simple';
      event_id?: number | null;
      bookmaker_id?: number | null;
      market?: string;
      outcome: string;
      stake: number;
      odds_taken: number;
      placed_at?: string;
      notes?: string;
    }
  | {
      bet_type: 'combo';
      stake: number;
      notes?: string;
      placed_at?: string;
      selections: BetSelectionDTO[];
    };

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
    mutationFn: async ({
      id,
      status,
      cashout_amount,
      notes,
    }: {
      id: number;
      status?: Bet['status'];
      cashout_amount?: number;
      notes?: string;
    }) => (await api.patch<{ data: Bet }>(`/bets/${id}`, { status, cashout_amount, notes })).data.data,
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

export function useBankrollSettings() {
  return useQuery({
    queryKey: ['bankroll-settings'],
    queryFn: async () => (await api.get<{ data: BankrollSettings }>('/me/bankroll-settings')).data.data,
  });
}

export function useUpdateBankrollSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (settings: BankrollSettings) =>
      (await api.put<{ data: BankrollSettings }>('/me/bankroll-settings', settings)).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bankroll-settings'] });
      qc.invalidateQueries({ queryKey: ['performance'] });
    },
  });
}
