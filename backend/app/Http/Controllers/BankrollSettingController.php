<?php

namespace App\Http\Controllers;

use App\Models\BankrollSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BankrollSettingController extends Controller
{
    /** Configuración de banca del usuario (se crea con valores en 0 si no existe). */
    public function show(Request $request): JsonResponse
    {
        $settings = BankrollSetting::firstOrCreate(
            ['user_id' => $request->user()->id],
            ['initial_bankroll' => 0, 'safety_cushion' => 0],
        );

        return response()->json(['data' => $this->transform($settings)]);
    }

    /** Actualiza la banca inicial y el colchón de seguridad del usuario. */
    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'initial_bankroll' => ['required', 'numeric', 'min:0'],
            'safety_cushion' => ['required', 'numeric', 'min:0'],
        ]);

        $settings = BankrollSetting::updateOrCreate(
            ['user_id' => $request->user()->id],
            $data,
        );

        return response()->json(['data' => $this->transform($settings)]);
    }

    private function transform(BankrollSetting $s): array
    {
        return [
            'initial_bankroll' => $s->initial_bankroll,
            'safety_cushion' => $s->safety_cushion,
        ];
    }
}
