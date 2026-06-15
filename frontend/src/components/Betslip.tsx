import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBetslip } from '../betslip/BetslipContext';
import { useAuth } from '../auth/AuthContext';
import { useCreateBet } from '../api/bets';
import { edge, kelly, verdict, VERDICT_META } from '../lib/value';

function VerdictBadge({ e }: { e: number | undefined }) {
  const meta = VERDICT_META[verdict(e)];
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${meta.cls}`}>
      {meta.icon} {meta.label}
    </span>
  );
}

export default function Betslip() {
  const { selections, mode, setMode, remove, clear, combinedOdds, combinedModelProb } = useBetslip();
  const { user } = useAuth();
  const create = useCreateBet();
  const [stake, setStake] = useState('10');
  const [done, setDone] = useState(false);

  const stakeNum = parseFloat(stake) || 0;
  const potential = mode === 'combo'
    ? stakeNum * combinedOdds
    : selections.reduce((acc, s) => acc + stakeNum * s.price, 0);

  async function register() {
    if (selections.length === 0 || stakeNum <= 0) return;
    setDone(false);

    if (mode === 'combo' && selections.length > 1) {
      await create.mutateAsync({
        bet_type: 'combo',
        stake: stakeNum,
        selections: selections.map((s) => ({
          event_id: s.eventId,
          market: s.market,
          outcome: s.outcome,
          odds: s.price,
          point: s.point ?? null,
          match_label: s.matchLabel,
          market_label: s.marketLabel ?? null,
          outcome_label: s.outcomeLabel,
        })),
      });
    } else {
      for (const s of selections) {
        await create.mutateAsync({
          bet_type: 'simple',
          event_id: s.eventId,
          market: s.market,
          outcome: s.outcome,
          stake: stakeNum,
          odds_taken: s.price,
        });
      }
    }
    clear();
    setDone(true);
  }

  return (
    <aside className="rounded-lg border border-zinc-800 bg-zinc-900/60">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <h2 className="font-bold">Boleto</h2>
        <span className="rounded-full bg-orange-500 px-2 text-sm font-bold text-zinc-950">
          {selections.length}
        </span>
      </div>

      {selections.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-zinc-500">
          {done ? '¡Apuesta registrada en «Mis apuestas»!' : 'Toca una cuota para añadirla al boleto.'}
        </p>
      ) : (
        <>
          {/* Modo simple / combinada */}
          {selections.length > 1 && (
            <div className="flex gap-1 p-3">
              {(['simple', 'combo'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`flex-1 rounded px-2 py-1 text-xs font-medium ${
                    mode === m ? 'bg-orange-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {m === 'simple' ? 'Simples' : 'Combinada'}
                </button>
              ))}
            </div>
          )}

          <ul className="max-h-72 divide-y divide-zinc-800 overflow-y-auto">
            {selections.map((s) => {
              const e = s.modelProb !== undefined ? edge(s.modelProb, s.price) : undefined;
              return (
                <li key={`${s.eventId}:${s.outcome}`} className="px-4 py-2 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-zinc-300">{s.matchLabel}</div>
                      <div className="text-xs text-zinc-500">
                        {s.marketLabel ? `${s.marketLabel}: ` : ''}{s.outcomeLabel}
                        {s.bookmaker ? ` · ${s.bookmaker}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-orange-400">{s.price.toFixed(2)}</span>
                      <button onClick={() => remove(s.eventId, s.market, s.outcome)} className="text-zinc-600 hover:text-zinc-300">✕</button>
                    </div>
                  </div>
                  {/* Veredicto del modelo para esta selección */}
                  <div className="mt-1 flex items-center justify-between">
                    <VerdictBadge e={e} />
                    {e !== undefined && (
                      <span className="text-[10px] text-zinc-500">
                        modelo {(s.modelProb! * 100).toFixed(0)}% · valor {e >= 0 ? '+' : ''}{(e * 100).toFixed(1)}%
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="space-y-3 border-t border-zinc-800 p-4">
            {mode === 'combo' && selections.length > 1 && (
              <>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Cuota combinada</span>
                  <span className="font-bold text-orange-400">{combinedOdds.toFixed(2)}</span>
                </div>
                {/* Veredicto del modelo para la combinada completa */}
                <div className="rounded-md bg-zinc-800/60 p-2 text-center">
                  <div className="mb-1 text-[10px] uppercase tracking-wide text-zinc-500">El modelo dice</div>
                  <VerdictBadge e={combinedModelProb !== undefined ? edge(combinedModelProb, combinedOdds) : undefined} />
                  {combinedModelProb !== undefined && (
                    <div className="mt-1 text-[10px] text-zinc-500">
                      prob combinada {(combinedModelProb * 100).toFixed(1)}% · una combinada multiplica el margen de la casa
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Monto sugerido (Kelly) según el valor */}
            {(() => {
              const k = mode === 'combo' && selections.length > 1
                ? (combinedModelProb !== undefined ? kelly(combinedModelProb, combinedOdds) : 0)
                : Math.max(0, ...selections.map((s) => s.modelProb !== undefined ? kelly(s.modelProb, s.price) : 0));
              return k > 0 ? (
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-500">Monto sugerido (Kelly)</span>
                  <span className="text-zinc-300">{(k * 100).toFixed(1)}% del bankroll</span>
                </div>
              ) : null;
            })()}
            <label className="flex items-center justify-between text-sm">
              <span className="text-zinc-400">Monto</span>
              <input
                type="number" min="0.01" step="0.01" value={stake}
                onChange={(e) => setStake(e.target.value)}
                className="w-24 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-zinc-100"
              />
            </label>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-400">Ganancia potencial</span>
              <span className="font-bold text-zinc-100">{potential.toFixed(2)}</span>
            </div>

            {user ? (
              <button
                onClick={register}
                disabled={create.isPending}
                className="w-full rounded bg-orange-500 py-2 font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
              >
                {create.isPending ? 'Registrando…' : 'Registrar apuesta'}
              </button>
            ) : (
              <Link to="/login" className="block w-full rounded bg-orange-500 py-2 text-center font-semibold text-zinc-950 hover:bg-orange-400">
                Inicia sesión para apostar
              </Link>
            )}
            <button onClick={clear} className="w-full text-xs text-zinc-500 hover:text-zinc-300">
              Vaciar boleto
            </button>
            <p className="text-center text-[10px] text-zinc-600">
              Registro informativo para seguir tu rendimiento. Ninguna apuesta es segura.
            </p>
          </div>
        </>
      )}
    </aside>
  );
}
