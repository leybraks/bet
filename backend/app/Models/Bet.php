<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Bet extends Model
{
    protected $fillable = [
        'user_id', 'event_id', 'bookmaker_id', 'market', 'outcome',
        'stake', 'odds_taken', 'status', 'profit', 'placed_at',
    ];

    protected $casts = [
        'stake' => 'float',
        'odds_taken' => 'float',
        'profit' => 'float',
        'placed_at' => 'datetime',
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
}
