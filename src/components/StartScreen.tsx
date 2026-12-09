import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Library,
  Play,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import type { BotCount, BotSpeed } from '../hooks/useGameController.ts';
import { CardArtwork } from './CardArtwork.tsx';

interface StartScreenProps {
  botSpeed: BotSpeed;
  botCount: BotCount;
  onChangeBotSpeed: (speed: BotSpeed) => void;
  onChangeBotCount: (count: BotCount) => void;
  onStartGame: (playerName: string, botCount: BotCount) => void;
  onOpenCollection: () => void;
  onOpenRules: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  botSpeed,
  botCount,
  onChangeBotSpeed,
  onChangeBotCount,
  onStartGame,
  onOpenCollection,
  onOpenRules,
}) => {
  const [isPlayExpanded, setIsPlayExpanded] = useState(false);
  const [playerName, setPlayerName] = useState('Zorro Volador');

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    onStartGame(playerName, botCount);
  };

  return (
    <main className="wood-forest-surface flex min-h-dvh flex-col items-center justify-center px-4 py-6 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="w-full max-w-md space-y-5 rounded-3xl border border-[#9e6730]/55 bg-[#26180f]/92 p-5 shadow-2xl backdrop-blur-xs sm:p-6"
      >
        {/* Arte principal portada.png con animación flotante suave */}
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          className="mx-auto w-full max-w-[300px]"
        >
          <CardArtwork
            assetId="portada"
            alt="Portada de Murciélagos de la Fruta"
            className="aspect-[4/3] w-full"
          />
        </motion.div>

        <header className="space-y-1.5 text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/45 bg-[#1f3a24]/85 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-emerald-200 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Juego de Cartas por Turnos
          </p>
          <h1 className="font-display text-3xl font-bold text-[#f7dcb4] sm:text-4xl">
            Murciélagos de la Fruta
          </h1>
          <p className="text-xs leading-relaxed text-amber-100/80 sm:text-sm">
            Recolecta frutas del bosque, defiende tu licuadora y llega primero a{' '}
            <strong className="text-amber-300">3 puntos</strong> en bebidas.
          </p>
        </header>

        {/* 3 Botones táctiles principales (mínimo 48px de alto) */}
        <div className="space-y-3">
          {/* 1. JUGAR + Selector rápido 2 o 3 bots */}
          <div className="overflow-hidden rounded-2xl border border-amber-400/50 bg-[#322013]">
            <button
              id="btn-toggle-play-setup"
              type="button"
              onClick={() => setIsPlayExpanded((prev) => !prev)}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 bg-gradient-to-r from-amber-500 to-amber-400 px-5 text-base font-extrabold text-stone-950 shadow-md transition hover:brightness-105 active:scale-[0.99]"
            >
              <span className="flex items-center gap-2.5">
                <Play className="h-5 w-5 fill-stone-950" />
                Jugar
              </span>
              <span className="flex items-center gap-1.5 text-xs font-bold text-stone-900/85">
                {botCount} Bots
                {isPlayExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </button>

            <AnimatePresence initial={false}>
              {isPlayExpanded && (
                <motion.form
                  key="play-setup-drawer"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: 'easeInOut' }}
                  onSubmit={handleStart}
                  className="overflow-hidden"
                >
                  <div className="space-y-3.5 p-4">
                    {/* Selector 2 o 3 bots */}
                    <div>
                      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#f7dcb4]">
                        <Users className="h-3.5 w-3.5 text-amber-300" />
                        Rivales en la mesa
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {([2, 3] as const).map((count) => {
                          const selected = botCount === count;
                          return (
                            <button
                              key={count}
                              id={`btn-bots-${count}`}
                              type="button"
                              onClick={() => onChangeBotCount(count)}
                              className={`min-h-[48px] rounded-xl border px-3 text-xs font-bold transition ${
                                selected
                                  ? 'border-amber-400 bg-[#1f3a24] text-amber-200 shadow-inner'
                                  : 'border-[#9e6730]/40 bg-[#23150c] text-[#f7dcb4]/75 hover:border-amber-500/50'
                              }`}
                            >
                              {count} Bots ({count + 1} jugadores)
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Velocidad */}
                    <div>
                      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#f7dcb4]">
                        <Zap className="h-3.5 w-3.5 text-amber-300" />
                        Ritmo de los Bots
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          id="btn-speed-normal"
                          type="button"
                          onClick={() => onChangeBotSpeed('normal')}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                            botSpeed === 'normal'
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-[#9e6730]/35 bg-[#23150c] text-[#f7dcb4]/75'
                          }`}
                        >
                          Normal (900ms)
                        </button>
                        <button
                          id="btn-speed-fast"
                          type="button"
                          onClick={() => onChangeBotSpeed('fast')}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                            botSpeed === 'fast'
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-[#9e6730]/35 bg-[#23150c] text-[#f7dcb4]/75'
                          }`}
                        >
                          Rápido (350ms)
                        </button>
                      </div>
                    </div>

                    {/* Nombre */}
                    <div>
                      <label
                        htmlFor="input-player-name"
                        className="mb-1 block text-xs font-bold text-[#f7dcb4]"
                      >
                        Tu nombre
                      </label>
                      <input
                        id="input-player-name"
                        type="text"
                        maxLength={22}
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="Ej. Zorro Volador"
                        className="min-h-[44px] w-full rounded-xl border border-[#9e6730]/45 bg-[#1c110a] px-3.5 text-sm text-[#f7dcb4] placeholder:text-amber-200/35 focus:border-amber-400 focus:outline-none"
                      />
                    </div>

                    <button
                      id="btn-start-game"
                      type="submit"
                      className="min-h-[50px] w-full rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white shadow-lg transition hover:bg-emerald-500 active:scale-[0.98]"
                    >
                      ¡Iniciar Partida vs {botCount} Bots!
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          {/* 2. COLECCIÓN DE CARTAS */}
          <button
            id="btn-open-collection"
            type="button"
            onClick={onOpenCollection}
            className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-[#9e6730]/55 bg-[#342114] px-5 text-sm font-bold text-[#f7dcb4] shadow-md transition hover:border-amber-400/70 hover:bg-[#3f2919] active:scale-[0.99]"
          >
            <span className="flex items-center gap-2.5">
              <Library className="h-5 w-5 text-amber-300" />
              Colección de Cartas
            </span>
            <span className="rounded-lg bg-[#22150c] px-2.5 py-1 font-mono text-[11px] text-amber-300">
              41 cartas
            </span>
          </button>

          {/* 3. CÓMO JUGAR */}
          <button
            id="btn-open-rules-start"
            type="button"
            onClick={onOpenRules}
            className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-emerald-700/50 bg-[#1f3a24] px-5 text-sm font-bold text-emerald-100 shadow-md transition hover:border-emerald-500/70 hover:bg-[#27492d] active:scale-[0.99]"
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="h-5 w-5 text-emerald-300" />
              Cómo Jugar
            </span>
            <span className="rounded-lg bg-[#142718] px-2.5 py-1 text-[11px] text-emerald-200/90">
              Reglas y Recetas
            </span>
          </button>
        </div>
      </motion.div>
    </main>
  );
};
