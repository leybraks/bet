<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BetSelection extends Model
{
    protected $fillable = [
        'bet_id', 'event_id', 'bookmaker_id', 'market', 'outcome', 'point', 'odds',
        'match_label', 'market_label', 'outcome_label', 'status', 'settled_at',
    ];

    protected $casts = [
        'point' => 'float',
        'odds' => 'float',
        'settled_at' => 'datetime',
    ];

    public function bet(): BelongsTo
    {
        return $this->belongsTo(Bet::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function bookmaker(): BelongsTo
    {
        return $this->belongsTo(Bookmaker::class);
    }
}
