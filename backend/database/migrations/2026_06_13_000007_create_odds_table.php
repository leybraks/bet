<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('odds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('bookmaker_id')->constrained()->cascadeOnDelete();
            $table->string('market');     // h2h (1x2), totals, spreads
            $table->string('outcome');    // home | draw | away | over | under...
            $table->decimal('price', 8, 3);  // cuota decimal
            $table->decimal('point', 8, 2)->nullable(); // línea (ej. 2.5 en totals)
            $table->timestamp('captured_at')->index();
            $table->timestamps();

            // Histórico: una fila por captura. Índices para "mejor precio" y joins.
            $table->index(['event_id', 'market', 'outcome']);
            $table->index(['event_id', 'bookmaker_id', 'market']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('odds');
    }
};
