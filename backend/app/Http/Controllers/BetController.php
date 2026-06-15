<?php

namespace App\Http\Controllers;

use App\Models\Bet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BetController extends Controller
{
    /** Apuestas del usuario autenticado (aisladas por user_id). */
    public function index(Request $request): JsonResponse
    {
        $bets = $request->user()->bets()
            ->with(['event.homeTeam', 'event.awayTeam', 'bookmaker'])
            ->orderByDesc('placed_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Bet $b) => $this->transform($b));

        return response()->json(['data' => $bets]);
    }

    /** Registra una apuesta del usuario. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'event_id' => ['nullable', 'exists:events,id'],
            'bookmaker_id' => ['nullable', 'exists:bookmakers,id'],
            'market' => ['nullable', 'string', 'max:50'],
            'outcome' => ['required', 'string', 'max:50'],
            'stake' => ['required', 'numeric', 'min:0.01'],
            'odds_taken' => ['required', 'numeric', 'min:1.01'],
            'placed_at' => ['nullable', 'date'],
        ]);

        $bet = $request->user()->bets()->create([
            'event_id' => $data['event_id'] ?? null,
            'bookmaker_id' => $data['bookmaker_id'] ?? null,
            'market' => $data['market'] ?? 'h2h',
            'outcome' => $data['outcome'],
            'stake' => $data['stake'],
            'odds_taken' => $data['odds_taken'],
            'status' => 'pending',
            'profit' => 0,
            'placed_at' => $data['placed_at'] ?? now(),
        ]);

        return response()->json(['data' => $this->transform($bet->fresh())], 201);
    }

    /** Actualiza el estado de una apuesta y recalcula la ganancia/pérdida. */
    public function update(Request $request, Bet $bet): JsonResponse
    {
        $this->authorizeOwnership($request, $bet);

        $data = $request->validate([
            'status' => ['required', 'in:pending,won,lost,void'],
        ]);

        $bet->status = $data['status'];
        $bet->profit = $this->computeProfit($bet);
        $bet->save();

        return response()->json(['data' => $this->transform($bet->fresh())]);
    }

    /** Elimina una apuesta del usuario. */
    public function destroy(Request $request, Bet $bet): JsonResponse
    {
        $this->authorizeOwnership($request, $bet);
        $bet->delete();

        return response()->json(['message' => 'Apuesta eliminada']);
    }

    /** Resumen de rendimiento del usuario (bankroll / ROI / ganado vs perdido). */
    public function performance(Request $request): JsonResponse
    {
        $bets = $request->user()->bets()->get();
        $settled = $bets->whereIn('status', ['won', 'lost']);

        $totalStaked = (float) $settled->sum('stake');
        $netProfit = (float) $bets->sum('profit');
        $won = $settled->where('status', 'won');
        $lost = $settled->where('status', 'lost');

        $totalWon = (float) $won->sum('profit');                 // ganancias (positivas)
        $totalLost = (float) abs($lost->sum('profit'));          // pérdidas (en positivo)

        return response()->json([
            'total_bets' => $bets->count(),
            'pending' => $bets->where('status', 'pending')->count(),
            'settled' => $settled->count(),
            'wins' => $won->count(),
            'losses' => $lost->count(),
            'win_rate' => $settled->count() > 0 ? round($won->count() / $settled->count(), 4) : 0,
            'total_staked' => round($totalStaked, 2),
            'total_won' => round($totalWon, 2),
            'total_lost' => round($totalLost, 2),
            'net_profit' => round($netProfit, 2),
            'roi' => $totalStaked > 0 ? round($netProfit / $totalStaked, 4) : 0,
        ]);
    }

    private function computeProfit(Bet $bet): float
    {
        return match ($bet->status) {
            'won' => round($bet->stake * ($bet->odds_taken - 1), 2),
            'lost' => round(-$bet->stake, 2),
            default => 0.0, // pending | void
        };
    }

    private function authorizeOwnership(Request $request, Bet $bet): void
    {
        abort_unless($bet->user_id === $request->user()->id, 403);
    }

    private function transform(Bet $b): array
    {
        return [
            'id' => $b->id,
            'event_id' => $b->event_id,
            'home_team' => $b->event?->homeTeam?->name,
            'away_team' => $b->event?->awayTeam?->name,
            'bookmaker' => $b->bookmaker?->name,
            'market' => $b->market,
            'outcome' => $b->outcome,
            'stake' => $b->stake,
            'odds_taken' => $b->odds_taken,
            'status' => $b->status,
            'profit' => $b->profit,
            'placed_at' => $b->placed_at?->toIso8601String(),
        ];
    }
}
