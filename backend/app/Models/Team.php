<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Team extends Model
{
    protected $fillable = ['sport_id', 'external_id', 'name', 'logo_url'];

    public function sport(): BelongsTo
    {
        return $this->belongsTo(Sport::class);
    }
}
