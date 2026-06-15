<?php

namespace App\Http\Controllers;

use App\Models\BankrollSetting;
use App\Models\Bet;
use App\Models\BetSelection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BetController extends Controller
{
    /** Apuestas del usuario autenticado (aisladas por user_id). */
    public function index(Request $request): JsonResponse
    {
        $bets = $request->user()->bets()
            ->with(['event.homeTeam', 'event.awayTeam', 'bookmaker', 'selections'])
            ->orderByDesc('placed_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Bet $b) => $this->transform($b));

        return response()->json(['data' => $bets]);
    }

    /** Registra una apuesta del usuario (simple o combinada según bet_type). */
    public function store(Request $request): JsonResponse
    {
        return $request->input('bet_type') === 'combo'
            ? $this->storeCombo($request)
            : $this->storeSimple($request);
    }

    private function storeSimple(Request $request): JsonResponse
    {
        $data = $request->validate([
            'event_id' => ['nullable', 'exists:events,id'],
            'bookmaker_id' => ['nullable', 'exists:bookmakers,id'],
            'market' => ['nullable', 'string', 'max:50'],
            'outcome' => ['required', 'string', 'max:50'],
            'stake' => ['required', 'numeric', 'min:0.01'],
            'odds_taken' => ['required', 'numeric', 'min:1.01'],
            'placed_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $bet = $request->user()->bets()->create([
            'bet_type' => 'simple',
            'event_id' => $data['event_id'] ?? null,
            'bookmaker_id' => $data['bookmaker_id'] ?? null,
            'market' => $data['market'] ?? 'h2h',
            'outcome' => $data['outcome'],
            'stake' => $data['stake'],
            'odds_taken' => $data['odds_taken'],
            'status' => 'pending',
            'profit' => 0,
            'placed_at' => $data['placed_at'] ?? now(),
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json(['data' => $this->transform($bet->fresh(['selections']))], 201);
    }

    /** Registra una combinada: una fila en `bets` + N patas en `bet_selections`. */
    private function storeCombo(Request $request): JsonResponse
    {
        $data = $request->validate([
            'stake' => ['required', 'numeric', 'min:0.01'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'placed_at' => ['nullable', 'date'],
            'selections' => ['required', 'array', 'min:2'],
            'selections.*.event_id' => ['nullable', 'exists:events,id'],
            'selections.*.bookmaker_id' => ['nullable', 'exists:bookmakers,id'],
            'selections.*.market' => ['required', 'string', 'max:50'],
            'selections.*.outcome' => ['required', 'string', 'max:50'],
            'selections.*.odds' => ['required', 'numeric', 'min:1.01'],
            'selections.*.point' => ['nullable', 'numeric'],
            'selections.*.match_label' => ['required', 'string', 'max:255'],
            'selections.*.market_label' => ['nullable', 'string', 'max:255'],
            'selections.*.outcome_label' => ['required', 'string', 'max:255'],
        ]);

        $combinedOdds = round(
            array_reduce($data['selections'], fn ($carry, $s) => $carry * $s['odds'], 1.0),
            3,
        );

        $bet = $request->user()->bets()->create([
            'bet_type' => 'combo',
            'event_id' => null,
            'bookmaker_id' => null,
            'market' => 'combo',
            'outcome' => 'Combinada (' . count($data['selections']) . ')',
            'stake' => $data['stake'],
            'odds_taken' => $combinedOdds,
            'effective_odds' => null,
            'status' => 'pending',
            'profit' => 0,
            'placed_at' => $data['placed_at'] ?? now(),
            'notes' => $data['notes'] ?? null,
        ]);

        foreach ($data['selections'] as $s) {
            $bet->selections()->create([
                'event_id' => $s['event_id'] ?? null,
                'bookmaker_id' => $s['bookmaker_id'] ?? null,
                'market' => $s['market'],
                'outcome' => $s['outcome'],
                'point' => $s['point'] ?? null,
                'odds' => $s['odds'],
                'match_label' => $s['match_label'],
                'market_label' => $s['market_label'] ?? null,
                'outcome_label' => $s['outcome_label'],
                'status' => 'pending',
            ]);
        }

        return response()->json(['data' => $this->transform($bet->fresh(['selections']))], 201);
    }

    /** Actualiza estado/cash-out/notas de una apuesta y recalcula la ganancia/pérdida. */
    public function update(Request $request, Bet $bet): JsonResponse
    {
        $this->authorizeOwnership($request, $bet);

        $data = $request->validate([
            'status' => ['sometimes', 'in:pending,won,lost,void,cashed_out'],
            'cashout_amount' => ['required_if:status,cashed_out', 'numeric', 'min:0'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        if (array_key_exists('notes', $data)) {
            $bet->notes = $data['notes'];
        }

        if (array_key_exists('status', $data)) {
            $bet->status = $data['status'];

            if ($data['status'] === 'cashed_out') {
                $bet->cashout_amount = $data['cashout_amount'];
                $bet->profit = round($data['cashout_amount'] - $bet->stake, 2);
            } else {
                $bet->cashout_amount = null;
                $bet->profit = $this->computeProfit($bet);
            }
        }

        $bet->save();

        return response()->json(['data' => $this->transform($bet->fresh(['selections']))]);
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
        $settled = $bets->whereIn('status', ['won', 'lost', 'cashed_out']);

        $totalStaked = (float) $settled->sum('stake');
        $netProfit = (float) $bets->sum('profit');
        $won = $bets->where('status', 'won');
        $lost = $bets->where('status', 'lost');

        $totalWon = (float) $won->sum('profit');                 // ganancias (positivas)
        $totalLost = (float) abs($lost->sum('profit'));          // pérdidas (en positivo)

        $winRateBase = $won->count() + $lost->count();
        $winRate = $winRateBase > 0 ? round($won->count() / $winRateBase, 4) : 0;

        $avgWinningOdds = $won->count() > 0
            ? round($won->avg(fn (Bet $b) => $b->effective_odds ?? $b->odds_taken), 3)
            : 0;

        $bankroll = BankrollSetting::firstOrCreate(
            ['user_id' => $request->user()->id],
            ['initial_bankroll' => 0, 'safety_cushion' => 0],
        );

        return response()->json([
            'total_bets' => $bets->count(),
            'pending' => $bets->where('status', 'pending')->count(),
            'settled' => $settled->count(),
            'wins' => $won->count(),
            'losses' => $lost->count(),
            'win_rate' => $winRate,
            'total_staked' => round($totalStaked, 2),
            'total_won' => round($totalWon, 2),
            'total_lost' => round($totalLost, 2),
            'net_profit' => round($netProfit, 2),
            'roi' => $totalStaked > 0 ? round($netProfit / $totalStaked, 4) : 0,
            'initial_bankroll' => $bankroll->initial_bankroll,
            'current_bankroll' => round($bankroll->initial_bankroll + $netProfit, 2),
            'safety_cushion' => $bankroll->safety_cushion,
            'avg_winning_odds' => $avgWinningOdds,
        ]);
    }

    private function computeProfit(Bet $bet): float
    {
        $odds = $bet->effective_odds ?? $bet->odds_taken;

        return match ($bet->status) {
            'won' => round($bet->stake * ($odds - 1), 2),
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
            'bet_type' => $b->bet_type,
            'effective_odds' => $b->effective_odds,
            'cashout_amount' => $b->cashout_amount,
            'notes' => $b->notes,
            'selections' => $b->bet_type === 'combo'
                ? $b->selections->map(fn (BetSelection $s) => [
                    'id' => $s->id,
                    'event_id' => $s->event_id,
                    'market' => $s->market,
                    'outcome' => $s->outcome,
                    'point' => $s->point,
                    'odds' => $s->odds,
                    'match_label' => $s->match_label,
                    'market_label' => $s->market_label,
                    'outcome_label' => $s->outcome_label,
                    'status' => $s->status,
                ])->values()->all()
                : null,
        ];
    }
}
