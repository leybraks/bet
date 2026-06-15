<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BankrollSetting extends Model
{
    protected $table = 'bankroll_settings';

    protected $fillable = [
        'user_id', 'initial_bankroll', 'safety_cushion',
    ];

    protected $casts = [
        'initial_bankroll' => 'float',
        'safety_cushion' => 'float',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
