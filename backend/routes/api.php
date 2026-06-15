<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\BankrollSettingController;
use App\Http\Controllers\BetController;
use App\Http\Controllers\BookmakerController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\FijasController;
use App\Http\Controllers\ValueBetController;
use Illuminate\Support\Facades\Route;

// --- Autenticación (público) ---
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// --- Catálogo de partidos (público) ---
Route::get('/events', [EventController::class, 'index']);
Route::get('/events/{id}', [EventController::class, 'show']);

// --- Picks con valor / por confianza (público) ---
Route::get('/value-bets', [ValueBetController::class, 'index']);

// --- Fijas: pronósticos más probables (público) ---
Route::get('/fijas', [FijasController::class, 'index']);

// --- Casas de apuestas (público) ---
Route::get('/bookmakers', [BookmakerController::class, 'index']);

// --- Requiere autenticación ---
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // Tracking de apuestas del usuario (datos privados, aislados por user_id)
    Route::get('/bets', [BetController::class, 'index']);
    Route::post('/bets', [BetController::class, 'store']);
    Route::patch('/bets/{bet}', [BetController::class, 'update']);
    Route::delete('/bets/{bet}', [BetController::class, 'destroy']);
    Route::get('/me/performance', [BetController::class, 'performance']);
    Route::get('/me/bankroll-settings', [BankrollSettingController::class, 'show']);
    Route::put('/me/bankroll-settings', [BankrollSettingController::class, 'update']);
});
