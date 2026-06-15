<?php

namespace App\Http\Controllers;

use App\Models\ValueSignal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ValueBetController extends Controller
{
    /**
     * Picks con valor (+EV), ordenados por edge y filtrables por confianza.
     * Estos son el equivalente honesto a las "fijas": no los que más ganan,
     * sino los que el modelo cree infravalorados por la casa.
     */
    public function index(Request $request): JsonResponse
    {
        $query = ValueSignal::query()
            ->with(['event.homeTeam', 'event.awayTeam', 'event.league', 'bookmaker'])
            ->where('kind', 'value')
            ->whereHas('event', fn ($q) => $q->where('status', 'scheduled')->where('commence_time', '>=', now()))
            ->orderByDesc('edge');

        if ($confidence = $request->query('confidence')) {
            $query->where('confidence', $confidence);
        }

        $signals = $query->limit(100)->get()->map(fn (ValueSignal $s) => [
            'id' => $s->id,
            'event_id' => $s->event_id,
            'home_team' => $s->event?->homeTeam?->name,
            'away_team' => $s->event?->awayTeam?->name,
            'league' => $s->event?->league?->name,
            'commence_time' => $s->event?->commence_time?->toIso8601String(),
            'outcome' => $s->outcome,
            'bookmaker' => $s->bookmaker?->name,
            'model_prob' => $s->model_prob,
            'implied_prob' => $s->implied_prob,
            'best_price' => $s->best_price,
            'edge' => $s->edge,
            'confidence' => $s->confidence,
            'kelly_fraction' => $s->kelly_fraction,
        ]);

        return response()->json(['data' => $signals]);
    }
}
