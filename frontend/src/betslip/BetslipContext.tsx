import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export interface Selection {
  eventId: number;
  matchLabel: string;   // "Man City vs Liverpool"
  outcome: string;      // home | draw | away | over | under | yes | no
  outcomeLabel: string; // "Local", "Más de 2.5", ...
  market: string;       // h2h | double_chance | totals | btts | corners | cards
  marketLabel?: string; // "Más / Menos goles"
  point?: number | null; // línea del mercado (2.5, 9.5, 3.5, ...)
  price: number;
  bookmaker?: string;
  modelProb?: number;   // probabilidad estimada por el modelo (si la hay)
}

export type BetMode = 'simple' | 'combo';

interface BetslipState {
  selections: Selection[];
  mode: BetMode;
  setMode: (m: BetMode) => void;
  toggle: (sel: Selection) => void;
  remove: (eventId: number, market: string, outcome: string) => void;
  clear: () => void;
  has: (eventId: number, market: string, outcome: string) => boolean;
  combinedOdds: number;
  combinedModelProb: number | undefined; // producto de probabilidades (undefined si falta alguna)
}

const BetslipContext = createContext<BetslipState | undefined>(undefined);

function keyOf(eventId: number, market: string, outcome: string) {
  return `${eventId}:${market}:${outcome}`;
}

export function BetslipProvider({ children }: { children: ReactNode }) {
  const [selections, setSelections] = useState<Selection[]>([]);
  const [mode, setMode] = useState<BetMode>('simple');

  function toggle(sel: Selection) {
    setSelections((prev) => {
      const k = keyOf(sel.eventId, sel.market, sel.outcome);
      if (prev.some((s) => keyOf(s.eventId, s.market, s.outcome) === k)) {
        return prev.filter((s) => keyOf(s.eventId, s.market, s.outcome) !== k); // misma selección -> quitar
      }
      // un solo resultado por mercado de un mismo partido (reemplaza dentro del mercado)
      return [
        ...prev.filter((s) => !(s.eventId === sel.eventId && s.market === sel.market)),
        sel,
      ];
    });
  }

  function remove(eventId: number, market: string, outcome: string) {
    const k = keyOf(eventId, market, outcome);
    setSelections((prev) => prev.filter((s) => keyOf(s.eventId, s.market, s.outcome) !== k));
  }

  function clear() {
    setSelections([]);
  }

  function has(eventId: number, market: string, outcome: string) {
    return selections.some((s) => keyOf(s.eventId, s.market, s.outcome) === keyOf(eventId, market, outcome));
  }

  const combinedOdds = useMemo(
    () => selections.reduce((acc, s) => acc * s.price, 1),
    [selections],
  );

  const combinedModelProb = useMemo(() => {
    if (selections.length === 0 || selections.some((s) => s.modelProb === undefined)) {
      return undefined;
    }
    // Asume independencia entre partidos (simplificación razonable)
    return selections.reduce((acc, s) => acc * (s.modelProb as number), 1);
  }, [selections]);

  return (
    <BetslipContext.Provider value={{ selections, mode, setMode, toggle, remove, clear, has, combinedOdds, combinedModelProb }}>
      {children}
    </BetslipContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBetslip(): BetslipState {
  const ctx = useContext(BetslipContext);
  if (!ctx) throw new Error('useBetslip debe usarse dentro de BetslipProvider');
  return ctx;
}
