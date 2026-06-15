<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('predictions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('market')->default('h2h');
            $table->string('model_version')->default('v0');
            // Probabilidades calibradas: {home, draw, away, over_2_5, ...}
            $table->jsonb('probabilities');
            $table->decimal('expected_home_goals', 6, 3)->nullable();
            $table->decimal('expected_away_goals', 6, 3)->nullable();
            $table->timestamp('generated_at')->index();
            $table->timestamps();

            // Una predicción vigente por evento+mercado+versión
            $table->unique(['event_id', 'market', 'model_version']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('predictions');
    }
};
