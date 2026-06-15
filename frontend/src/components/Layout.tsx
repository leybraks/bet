import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useBetslip } from '../betslip/BetslipContext';
import { useBookmakers } from '../api/bookmakers';
import { usePreferredBookmaker } from '../prefs/BookmakerContext';
import Betslip from './Betslip';

function BookmakerSelect() {
  const { data: bookmakers } = useBookmakers();
  const { preferred, setPreferred } = usePreferredBookmaker();
  return (
    <select
      value={preferred ?? ''}
      onChange={(e) => setPreferred(e.target.value || null)}
      title="Tu casa de apuestas preferida"
      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200"
    >
      <option value="">🏆 Mejor precio</option>
      {bookmakers?.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
    </select>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { selections } = useBetslip();
  const navigate = useNavigate();
  const [slipOpen, setSlipOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <span className="rounded bg-orange-500 px-1.5 py-0.5 text-zinc-950">BET</span>
            <span className="text-zinc-100">predict</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm sm:gap-2">
            <BookmakerSelect />
            <Link to="/" className="hidden rounded px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white sm:inline">Partidos</Link>
            <Link to="/fijas" className="rounded px-3 py-1.5 font-medium text-orange-400 hover:bg-zinc-800">Fijas</Link>
            <Link to="/picks" className="rounded px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white">Picks</Link>
            {user ? (
              <>
                <Link to="/mis-apuestas" className="rounded px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white">Mis apuestas</Link>
                <Link to="/banca" className="rounded px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white">Banca</Link>
                <span className="hidden px-2 text-zinc-500 sm:inline">{user.name}</span>
                <button
                  onClick={handleLogout}
                  className="rounded bg-zinc-800 px-3 py-1.5 text-zinc-200 hover:bg-zinc-700"
                >
                  Salir
                </button>
              </>
            ) : (
              <Link to="/login" className="rounded bg-orange-500 px-4 py-1.5 font-semibold text-zinc-950 hover:bg-orange-400">
                Entrar
              </Link>
            )}
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_330px]">
        <main className="min-w-0">
          <Outlet />
          <footer className="py-8 text-center text-xs text-zinc-600">
            Herramienta informativa. Ninguna apuesta es segura — apuesta de forma responsable.
          </footer>
        </main>

        {/* Boleto: barra lateral en escritorio */}
        <div className="hidden lg:block">
          <div className="sticky top-20">
            <Betslip />
          </div>
        </div>
      </div>

      {/* Boleto: botón flotante + panel en móvil */}
      <button
        onClick={() => setSlipOpen((v) => !v)}
        className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-orange-500 px-5 py-3 font-semibold text-zinc-950 shadow-lg lg:hidden"
      >
        Boleto
        <span className="rounded-full bg-zinc-950 px-2 text-sm text-orange-400">{selections.length}</span>
      </button>
      {slipOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/60 lg:hidden" onClick={() => setSlipOpen(false)}>
          <div className="max-h-[80vh] w-full overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <Betslip />
          </div>
        </div>
      )}
    </div>
  );
}
