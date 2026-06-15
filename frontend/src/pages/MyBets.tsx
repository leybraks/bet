import { useState, type FormEvent } from 'react';
import {
  useBets, useCreateBet, useDeleteBet, usePerformance, useUpdateBet, type Bet, type BetSelectionDTO,
} from '../api/bets';

function money(n: number): string {
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(2)}`;
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
      <div className="text-xs uppercase text-zinc-500">{label}</div>
      <div className={`text-xl font-bold ${accent ?? 'text-zinc-100'}`}>{value}</div>
    </div>
  );
}

function PerformancePanel() {
  const { data: p } = usePerformance();
  if (!p) return null;
  const profitColor = p.net_profit > 0 ? 'text-orange-400' : p.net_profit < 0 ? 'text-red-400' : 'text-zinc-100';
  const roiColor = p.roi > 0 ? 'text-orange-400' : p.roi < 0 ? 'text-red-400' : 'text-zinc-100';

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard label="Beneficio neto" value={money(p.net_profit)} accent={profitColor} />
      <StatCard label="ROI" value={`${(p.roi * 100).toFixed(1)}%`} accent={roiColor} />
      <StatCard label="% Acierto" value={`${(p.win_rate * 100).toFixed(0)}%`} />
      <StatCard label="Apostado" value={p.total_staked.toFixed(2)} />
      <StatCard label="Ganado" value={p.total_won.toFixed(2)} accent="text-orange-400" />
      <StatCard label="Perdido" value={p.total_lost.toFixed(2)} accent="text-red-400" />
      <StatCard label="Apuestas" value={`${p.total_bets}`} />
      <StatCard label="Pendientes" value={`${p.pending}`} />
    </div>
  );
}

function AddBetForm() {
  const create = useCreateBet();
  const [outcome, setOutcome] = useState('home');
  const [stake, setStake] = useState('10');
  const [odds, setOdds] = useState('1.80');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      { bet_type: 'simple', outcome, stake: parseFloat(stake), odds_taken: parseFloat(odds) },
      { onSuccess: () => { setStake('10'); setOdds('1.80'); } },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
      <label className="flex flex-col text-xs text-zinc-400">
        Resultado
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)}
          className="mt-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100">
          <option value="home">Local</option>
          <option value="draw">Empate</option>
          <option value="away">Visita</option>
        </select>
      </label>
      <label className="flex flex-col text-xs text-zinc-400">
        Monto
        <input type="number" step="0.01" min="0.01" value={stake} onChange={(e) => setStake(e.target.value)}
          className="mt-1 w-24 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100" />
      </label>
      <label className="flex flex-col text-xs text-zinc-400">
        Cuota
        <input type="number" step="0.01" min="1.01" value={odds} onChange={(e) => setOdds(e.target.value)}
          className="mt-1 w-24 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100" />
      </label>
      <button type="submit" disabled={create.isPending}
        className="rounded bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50">
        {create.isPending ? 'Guardando…' : 'Registrar apuesta'}
      </button>
    </form>
  );
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente', won: 'Ganada', lost: 'Perdida', void: 'Anulada', cashed_out: 'Cobrado anticipado',
};
const OUTCOME_LABEL: Record<string, string> = { home: 'Local', draw: 'Empate', away: 'Visita' };
const BET_TYPE_LABEL: Record<string, string> = { simple: 'Simple', combo: 'Combinada' };
const LEG_STATUS_LABEL: Record<string, string> = { pending: 'Pendiente', won: 'Ganó', lost: 'Perdió', void: 'Sin apuesta' };

function legStatusClass(status?: string): string {
  switch (status) {
    case 'won': return 'text-orange-400';
    case 'lost': return 'text-red-400';
    case 'void': return 'text-zinc-500';
    default: return 'text-amber-400';
  }
}

function LegRow({ leg }: { leg: BetSelectionDTO }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
      <div>
        <span className="text-zinc-300">{leg.match_label}</span>
        <span className="ml-2 text-zinc-500">
          {leg.market_label ? `${leg.market_label}: ` : ''}{leg.outcome_label}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-zinc-400">{leg.odds.toFixed(2)}</span>
        <span className={legStatusClass(leg.status)}>{LEG_STATUS_LABEL[leg.status ?? 'pending']}</span>
      </div>
    </div>
  );
}

function BetRow({ bet }: { bet: Bet }) {
  const update = useUpdateBet();
  const del = useDeleteBet();
  const profitColor = bet.profit > 0 ? 'text-orange-400' : bet.profit < 0 ? 'text-red-400' : 'text-zinc-400';

  const [expanded, setExpanded] = useState(false);
  const [showCashout, setShowCashout] = useState(false);
  const [cashoutAmount, setCashoutAmount] = useState(bet.stake.toFixed(2));
  const [notes, setNotes] = useState(bet.notes ?? '');

  const isCombo = bet.bet_type === 'combo';
  const matchLabel = isCombo
    ? bet.outcome
    : (bet.home_team ? `${bet.home_team} vs ${bet.away_team}` : 'Apuesta libre');
  const outcomeLabel = isCombo ? '—' : (OUTCOME_LABEL[bet.outcome] ?? bet.outcome);

  function confirmCashout() {
    const amount = parseFloat(cashoutAmount);
    if (isNaN(amount) || amount < 0) return;
    update.mutate({ id: bet.id, status: 'cashed_out', cashout_amount: amount });
    setShowCashout(false);
  }

  function saveNotes() {
    update.mutate({ id: bet.id, notes });
  }

  return (
    <>
      <tr className="border-t border-zinc-800">
        <td className="px-3 py-2 text-center">
          <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">{BET_TYPE_LABEL[bet.bet_type] ?? bet.bet_type}</span>
        </td>
        <td className="px-3 py-2">
          {matchLabel}
          {isCombo && (
            <button onClick={() => setExpanded((v) => !v)} className="ml-2 text-xs text-orange-400 hover:underline">
              {expanded ? 'Ocultar patas' : `Ver patas (${bet.selections?.length ?? 0})`}
            </button>
          )}
          {bet.effective_odds !== null && bet.effective_odds !== bet.odds_taken && (
            <div className="mt-0.5 text-[10px] text-zinc-500">
              Cuota recalculada (Sin Apuesta): {bet.effective_odds.toFixed(2)} (original {bet.odds_taken.toFixed(2)})
            </div>
          )}
        </td>
        <td className="px-3 py-2 text-center">{outcomeLabel}</td>
        <td className="px-3 py-2 text-center">{bet.stake.toFixed(2)}</td>
        <td className="px-3 py-2 text-center">{bet.odds_taken.toFixed(2)}</td>
        <td className="px-3 py-2 text-center">{STATUS_LABEL[bet.status]}</td>
        <td className={`px-3 py-2 text-center font-medium ${profitColor}`}>{money(bet.profit)}</td>
        <td className="px-3 py-2">
          <div className="flex justify-end gap-1">
            {bet.status === 'pending' && (
              <>
                <button onClick={() => update.mutate({ id: bet.id, status: 'won' })}
                  className="rounded bg-orange-700 px-2 py-1 text-xs hover:bg-orange-600">Ganó</button>
                <button onClick={() => update.mutate({ id: bet.id, status: 'lost' })}
                  className="rounded bg-red-800 px-2 py-1 text-xs hover:bg-red-700">Perdió</button>
                <button onClick={() => setShowCashout((v) => !v)}
                  className="rounded bg-amber-800 px-2 py-1 text-xs hover:bg-amber-700">Cash Out</button>
              </>
            )}
            <button onClick={() => del.mutate(bet.id)}
              className="rounded bg-zinc-800 px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-700">✕</button>
          </div>
        </td>
      </tr>

      {showCashout && (
        <tr className="border-t border-zinc-800 bg-zinc-900/40">
          <td colSpan={8} className="px-3 py-2">
            <div className="flex items-center justify-end gap-2 text-xs">
              <span className="text-zinc-400">Monto cobrado</span>
              <input
                type="number" step="0.01" min="0" value={cashoutAmount}
                onChange={(e) => setCashoutAmount(e.target.value)}
                className="w-24 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-zinc-100"
              />
              <button onClick={confirmCashout} className="rounded bg-amber-700 px-2 py-1 text-xs hover:bg-amber-600">Confirmar</button>
              <button onClick={() => setShowCashout(false)} className="rounded bg-zinc-800 px-2 py-1 text-xs hover:bg-zinc-700">Cancelar</button>
            </div>
          </td>
        </tr>
      )}

      {isCombo && expanded && (
        <tr className="border-t border-zinc-800 bg-zinc-900/40">
          <td colSpan={8} className="divide-y divide-zinc-800">
            {bet.selections?.map((leg) => <LegRow key={leg.id ?? `${leg.event_id}-${leg.market}-${leg.outcome}`} leg={leg} />)}
          </td>
        </tr>
      )}

      <tr className="border-t border-zinc-800 bg-zinc-900/20">
        <td colSpan={8} className="px-3 py-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-500">Notas:</span>
            <input
              type="text" value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="Contexto: lesiones, cambios de técnico, etc."
              className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100"
            />
            {notes !== (bet.notes ?? '') && (
              <button onClick={saveNotes} className="rounded bg-orange-700 px-2 py-1 text-xs hover:bg-orange-600">Guardar</button>
            )}
          </div>
        </td>
      </tr>
    </>
  );
}

export default function MyBets() {
  const { data: bets, isLoading } = useBets();

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Mis apuestas</h1>
      <p className="mb-6 text-sm text-zinc-400">
        Registra tus apuestas y sigue tu rendimiento real. Lo que importa es el ROI a largo plazo, no el % de aciertos.
      </p>

      <PerformancePanel />
      <AddBetForm />

      {isLoading && <p className="text-zinc-400">Cargando…</p>}

      <div className="overflow-hidden rounded-lg border border-zinc-800">
        <table className="w-full text-sm">
          <thead className="bg-zinc-900/60 text-zinc-400">
            <tr>
              <th className="px-3 py-2">Tipo</th>
              <th className="px-3 py-2 text-left">Partido</th>
              <th className="px-3 py-2">Resultado</th>
              <th className="px-3 py-2">Monto</th>
              <th className="px-3 py-2">Cuota</th>
              <th className="px-3 py-2">Estado</th>
              <th className="px-3 py-2">Ganancia</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {bets?.map((bet) => <BetRow key={bet.id} bet={bet} />)}
          </tbody>
        </table>
        {bets?.length === 0 && <p className="p-4 text-center text-zinc-400">Aún no has registrado apuestas.</p>}
      </div>
    </div>
  );
}
