<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bet_selections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('bookmaker_id')->nullable()->constrained()->nullOnDelete();
            $table->string('market');
            $table->string('outcome');
            $table->decimal('point', 8, 2)->nullable();
            $table->decimal('odds', 8, 3);
            $table->string('match_label');
            $table->string('market_label')->nullable();
            $table->string('outcome_label');
            $table->string('status')->default('pending'); // pending | won | lost | void
            $table->timestamp('settled_at')->nullable();
            $table->timestamps();

            $table->index('bet_id');
            $table->index(['event_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bet_selections');
    }
};
