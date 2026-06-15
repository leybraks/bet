// Tipos compartidos con la API de Laravel.

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface BestOdd {
  price: number;
  bookmaker: string;
}

export interface Prediction {
  probabilities: Record<string, number>; // {home, draw, away, ...}
  model_version: string;
}

export interface EventSummary {
  id: number;
  sport: string | null;
  league: string | null;
  home_team: string | null;
  away_team: string | null;
  commence_time: string | null;
  status: string;
  best_odds: {
    home?: BestOdd;
    draw?: BestOdd;
    away?: BestOdd;
  };
  prediction: Prediction | null;
}

export interface ValueSignal {
  outcome: string;
  bookmaker: string | null;
  model_prob: number;
  implied_prob: number;
  best_price: number;
  edge: number;
  confidence: 'alta' | 'media' | 'baja';
  kelly_fraction: number;
  kind: 'value' | 'arb';
}

export interface MarketOutcome {
  outcome: string;        // home | draw | away | over | under | yes | no
  label: string;          // "Local", "Más de 2.5", ...
  point: number | null;
  model_prob: number | null;
  best: { price: number; bookmaker: string } | null;
  prices: Record<string, number>; // { "Bet365": 1.85, "Pinnacle": 1.92, ... }
}

export interface Market {
  key: string;            // h2h | totals | btts | corners | cards
  label: string;          // "Resultado final (1X2)", "Más / Menos goles", ...
  point: number | null;
  outcomes: MarketOutcome[];
}

export interface EventDetail extends EventSummary {
  markets: Market[];
  value_signals: ValueSignal[];
}

export interface Bookmaker {
  id: number;
  key: string;
  name: string;
  region: string | null;
}

export interface ValueBet {
  id: number;
  event_id: number;
  home_team: string | null;
  away_team: string | null;
  league: string | null;
  commence_time: string | null;
  outcome: string;
  bookmaker: string | null;
  model_prob: number;
  implied_prob: number;
  best_price: number;
  edge: number;
  confidence: 'alta' | 'media' | 'baja';
  kelly_fraction: number;
}
