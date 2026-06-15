<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('bookmaker_id')->nullable()->constrained()->nullOnDelete();
            $table->string('market')->default('h2h');
            $table->string('outcome');
            $table->decimal('stake', 12, 2);       // monto apostado
            $table->decimal('odds_taken', 8, 3);   // cuota a la que apostó
            $table->string('status')->default('pending'); // pending | won | lost | void
            $table->decimal('profit', 12, 2)->default(0); // ganancia/pérdida resuelta
            $table->timestamp('placed_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bets');
    }
};
