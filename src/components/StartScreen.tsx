import React, { useState } from 'react';
import type { BotSpeed } from '../hooks/useGameController.ts';
import { CardArtwork } from './CardArtwork.tsx';

interface StartScreenProps {
  botSpeed: BotSpeed;
  onChangeBotSpeed: (speed: BotSpeed) => void;
  onStartGame: (playerName: string) => void;
  onOpenRules: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  botSpeed,
  onChangeBotSpeed,
  onStartGame,
  onOpenRules,
}) => {
  const [playerName, setPlayerName] = useState('Zorro Volador');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartGame(playerName);
  };

  return (
    <main className="canopy-surface flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-emerald-900/70 bg-[#0d1a15]/95 p-6 card-elevated">
        <div className="overflow-hidden rounded-xl border border-amber-500/25 bg-[#08100d]">
          <CardArtwork
            assetId="portada"
            alt="Portada de Murciélagos de la Fruta"
            className="aspect-[16/9] w-full"
          />
        </div>

        <header className="space-y-2 text-center">
          <p className="font-mono text-xs font-semibold tracking-wider text-emerald-400 uppercase">
            Beta • 1 Jugador vs 2 Bots
          </p>
          <h1 className="font-display text-3xl font-bold text-amber-300 sm:text-4xl">
            Murciélagos de la Fruta
          </h1>
          <p className="text-sm leading-relaxed text-stone-300">
            Recolecta frutas del árbol mágico, protege tu licuadora de sabotajes nocturnos y sé el primero en preparar <strong>3 puntos</strong> en bebidas.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="input-player-name"
              className="mb-1.5 block text-xs font-semibold text-emerald-200"
            >
              Tu nombre en la mesa
            </label>
            <input
              id="input-player-name"
              type="text"
              maxLength={22}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Ej. Zorro Volador"
              className="w-full rounded-xl border border-emerald-800/80 bg-[#08100d] px-3.5 py-2.5 text-sm text-stone-100 placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-emerald-200">
              Velocidad de turno de los Bots
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-speed-normal"
                type="button"
                onClick={() => onChangeBotSpeed('normal')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  botSpeed === 'normal'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-900 bg-[#08100d] text-stone-300 hover:border-emerald-700'
                }`}
              >
                Normal ( Táctico )
              </button>
              <button
                id="btn-speed-fast"
                type="button"
                onClick={() => onChangeBotSpeed('fast')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  botSpeed === 'fast'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-900 bg-[#08100d] text-stone-300 hover:border-emerald-700'
                }`}
              >
                Rápido ( Ágil )
              </button>
            </div>
          </div>

          <button
            id="btn-start-game"
            type="submit"
            className="w-full rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-bold text-stone-950 shadow-lg transition hover:bg-amber-400 active:scale-[0.99]"
          >
            Iniciar Partida
          </button>
        </form>

        <div className="flex items-center justify-between border-t border-emerald-900/60 pt-4 text-xs text-stone-400">
          <span>40 Frutas • 60 Objetos • 8 Mega</span>
          <button
            id="btn-open-rules-start"
            type="button"
            onClick={onOpenRules}
            className="font-semibold text-amber-300 underline-offset-4 hover:underline"
          >
            Ver Recetario y Cartas
          </button>
        </div>
      </div>
    </main>
  );
};
