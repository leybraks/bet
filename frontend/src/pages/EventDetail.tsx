import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useEvent } from '../api/events';
import { usePreferredBookmaker } from '../prefs/BookmakerContext';
import OddButton from '../components/OddButton';
import type { Market, MarketOutcome } from '../api/types';

const OUTCOME_SHORT: Record<string, string> = { home: '1', draw: 'X', away: '2' };

/** Precio a mostrar: el de la casa preferida si la tiene, si no el mejor. */
function resolvePrice(o: MarketOutcome, preferred: string | null) {
  if (preferred && o.prices[preferred] !== undefined) {
    return { price: o.prices[preferred], bookmaker: preferred };
  }
  return o.best ? { price: o.best.price, bookmaker: o.best.bookmaker } : null;
}

function MarketSection({ market, matchLabel, eventId }: { market: Market; matchLabel: string; eventId: number }) {
  const { preferred } = usePreferredBookmaker();
  const [showCompare, setShowCompare] = useState(false);
  const casas = Array.from(new Set(market.outcomes.flatMap((o) => Object.keys(o.prices))));

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold">{market.label}</h3>
        <button onClick={() => setShowCompare((v) => !v)} className="text-xs text-orange-400 hover:underline">
          {showCompare ? 'Ocultar casas' : 'Comparar casas'}
        </button>
      </div>

      {/* Botones de cuota (casa preferida o mejor precio) */}
      <div className="flex gap-2">
        {market.outcomes.map((o) => {
          const chosen = resolvePrice(o, preferred);
          return (
            <OddButton
              key={o.outcome}
              label={market.key === 'h2h' ? OUTCOME_SHORT[o.outcome] ?? o.label : o.label}
              price={chosen?.price}
              prob={o.model_prob ?? undefined}
              selection={{
                eventId,
                matchLabel,
                outcome: o.outcome,
                outcomeLabel: o.label,
                market: market.key,
                marketLabel: market.label,
                point: market.point,
                bookmaker: chosen?.bookmaker,
              }}
            />
          );
        })}
      </div>

      {/* Comparativa entre casas (mejor precio por columna en naranja) */}
      {showCompare && (
        <div className="mt-3 overflow-x-auto rounded border border-zinc-800">
          <table className="w-full text-xs">
            <thead className="bg-zinc-900/60 text-zinc-500">
              <tr>
                <th className="px-2 py-1.5 text-left">Casa</th>
                {market.outcomes.map((o) => <th key={o.outcome} className="px-2 py-1.5">{o.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {casas.map((casa) => (
                <tr key={casa} className="border-t border-zinc-800">
                  <td className="px-2 py-1.5 text-left font-medium">{casa}</td>
                  {market.outcomes.map((o) => {
                    const price = o.prices[casa];
                    const isBest = price !== undefined && o.best && price === o.best.price;
                    return (
                      <td key={o.outcome} className={`px-2 py-1.5 text-center ${isBest ? 'font-bold text-orange-400' : 'text-zinc-300'}`}>
                        {price?.toFixed(2) ?? '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function EventDetail() {
  const { id } = useParams();
  const { data: event, isLoading, isError } = useEvent(Number(id));

  if (isLoading) return <p className="text-zinc-400">Cargando…</p>;
  if (isError || !event) return <p className="text-red-400">No se pudo cargar el partido.</p>;

  const prob = event.prediction?.probabilities;
  const matchLabel = `${event.home_team} vs ${event.away_team}`;
  const markets = event.markets ?? [];
  const valueSignals = event.value_signals ?? [];

  return (
    <div className="space-y-6">
      <Link to="/" className="text-sm text-orange-400 hover:underline">← Volver</Link>

      <div>
        <p className="text-sm text-zinc-500">{event.league}</p>
        <h1 className="text-2xl font-bold">{matchLabel}</h1>
        <p className="text-sm text-zinc-400">
          {event.commence_time ? new Date(event.commence_time).toLocaleString() : ''}
        </p>
      </div>

      {/* Predicción del modelo (1X2) */}
      {prob && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Predicción del modelo</h2>
          <div className="grid grid-cols-3 gap-3">
            {(['home', 'draw', 'away'] as const).map((k) => (
              <div key={k} className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3 text-center">
                <div className="text-xs uppercase text-zinc-500">
                  {{ home: '1 (Local)', draw: 'X (Empate)', away: '2 (Visita)' }[k]}
                </div>
                <div className="text-2xl font-bold text-orange-300">
                  {prob[k] !== undefined ? `${(prob[k] * 100).toFixed(0)}%` : '—'}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mercados: arma tu ticket */}
      <section>
        <h2 className="mb-2 text-lg font-semibold">Mercados</h2>
        <p className="mb-3 text-xs text-zinc-500">
          Toca una cuota para añadirla al boleto. El % es la probabilidad del modelo (donde la estima).
        </p>
        <div className="space-y-3">
          {markets.map((m) => (
            <MarketSection key={m.key} market={m} matchLabel={matchLabel} eventId={event.id} />
          ))}
        </div>
      </section>

      {/* Señales de valor (+EV) */}
      {valueSignals.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Apuestas con valor (+EV)</h2>
          <div className="space-y-2">
            {valueSignals.map((s, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
                <div>
                  <span className="font-medium">{{ home: 'Local', draw: 'Empate', away: 'Visita' }[s.outcome] ?? s.outcome}</span>
                  <span className="ml-2 text-xs text-zinc-500">@ {s.best_price.toFixed(2)} ({s.bookmaker})</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-zinc-400">edge {(s.edge * 100).toFixed(1)}%</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${
                    s.confidence === 'alta' ? 'bg-orange-900 text-orange-300'
                    : s.confidence === 'media' ? 'bg-amber-900 text-amber-300'
                    : 'bg-zinc-800 text-zinc-400'
                  }`}>{s.confidence}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
