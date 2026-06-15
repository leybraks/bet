// Evaluación de valor (+EV) en el cliente — misma lógica que el modelo Python.
// El "veredicto" responde: ¿conviene o no esta apuesta según el modelo?

export type Verdict = 'good' | 'slight' | 'bad' | 'unknown';

/** Ventaja esperada por unidad apostada. edge = prob * cuota − 1. */
export function edge(modelProb: number, odds: number): number {
  return modelProb * odds - 1;
}

/** Fracción de Kelly (¼) del bankroll. 0 si no hay valor. */
export function kelly(modelProb: number, odds: number, fraction = 0.25): number {
  const b = odds - 1;
  if (b <= 0) return 0;
  const f = (b * modelProb - (1 - modelProb)) / b;
  return Math.max(0, f) * fraction;
}

/** Veredicto del modelo a partir del edge. */
export function verdict(e: number | undefined): Verdict {
  if (e === undefined || Number.isNaN(e)) return 'unknown';
  if (e >= 0.05) return 'good';   // valor claro
  if (e >= 0) return 'slight';    // valor leve / neutral
  return 'bad';                   // cuota no compensa la probabilidad
}

export const VERDICT_META: Record<Verdict, { label: string; cls: string; icon: string }> = {
  good: { label: 'Buena apuesta (+EV)', cls: 'bg-orange-900/60 text-orange-300', icon: '✓' },
  slight: { label: 'Valor leve', cls: 'bg-amber-900/50 text-amber-300', icon: '≈' },
  bad: { label: 'No recomendada (−EV)', cls: 'bg-red-900/50 text-red-300', icon: '✗' },
  unknown: { label: 'Sin datos del modelo', cls: 'bg-zinc-800 text-zinc-400', icon: '?' },
};
