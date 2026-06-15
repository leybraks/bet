<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Odd;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventController extends Controller
{
    /** Lista de próximos partidos con su mejor cuota y predicción. */
    public function index(Request $request): JsonResponse
    {
        $query = Event::query()
            ->with(['league.sport', 'homeTeam', 'awayTeam', 'prediction'])
            ->where('status', 'scheduled')
            ->where('commence_time', '>=', now())
            ->orderBy('commence_time');

        if ($sport = $request->query('sport')) {
            $query->whereHas('league.sport', fn ($q) => $q->where('key', $sport));
        }
        if ($league = $request->query('league_id')) {
            $query->where('league_id', $league);
        }

        $events = $query->limit(100)->get();
        $bestOdds = $this->bestOddsForEvents($events->pluck('id')->all());

        $data = $events->map(fn (Event $e) => $this->transform($e, $bestOdds[$e->id] ?? []));

        return response()->json(['data' => $data]);
    }

    /** Detalle de un partido: predicción, todas las casas y señales de valor. */
    public function show(int $id): JsonResponse
    {
        $event = Event::with([
            'league.sport', 'homeTeam', 'awayTeam', 'prediction',
            'odds.bookmaker', 'valueSignals.bookmaker',
        ])->findOrFail($id);

        $bestOdds = $this->bestOddsForEvents([$event->id])[$event->id] ?? [];

        return response()->json([
            'data' => array_merge($this->transform($event, $bestOdds), [
                'markets' => $this->buildMarkets($event),
                'value_signals' => $event->valueSignals->map(fn ($s) => [
                    'outcome' => $s->outcome,
                    'bookmaker' => $s->bookmaker?->name,
                    'model_prob' => $s->model_prob,
                    'implied_prob' => $s->implied_prob,
                    'best_price' => $s->best_price,
                    'edge' => $s->edge,
                    'confidence' => $s->confidence,
                    'kelly_fraction' => $s->kelly_fraction,
                    'kind' => $s->kind,
                ]),
            ]),
        ]);
    }

    /** Forma común de un evento para la API. */
    private function transform(Event $e, array $best): array
    {
        return [
            'id' => $e->id,
            'sport' => $e->league?->sport?->key,
            'league' => $e->league?->name,
            'home_team' => $e->homeTeam?->name,
            'away_team' => $e->awayTeam?->name,
            'commence_time' => $e->commence_time?->toIso8601String(),
            'status' => $e->status,
            'best_odds' => $best,  // {home: {price, bookmaker}, draw:..., away:...}
            'prediction' => $e->prediction ? [
                'probabilities' => $e->prediction->probabilities,
                'model_version' => $e->prediction->model_version,
            ] : null,
        ];
    }

    private const MARKET_LABELS = [
        'h2h' => 'Resultado final (1X2)',
        'double_chance' => 'Doble Oportunidad',
        'totals' => 'Más / Menos goles',
        'btts' => 'Ambos equipos marcan',
        'corners' => 'Córners',
        'cards' => 'Tarjetas',
    ];

    private const MARKET_ORDER = ['h2h', 'double_chance', 'totals', 'btts', 'corners', 'cards'];
    private const OUTCOME_ORDER = ['home', 'draw', 'away', '1X', '12', 'X2', 'over', 'under', 'yes', 'no'];

    /**
     * Construye los mercados del partido con precios por casa, mejor precio y
     * probabilidad del modelo (donde el modelo la estima).
     */
    private function buildMarkets(Event $e): array
    {
        $probs = $e->prediction?->probabilities ?? [];
        $grouped = $e->odds->groupBy('market');
        $markets = [];

        foreach (self::MARKET_ORDER as $marketKey) {
            if (! $grouped->has($marketKey)) {
                continue;
            }
            $rows = $grouped->get($marketKey);
            $point = $rows->first()->point !== null ? (float) $rows->first()->point : null;

            $outcomes = [];
            foreach ($rows->groupBy('outcome') as $outcome => $oddRows) {
                // PHP castea claves de array numéricas ("12" -> 12): forzamos string
                // de vuelta para no romper el contrato de la API (outcome es siempre string).
                $outcome = (string) $outcome;
                $prices = [];
                $best = null;
                foreach ($oddRows as $o) {
                    $price = (float) $o->price;
                    $prices[$o->bookmaker?->name] = $price;
                    if ($best === null || $price > $best['price']) {
                        $best = ['price' => $price, 'bookmaker' => $o->bookmaker?->name];
                    }
                }
                $outcomes[] = [
                    'outcome' => $outcome,
                    'label' => $this->outcomeLabel($marketKey, $outcome, $point),
                    'point' => $point,
                    'model_prob' => $this->modelProb($marketKey, $outcome, $probs),
                    'best' => $best,
                    'prices' => $prices,
                ];
            }

            usort($outcomes, fn ($a, $b) =>
                array_search($a['outcome'], self::OUTCOME_ORDER) <=> array_search($b['outcome'], self::OUTCOME_ORDER));

            $markets[] = [
                'key' => $marketKey,
                'label' => self::MARKET_LABELS[$marketKey] ?? $marketKey,
                'point' => $point,
                'outcomes' => $outcomes,
            ];
        }

        return $markets;
    }

    private function outcomeLabel(string $market, string $outcome, ?float $point): string
    {
        if ($market === 'h2h') {
            return ['home' => 'Local', 'draw' => 'Empate', 'away' => 'Visita'][$outcome] ?? $outcome;
        }
        if ($market === 'btts') {
            return ['yes' => 'Sí', 'no' => 'No'][$outcome] ?? $outcome;
        }
        if ($market === 'double_chance') {
            return ['1X' => 'Local o Empate', '12' => 'Local o Visita', 'X2' => 'Empate o Visita'][$outcome] ?? $outcome;
        }
        // totals / corners / cards
        $p = $point !== null ? rtrim(rtrim(number_format($point, 1), '0'), '.') : '';
        return match ($outcome) {
            'over' => "Más de {$p}",
            'under' => "Menos de {$p}",
            default => $outcome,
        };
    }

    /** Probabilidad del modelo para el resultado, si el modelo la estima. */
    private function modelProb(string $market, string $outcome, array $probs): ?float
    {
        $key = match (true) {
            $market === 'h2h' => $outcome,                  // home|draw|away
            $market === 'totals' && $outcome === 'over' => 'over_2_5',
            $market === 'totals' && $outcome === 'under' => 'under_2_5',
            $market === 'btts' && $outcome === 'yes' => 'btts_yes',
            $market === 'double_chance' && $outcome === '1X' => 'dc_1x',
            $market === 'double_chance' && $outcome === '12' => 'dc_12',
            $market === 'double_chance' && $outcome === 'X2' => 'dc_x2',
            default => null,
        };

        if ($key !== null && isset($probs[$key])) {
            return (float) $probs[$key];
        }
        // "ambos marcan: No" = complemento de btts_yes
        if ($market === 'btts' && $outcome === 'no' && isset($probs['btts_yes'])) {
            return 1.0 - (float) $probs['btts_yes'];
        }
        return null; // córners / tarjetas: el modelo aún no los estima
    }

    /**
     * Mejor cuota (precio máximo) por resultado para un conjunto de eventos.
     *
     * Nota: para dev usamos todo el histórico; en producción conviene
     * restringir a la captura más reciente (max captured_at) por evento.
     *
     * @return array<int, array<string, array{price: float, bookmaker: string}>>
     */
    private function bestOddsForEvents(array $eventIds): array
    {
        if (empty($eventIds)) {
            return [];
        }

        $rows = Odd::query()
            ->whereIn('odds.event_id', $eventIds)
            ->where('odds.market', 'h2h')
            ->join('bookmakers', 'bookmakers.id', '=', 'odds.bookmaker_id')
            ->orderByDesc('odds.price')
            ->get(['odds.event_id', 'odds.outcome', 'odds.price', 'bookmakers.name as bookmaker']);

        $best = [];
        foreach ($rows as $row) {
            // Ya vienen ordenadas desc por precio: la primera por (evento,resultado) gana
            if (! isset($best[$row->event_id][$row->outcome])) {
                $best[$row->event_id][$row->outcome] = [
                    'price' => (float) $row->price,
                    'bookmaker' => $row->bookmaker,
                ];
            }
        }

        return $best;
    }
}
