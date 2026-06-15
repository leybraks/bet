<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bets', function (Blueprint $table) {
            $table->string('bet_type')->default('simple')->after('user_id'); // simple | combo
            $table->text('notes')->nullable()->after('placed_at'); // Notas de contexto
            $table->decimal('cashout_amount', 12, 2)->nullable()->after('notes');
            $table->decimal('effective_odds', 8, 3)->nullable()->after('cashout_amount'); // cuota recalculada (regla "Sin Apuesta")

            $table->index(['user_id', 'bet_type']);
        });
    }

    public function down(): void
    {
        Schema::table('bets', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'bet_type']);
            $table->dropColumn(['bet_type', 'notes', 'cashout_amount', 'effective_odds']);
        });
    }
};
