import { useState, type FormEvent } from 'react';
import {
  useBets, useCreateBet, useDeleteBet, usePerformance, useUpdateBet, type Bet,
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
      { outcome, stake: parseFloat(stake), odds_taken: parseFloat(odds) },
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

const STATUS_LABEL: Record<string, string> = { pending: 'Pendiente', won: 'Ganada', lost: 'Perdida', void: 'Anulada' };
const OUTCOME_LABEL: Record<string, string> = { home: 'Local', draw: 'Empate', away: 'Visita' };

function BetRow({ bet }: { bet: Bet }) {
  const update = useUpdateBet();
  const del = useDeleteBet();
  const profitColor = bet.profit > 0 ? 'text-orange-400' : bet.profit < 0 ? 'text-red-400' : 'text-zinc-400';

  return (
    <tr className="border-t border-zinc-800">
      <td className="px-3 py-2">
        {bet.home_team ? `${bet.home_team} vs ${bet.away_team}` : 'Apuesta libre'}
      </td>
      <td className="px-3 py-2 text-center">{OUTCOME_LABEL[bet.outcome] ?? bet.outcome}</td>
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
            </>
          )}
          <button onClick={() => del.mutate(bet.id)}
            className="rounded bg-zinc-800 px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-700">✕</button>
        </div>
      </td>
    </tr>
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
