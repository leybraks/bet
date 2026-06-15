<?php

namespace App\Http\Controllers;

use App\Models\Bookmaker;
use Illuminate\Http\JsonResponse;

class BookmakerController extends Controller
{
    /** Lista de casas de apuestas disponibles (para el selector de casa preferida). */
    public function index(): JsonResponse
    {
        $bookmakers = Bookmaker::orderBy('name')->get(['id', 'key', 'name', 'region']);

        return response()->json(['data' => $bookmakers]);
    }
}
