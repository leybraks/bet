<?php

namespace App\Console\Commands;

use App\Models\Bet;
use App\Models\BetSelection;
use App\Models\Event;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;

class SettleBets extends Command
{
    protected $signature = 'bets:settle';
    protected $description = 'Liquida las apuestas pendientes cuyos partidos ya terminaron';

    public function handle(): int
    {
        $finished = Event::where('status', 'finished')->whereNotNull('result')->pluck('result', 'id');

        $settledSimple = $this->settleSimpleBets($finished);
        $settledLegs = $this->settleSelections($finished);
        $settledCombos = $this->settleCombos();

        $this->info("Apuestas simples liquidadas: {$settledSimple}");
        $this->info("Patas de combinadas liquidadas: {$settledLegs}");
        $this->info("Combinadas liquidadas: {$settledCombos}");

        return self::SUCCESS;
    }

    /** Liquida apuestas simples (bet_type='simple') de eventos terminados. */
    private function settleSimpleBets(Collection $finished): int
    {
        $pending = Bet::where('status', 'pending')
            ->where('bet_type', 'simple')
            ->whereIn('event_id', $finished->keys())
            ->get();

        $settled = 0;
        foreach ($pending as $bet) {
            $result = $finished[$bet->event_id];

            // Nota: las apuestas simples no guardan `point`, así que `totals` simple
            // nunca produce push/over/under aquí (limitación existente, fase 2).
            if ($this->isPush($bet->market, null, $result)) {
                $bet->status = 'void';
                $bet->profit = 0;
                $bet->effective_odds = $bet->odds_taken;
                $bet->save();
                $settled++;
                continue;
            }

            $won = $this->didWin($bet->market, $bet->outcome, null, $result);
            if ($won === null) {
                continue; // mercado que no sabemos liquidar todavía
            }

            $bet->status = $won ? 'won' : 'lost';
            $bet->profit = $won ? round($bet->stake * ($bet->odds_taken - 1), 2) : -$bet->stake;
            $bet->effective_odds = $bet->odds_taken;
            $bet->save();
            $settled++;
        }

        return $settled;
    }

    /** Liquida patas pendientes de combinadas cuyo evento ya terminó. */
    private function settleSelections(Collection $finished): int
    {
        $legs = BetSelection::where('status', 'pending')
            ->whereIn('event_id', $finished->keys())
            ->get();

        $settled = 0;
        foreach ($legs as $leg) {
            $result = $finished[$leg->event_id];

            if ($this->isPush($leg->market, $leg->point, $result)) {
                $leg->status = 'void';
                $leg->settled_at = now();
                $leg->save();
                $settled++;
                continue;
            }

            $won = $this->didWin($leg->market, $leg->outcome, $leg->point, $result);
            if ($won === null) {
                continue; // sigue pendiente: mercado/línea que no sabemos resolver todavía
            }

            $leg->status = $won ? 'won' : 'lost';
            $leg->settled_at = now();
            $leg->save();
            $settled++;
        }

        return $settled;
    }

    /**
     * Liquida combinadas cuyas patas ya están todas resueltas, aplicando la
     * regla "Sin Apuesta": las patas anuladas (push) se excluyen y la cuota
     * combinada se recalcula con las patas restantes.
     *
     * Patas con event_id=null quedan `pending` para siempre (selección libre,
     * no se genera desde el betslip normal) — limitación conocida, fase 2.
     */
    private function settleCombos(): int
    {
        $combos = Bet::where('bet_type', 'combo')
            ->where('status', 'pending')
            ->with('selections')
            ->get();

        $settled = 0;
        foreach ($combos as $combo) {
            $legs = $combo->selections;

            if ($legs->isEmpty() || $legs->contains(fn ($leg) => $leg->status === 'pending')) {
                continue;
            }

            if ($legs->contains(fn ($leg) => $leg->status === 'lost')) {
                $combo->status = 'lost';
                $combo->profit = -$combo->stake;
                $combo->effective_odds = $this->effectiveOdds($legs);
                $combo->save();
                $settled++;
                continue;
            }

            if ($legs->every(fn ($leg) => $leg->status === 'void')) {
                $combo->status = 'void';
                $combo->profit = 0;
                $combo->effective_odds = 1.0;
                $combo->save();
                $settled++;
                continue;
            }

            // Mezcla de won/void sin ninguna lost: "Sin Apuesta" — recalcula la
            // cuota excluyendo las patas anuladas y la combinada gana.
            $effectiveOdds = $this->effectiveOdds($legs);
            $combo->status = 'won';
            $combo->profit = round($combo->stake * ($effectiveOdds - 1), 2);
            $combo->effective_odds = $effectiveOdds;
            $combo->save();
            $settled++;
        }

        return $settled;
    }

    /** Producto de cuotas de las patas no anuladas (1.0 si no queda ninguna). */
    private function effectiveOdds(Collection $legs): float
    {
        $odds = $legs->where('status', '!=', 'void')->pluck('odds');
        if ($odds->isEmpty()) {
            return 1.0;
        }

        return round($odds->reduce(fn ($carry, $o) => $carry * $o, 1.0), 3);
    }

    /** ¿Ganó la selección? null si no sabemos liquidar ese mercado/línea todavía. */
    private function didWin(string $market, string $outcome, ?float $point, array $result): ?bool
    {
        $home = $result['home_score'] ?? null;
        $away = $result['away_score'] ?? null;
        if ($home === null || $away === null) {
            return null;
        }
        $winner = $result['winner'] ?? null;

        return match ($market) {
            'h2h' => $outcome === $winner,
            'btts' => $outcome === (($home > 0 && $away > 0) ? 'yes' : 'no'),
            'totals' => $point === null ? null : match (true) {
                ($home + $away) > $point => $outcome === 'over',
                ($home + $away) < $point => $outcome === 'under',
                default => null, // empate exacto con la línea: push, ver isPush()
            },
            'double_chance' => match ($outcome) {
                '1X' => in_array($winner, ['home', 'draw'], true),
                '12' => $winner !== 'draw',
                'X2' => in_array($winner, ['draw', 'away'], true),
                default => null,
            },
            default => null, // corners/cards: pendiente de soporte (fase 2)
        };
    }

    /** ¿La línea quedó exactamente igualada (push / "Sin Apuesta")? */
    private function isPush(string $market, ?float $point, array $result): bool
    {
        if ($market !== 'totals' || $point === null) {
            return false;
        }

        $home = $result['home_score'] ?? null;
        $away = $result['away_score'] ?? null;
        if ($home === null || $away === null) {
            return false;
        }

        return ($home + $away) == $point;
    }
}
