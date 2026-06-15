import { useEffect, useState, type FormEvent } from 'react';
import { useBankrollSettings, usePerformance, useUpdateBankrollSettings } from '../api/bets';

function BigStatCard({ label, value, accent, hint }: { label: string; value: string; accent?: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-5">
      <div className="text-xs uppercase tracking-wide text-zinc-500">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${accent ?? 'text-zinc-100'}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
    </div>
  );
}

export default function Bankroll() {
  const { data: perf } = usePerformance();
  const { data: settings } = useBankrollSettings();
  const update = useUpdateBankrollSettings();

  const [initialBankroll, setInitialBankroll] = useState('0');
  const [safetyCushion, setSafetyCushion] = useState('0');

  useEffect(() => {
    if (settings) {
      setInitialBankroll(settings.initial_bankroll.toString());
      setSafetyCushion(settings.safety_cushion.toString());
    }
  }, [settings]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    update.mutate({
      initial_bankroll: parseFloat(initialBankroll) || 0,
      safety_cushion: parseFloat(safetyCushion) || 0,
    });
  }

  const currentColor = perf && perf.current_bankroll >= perf.initial_bankroll ? 'text-orange-400' : 'text-red-400';

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Banca</h1>
      <p className="mb-6 text-sm text-zinc-400">
        Define tu banca inicial y tu colchón de seguridad. La banca actual se calcula como
        banca inicial + beneficio neto de tus apuestas.
      </p>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <BigStatCard label="Banca actual" value={perf ? perf.current_bankroll.toFixed(2) : '—'} accent={currentColor} />
        <BigStatCard label="Efectividad" value={perf ? `${(perf.win_rate * 100).toFixed(0)}%` : '—'} />
        <BigStatCard label="Cuota promedio exitosa" value={perf && perf.avg_winning_odds > 0 ? perf.avg_winning_odds.toFixed(2) : '—'} />
        <BigStatCard label="Colchón de seguridad" value={perf ? perf.safety_cushion.toFixed(2) : '—'} />
      </div>

      <form onSubmit={handleSubmit} className="max-w-md space-y-4 rounded-lg border border-zinc-800 bg-zinc-900/40 p-5">
        <h2 className="font-semibold">Configuración</h2>
        <label className="flex flex-col text-sm">
          <span className="mb-1 text-zinc-400">Banca inicial</span>
          <input
            type="number" step="0.01" min="0" value={initialBankroll}
            onChange={(e) => setInitialBankroll(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
          />
        </label>
        <label className="flex flex-col text-sm">
          <span className="mb-1 text-zinc-400">Colchón de seguridad</span>
          <input
            type="number" step="0.01" min="0" value={safetyCushion}
            onChange={(e) => setSafetyCushion(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
          />
        </label>
        <button type="submit" disabled={update.isPending}
          className="rounded bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50">
          {update.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
    </div>
  );
}
