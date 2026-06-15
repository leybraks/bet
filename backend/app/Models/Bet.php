<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Bet extends Model
{
    protected $fillable = [
        'user_id', 'event_id', 'bookmaker_id', 'market', 'outcome',
        'stake', 'odds_taken', 'status', 'profit', 'placed_at',
        'bet_type', 'notes', 'cashout_amount', 'effective_odds',
    ];

    protected $casts = [
        'stake' => 'float',
        'odds_taken' => 'float',
        'profit' => 'float',
        'placed_at' => 'datetime',
        'cashout_amount' => 'float',
        'effective_odds' => 'float',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function bookmaker(): BelongsTo
    {
        return $this->belongsTo(Bookmaker::class);
    }

    public function selections(): HasMany
    {
        return $this->hasMany(BetSelection::class);
    }
}
