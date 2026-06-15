import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useValueBets, type Confidence } from '../api/valueBets';
import type { ValueBet } from '../api/types';

const OUTCOME_LABEL: Record<string, string> = { home: 'Local', draw: 'Empate', away: 'Visita' };
const TABS: { key: Confidence | 'all'; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'alta', label: 'Alta' },
  { key: 'media', label: 'Media' },
  { key: 'baja', label: 'Baja' },
];

function confidenceClass(c: string): string {
  if (c === 'alta') return 'bg-orange-900 text-orange-300';
  if (c === 'media') return 'bg-amber-900 text-amber-300';
  return 'bg-zinc-800 text-zinc-400';
}

function PickCard({ bet }: { bet: ValueBet }) {
  return (
    <Link
      to={`/events/${bet.event_id}`}
      className="block rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 transition hover:border-orange-700"
    >
      <div className="mb-1 flex items-center justify-between text-xs text-zinc-500">
        <span>{bet.league}</span>
        <span className={`rounded px-2 py-0.5 ${confidenceClass(bet.confidence)}`}>{bet.confidence}</span>
      </div>
      <div className="font-medium">
        {bet.home_team} <span className="text-zinc-500">vs</span> {bet.away_team}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold text-orange-300">
          {OUTCOME_LABEL[bet.outcome] ?? bet.outcome} @ {bet.best_price.toFixed(2)}
        </span>
        <span className="text-zinc-400">{bet.bookmaker}</span>
        <span className="text-zinc-400">prob {(bet.model_prob * 100).toFixed(0)}%</span>
        <span className="text-orange-400">valor +{(bet.edge * 100).toFixed(1)}%</span>
        <span className="text-zinc-500">apostar {(bet.kelly_fraction * 100).toFixed(1)}% del bankroll</span>
      </div>
    </Link>
  );
}

export default function ValueBets() {
  const [tab, setTab] = useState<Confidence | 'all'>('all');
  const { data, isLoading, isError } = useValueBets(tab === 'all' ? undefined : tab);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Picks con valor</h1>
      <p className="mb-4 text-sm text-zinc-400">
        Apuestas donde el modelo estima más probabilidad que la cuota implica (+EV).
        El tamaño sugerido usa Kelly fraccional. Ninguna apuesta es segura.
      </p>

      <div className="mb-5 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-1 text-sm transition ${
              tab === t.key ? 'bg-orange-600 text-white' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading && <p className="text-zinc-400">Cargando…</p>}
      {isError && <p className="text-red-400">No se pudieron cargar los picks.</p>}

      <div className="space-y-3">
        {data?.map((bet) => <PickCard key={bet.id} bet={bet} />)}
        {data?.length === 0 && <p className="text-zinc-400">No hay picks con valor en este nivel.</p>}
      </div>
    </div>
  );
}
