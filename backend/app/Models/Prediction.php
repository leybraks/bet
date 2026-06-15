<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Prediction extends Model
{
    protected $fillable = [
        'event_id', 'market', 'model_version', 'probabilities',
        'expected_home_goals', 'expected_away_goals', 'generated_at',
    ];

    protected $casts = [
        'probabilities' => 'array',
        'expected_home_goals' => 'float',
        'expected_away_goals' => 'float',
        'generated_at' => 'datetime',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
