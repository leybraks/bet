<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Odd extends Model
{
    protected $table = 'odds';

    protected $fillable = [
        'event_id', 'bookmaker_id', 'market', 'outcome', 'price', 'point', 'captured_at',
    ];

    protected $casts = [
        'price' => 'float',
        'point' => 'float',
        'captured_at' => 'datetime',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function bookmaker(): BelongsTo
    {
        return $this->belongsTo(Bookmaker::class);
    }
}
