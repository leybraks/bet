import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFijas, type Fija } from '../api/fijas';

const LEVELS = [
  { label: 'Muy probables (≥70%)', value: 0.7 },
  { label: 'Probables (≥60%)', value: 0.6 },
  { label: 'Favoritas (≥50%)', value: 0.5 },
];

function FijaCard({ f }: { f: Fija }) {
  const date = f.commence_time ? new Date(f.commence_time) : null;
  return (
    <Link
      to={`/events/${f.event_id}`}
      className="block rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 transition hover:border-orange-700"
    >
      <div className="mb-1 flex items-center justify-between text-xs text-zinc-500">
        <span>{f.league}</span>
        <span>{date?.toLocaleString()}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="font-medium">{f.home_team} <span className="text-zinc-500">vs</span> {f.away_team}</div>
          <div className="mt-1 text-sm text-orange-300">
            Pronóstico: <span className="font-semibold">{f.outcome_label}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-zinc-50">{(f.model_prob * 100).toFixed(0)}%</div>
          <div className="text-xs text-zinc-500">cuota {f.best_price.toFixed(2)} · {f.bookmaker}</div>
        </div>
      </div>
      <div className="mt-2">
        {f.has_value ? (
          <span className="rounded bg-orange-900/60 px-2 py-0.5 text-[11px] text-orange-300">✓ Además tiene valor (+EV)</span>
        ) : (
          <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400">Probable, pero la cuota no da valor extra</span>
        )}
      </div>
    </Link>
  );
}

export default function Fijas() {
  const [minProb, setMinProb] = useState(0.6);
  const { data, isLoading, isError } = useFijas(minProb);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Fijas del día</h1>
      <p className="mb-3 text-sm text-zinc-400">
        Los pronósticos <strong>más probables</strong> según el modelo (favoritos fuertes), ordenados por probabilidad.
      </p>

      {/* Aviso honesto */}
      <div className="mb-5 rounded-lg border border-amber-900/50 bg-amber-950/30 p-3 text-xs text-amber-200/90">
        ⚠️ Ninguna apuesta es segura. Mayor probabilidad significa <strong>cuota más baja</strong>: ganar seguido
        no garantiza ganar dinero. Las marcadas con <span className="text-orange-300">✓ valor (+EV)</span> son las
        que, además de probables, pagan lo suficiente para ser rentables a largo plazo. Apuesta con responsabilidad.
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {LEVELS.map((l) => (
          <button
            key={l.value}
            onClick={() => setMinProb(l.value)}
            className={`rounded-full px-4 py-1 text-sm transition ${
              minProb === l.value ? 'bg-orange-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      {isLoading && <p className="text-zinc-400">Cargando…</p>}
      {isError && <p className="text-red-400">No se pudieron cargar las fijas.</p>}

      <div className="space-y-3">
        {data?.map((f) => <FijaCard key={`${f.event_id}:${f.outcome}`} f={f} />)}
        {data?.length === 0 && <p className="text-zinc-400">No hay pronósticos en este nivel de probabilidad.</p>}
      </div>
    </div>
  );
}
