<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Odd;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FijasController extends Controller
{
    private const LABEL = ['home' => 'Local', 'draw' => 'Empate', 'away' => 'Visita'];

    /**
     * "Fijas": los pronósticos más PROBABLES según el modelo (favoritos fuertes),
     * ordenados por probabilidad. No son apuestas seguras: mayor probabilidad =
     * cuota más baja. Se marca con valor las que además son +EV.
     */
    public function index(Request $request): JsonResponse
    {
        $minProb = (float) $request->query('min_prob', 0.60);

        $events = Event::query()
            ->with(['homeTeam', 'awayTeam', 'league', 'prediction'])
            ->where('status', 'scheduled')
            ->where('commence_time', '>=', now())
            ->whereHas('prediction')
            ->orderBy('commence_time')
            ->limit(200)
            ->get();

        $best = $this->bestH2hOdds($events->pluck('id')->all());

        $fijas = [];
        foreach ($events as $e) {
            $probs = $e->prediction->probabilities ?? [];
            // resultado más probable entre 1/X/2
            $pick = collect(['home', 'draw', 'away'])
                ->mapWithKeys(fn ($o) => [$o => (float) ($probs[$o] ?? 0)])
                ->sortDesc()
                ->keys()
                ->first();

            $prob = (float) ($probs[$pick] ?? 0);
            if ($prob < $minProb) {
                continue;
            }
            $odd = $best[$e->id][$pick] ?? null;
            if (! $odd) {
                continue;
            }

            $edge = $prob * $odd['price'] - 1;
            $fijas[] = [
                'event_id' => $e->id,
                'home_team' => $e->homeTeam?->name,
                'away_team' => $e->awayTeam?->name,
                'league' => $e->league?->name,
                'commence_time' => $e->commence_time?->toIso8601String(),
                'outcome' => $pick,
                'outcome_label' => self::LABEL[$pick] ?? $pick,
                'model_prob' => round($prob, 4),
                'best_price' => $odd['price'],
                'bookmaker' => $odd['bookmaker'],
                'edge' => round($edge, 4),
                'has_value' => $edge > 0,
            ];
        }

        usort($fijas, fn ($a, $b) => $b['model_prob'] <=> $a['model_prob']);

        return response()->json(['data' => $fijas]);
    }

    /** Mejor precio h2h por evento/resultado. */
    private function bestH2hOdds(array $eventIds): array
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
        foreach ($rows as $r) {
            if (! isset($best[$r->event_id][$r->outcome])) {
                $best[$r->event_id][$r->outcome] = ['price' => (float) $r->price, 'bookmaker' => $r->bookmaker];
            }
        }
        return $best;
    }
}
