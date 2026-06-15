import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useEvents } from '../api/events';
import type { EventSummary } from '../api/types';
import SportsBar from '../components/SportsBar';
import OddButton from '../components/OddButton';

const OUTCOME_LABEL: Record<string, string> = { home: 'Local', draw: 'Empate', away: 'Visita' };

function matchLabel(e: EventSummary) {
  return `${e.home_team} vs ${e.away_team}`;
}

function oddSelection(e: EventSummary, outcome: 'home' | 'draw' | 'away') {
  return {
    eventId: e.id,
    matchLabel: matchLabel(e),
    outcome,
    outcomeLabel: OUTCOME_LABEL[outcome],
    market: 'h2h',
    marketLabel: 'Resultado final',
    bookmaker: e.best_odds[outcome]?.bookmaker,
  };
}

function EventOdds({ event }: { event: EventSummary }) {
  const p = event.prediction?.probabilities;
  return (
    <div className="flex gap-2">
      <OddButton label="1" price={event.best_odds.home?.price} prob={p?.home} selection={oddSelection(event, 'home')} />
      <OddButton label="X" price={event.best_odds.draw?.price} prob={p?.draw} selection={oddSelection(event, 'draw')} />
      <OddButton label="2" price={event.best_odds.away?.price} prob={p?.away} selection={oddSelection(event, 'away')} />
    </div>
  );
}

function FeaturedCard({ event }: { event: EventSummary }) {
  return (
    <div className="w-72 shrink-0 rounded-lg border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-900/40 p-4">
      <div className="mb-2 text-xs text-orange-400">★ Destacado · {event.league}</div>
      <Link to={`/events/${event.id}`} className="block font-semibold hover:text-orange-300">
        {event.home_team}<br />
        <span className="text-zinc-500">vs</span> {event.away_team}
      </Link>
      <div className="mt-3"><EventOdds event={event} /></div>
    </div>
  );
}

function EventRow({ event }: { event: EventSummary }) {
  const date = event.commence_time ? new Date(event.commence_time) : null;
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 transition hover:border-zinc-700">
      <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
        <span>{event.league}</span>
        <span>{date?.toLocaleString()}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <Link to={`/events/${event.id}`} className="font-medium hover:text-orange-300">
          {event.home_team} <span className="text-zinc-500">vs</span> {event.away_team}
        </Link>
        <EventOdds event={event} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [sport, setSport] = useState('soccer');
  const { data, isLoading, isError } = useEvents(sport);
  const featured = data?.slice(0, 4) ?? [];

  return (
    <div>
      <SportsBar selected={sport} onSelect={setSport} />

      {/* Destacados */}
      {featured.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold">Destacados</h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {featured.map((e) => <FeaturedCard key={e.id} event={e} />)}
          </div>
        </section>
      )}

      <h1 className="mb-1 text-2xl font-bold">Próximos partidos</h1>
      <p className="mb-6 text-sm text-zinc-400">
        Mejor cuota entre casas y probabilidad estimada por el modelo. Toca una cuota para añadirla al boleto.
      </p>

      {isLoading && <p className="text-zinc-400">Cargando…</p>}
      {isError && <p className="text-red-400">No se pudieron cargar los partidos.</p>}

      <div className="space-y-3">
        {data?.map((event) => <EventRow key={event.id} event={event} />)}
        {data?.length === 0 && (
          <p className="text-zinc-400">No hay partidos próximos para este deporte.</p>
        )}
      </div>
    </div>
  );
}
