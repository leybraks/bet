<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('league_id')->constrained()->cascadeOnDelete();
            $table->string('external_id')->nullable();
            $table->foreignId('home_team_id')->constrained('teams')->cascadeOnDelete();
            $table->foreignId('away_team_id')->constrained('teams')->cascadeOnDelete();
            $table->timestamp('commence_time')->index();
            $table->string('status')->default('scheduled'); // scheduled | live | finished
            $table->jsonb('result')->nullable();             // {home_score, away_score, winner}
            $table->timestamps();

            $table->unique(['league_id', 'external_id']);
            $table->index(['status', 'commence_time']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
