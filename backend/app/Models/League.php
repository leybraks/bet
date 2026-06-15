<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class League extends Model
{
    protected $fillable = ['sport_id', 'external_id', 'name', 'country', 'active'];

    protected $casts = ['active' => 'boolean'];

    public function sport(): BelongsTo
    {
        return $this->belongsTo(Sport::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }
}
