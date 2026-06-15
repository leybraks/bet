<?php

namespace App\Console\Commands;

use App\Models\Bet;
use App\Models\Event;
use Illuminate\Console\Command;

class SettleBets extends Command
{
    protected $signature = 'bets:settle';
    protected $description = 'Liquida las apuestas pendientes cuyos partidos ya terminaron';

    public function handle(): int
    {
        $finished = Event::where('status', 'finished')->whereNotNull('result')->pluck('result', 'id');

        $pending = Bet::where('status', 'pending')
            ->whereIn('event_id', $finished->keys())
            ->get();

        $settled = 0;
        foreach ($pending as $bet) {
            $result = $finished[$bet->event_id];
            $won = $this->didWin($bet, $result);
            if ($won === null) {
                continue; // mercado que no sabemos liquidar todavía (ej. totals sin línea)
            }

            $bet->status = $won ? 'won' : 'lost';
            $bet->profit = $won ? round($bet->stake * ($bet->odds_taken - 1), 2) : -$bet->stake;
            $bet->save();
            $settled++;
        }

        $this->info("Apuestas liquidadas: {$settled}");
        return self::SUCCESS;
    }

    /** ¿Ganó la apuesta? null si no sabemos liquidar ese mercado. */
    private function didWin(Bet $bet, array $result): ?bool
    {
        $home = $result['home_score'] ?? null;
        $away = $result['away_score'] ?? null;
        if ($home === null || $away === null) {
            return null;
        }

        return match ($bet->market) {
            'h2h' => $bet->outcome === ($result['winner'] ?? null),
            'btts' => $bet->outcome === (($home > 0 && $away > 0) ? 'yes' : 'no'),
            default => null, // totals/corners/cards/combo: pendiente de soporte
        };
    }
}
