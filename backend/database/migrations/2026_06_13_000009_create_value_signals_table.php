<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('value_signals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('bookmaker_id')->constrained()->cascadeOnDelete();
            $table->string('market')->default('h2h');
            $table->string('outcome');
            $table->decimal('model_prob', 6, 4);
            $table->decimal('implied_prob', 6, 4);
            $table->decimal('best_price', 8, 3);
            $table->decimal('edge', 7, 4);               // +EV por unidad apostada
            $table->string('confidence');                // alta | media | baja
            $table->decimal('kelly_fraction', 6, 4)->default(0);
            $table->string('kind')->default('value');    // value | arb
            $table->timestamp('generated_at')->index();
            $table->timestamps();

            $table->index(['event_id', 'kind', 'confidence']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('value_signals');
    }
};
