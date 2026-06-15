<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('teams', function (Blueprint $table) {
            // Rating Elo del equipo. Lo actualiza el servicio ML tras cada partido;
            // base del cálculo de goles esperados cuando aún no hay histórico rico.
            $table->integer('elo')->default(1500)->after('name');
        });
    }

    public function down(): void
    {
        Schema::table('teams', function (Blueprint $table) {
            $table->dropColumn('elo');
        });
    }
};
