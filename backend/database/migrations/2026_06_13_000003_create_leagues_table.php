<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('leagues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sport_id')->constrained()->cascadeOnDelete();
            $table->string('external_id')->nullable();  // id en la API de origen
            $table->string('name');
            $table->string('country')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();

            $table->unique(['sport_id', 'external_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leagues');
    }
};
