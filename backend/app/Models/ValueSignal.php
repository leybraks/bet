<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ValueSignal extends Model
{
    protected $fillable = [
        'event_id', 'bookmaker_id', 'market', 'outcome', 'model_prob', 'implied_prob',
        'best_price', 'edge', 'confidence', 'kelly_fraction', 'kind', 'generated_at',
    ];

    protected $casts = [
        'model_prob' => 'float',
        'implied_prob' => 'float',
        'best_price' => 'float',
        'edge' => 'float',
        'kelly_fraction' => 'float',
        'generated_at' => 'datetime',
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
