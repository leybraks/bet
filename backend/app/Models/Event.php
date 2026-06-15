<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Event extends Model
{
    protected $fillable = [
        'league_id', 'external_id', 'home_team_id', 'away_team_id',
        'commence_time', 'status', 'result',
    ];

    protected $casts = [
        'commence_time' => 'datetime',
        'result' => 'array',
    ];

    public function league(): BelongsTo
    {
        return $this->belongsTo(League::class);
    }

    public function homeTeam(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'home_team_id');
    }

    public function awayTeam(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'away_team_id');
    }

    public function odds(): HasMany
    {
        return $this->hasMany(Odd::class);
    }

    public function prediction(): HasOne
    {
        return $this->hasOne(Prediction::class)->latestOfMany('generated_at');
    }

    public function valueSignals(): HasMany
    {
        return $this->hasMany(ValueSignal::class);
    }
}
