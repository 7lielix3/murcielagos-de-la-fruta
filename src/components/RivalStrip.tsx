import React from 'react';
import { motion } from 'framer-motion';
import {
  DRINK_RECIPES,
  FRUIT_NAMES,
  OBJECT_CARD_META,
  POINTS_TO_WIN,
} from '../engine/constants.ts';
import { getBlindCardCount, getPlayerPoints } from '../engine/gameEngine.ts';
import type { GameState, PlayerState } from '../engine/types.ts';
import { BatAvatar, getPlayerBatExpression } from './BatAvatar.tsx';
import { CardArtwork } from './CardArtwork.tsx';
import { isPlayerDangerClose } from './GameImpactOverlay.tsx';

interface RivalStripProps {
  state: GameState;
  bots: PlayerState[];
  activePlayerId: string;
  expectedActorId: string | null;
  shakenPlayerId?: string | null;
}

export const RivalStrip: React.FC<RivalStripProps> = ({
  state,
  bots,
  activePlayerId,
  expectedActorId,
  shakenPlayerId = null,
}) => {
  return (
    <section
      aria-label="Mesa de los Bots Rivales"
      className={`grid gap-2 px-2.5 pt-2 sm:gap-3 sm:px-4 ${
        bots.length >= 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
      }`}
    >
      {bots.map((bot, idx) => {
        const pts = getPlayerPoints(bot);
        const isTurn = activePlayerId === bot.id;
        const isResponding = expectedActorId === bot.id;
        const blindCount = getBlindCardCount(bot);
        const job = bot.blender.inProgress;
        const spiedCards = bot.hand.filter((c) =>
          c.knownToPlayerIds.includes('human'),
        );
        const batExpression = getPlayerBatExpression(bot, state);
        const isDanger = isPlayerDangerClose(bot) && !state.winnerId;
        const isShaken = shakenPlayerId === bot.id;

        return (
          <article
            key={bot.id}
            id={`rival-panel-${bot.id}`}
            className={`rounded-xl border p-2.5 transition ${
              bots.length === 3 && idx === 2 ? 'col-span-2 sm:col-span-1' : ''
            } ${isShaken ? 'animate-impact-shake' : ''} ${
              isTurn || isResponding
                ? 'border-amber-400/80 bg-[#152a21]/82 backdrop-blur-xs shadow-md'
                : 'border-emerald-900/70 bg-[#0e1c16]/78 backdrop-blur-xs'
            }`}
          >
            {/* Cabecera Avatar + Nombre + Puntos */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-2">
                <BatAvatar
                  expression={batExpression}
                  size="sm"
                  dangerPulse={isDanger}
                  alt={bot.name}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span
                      className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                        isTurn || isResponding ? 'bg-amber-400 animate-pulse' : 'bg-emerald-700'
                      }`}
                    />
                    <h2 className="truncate text-xs font-bold text-stone-100 sm:text-sm">
                      {bot.name}
                    </h2>
                  </div>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-500/20 px-1.5 py-0.5 font-mono text-xs font-bold text-amber-300">
                {pts}/{POINTS_TO_WIN}
              </span>
            </div>

            {/* Estados activos del Bot */}
            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-semibold">
              {bot.hasPesticide && (
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300">
                  🛡️ Pesticida
                </span>
              )}
              {bot.hasThirst && (
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">
                  🥵 Sed
                </span>
              )}
              {bot.skipNextTurn && (
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">
                  🧛 Pierde turno
                </span>
              )}
              {blindCount > 0 && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">
                  🐀 Ciego ({blindCount})
                </span>
              )}
              {bot.pendingBonusFruits > 0 && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                  +{bot.pendingBonusFruits} fruta(s)
                </span>
              )}
            </div>

            {/* Licuadora + Mano oculta */}
            <div
              className={`mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#09130f] px-2 py-1.5 text-[11px] ${
                isDanger
                  ? 'border border-rose-500 ring-2 ring-rose-500/65 animate-pulse'
                  : ''
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <CardArtwork assetId="licuadora" className="h-7 w-5 shrink-0" compact />
                {job ? (
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-amber-200">
                      {DRINK_RECIPES[job.drink].name}
                    </p>
                    <p className="font-mono text-[10px] text-emerald-300">
                      {bot.blender.isPaused
                        ? `⏸ Pausada (${job.turnsRemaining}t)`
                        : `⏳ ${job.turnsRemaining} turno(s)`}
                    </p>
                  </div>
                ) : (
                  <span className="text-stone-400">
                    {bot.blender.isBlockedFromStarting ? '⚡ Bloqueada' : 'Licuadora libre'}
                  </span>
                )}
              </div>

              <div
                className="flex shrink-0 items-center gap-1"
                title={`Objetos en mano: ${bot.hand.length}`}
              >
                <CardArtwork assetId="dorso_objeto" className="h-6 w-4" compact />
                <span className="font-mono text-xs font-bold text-stone-200">
                  {bot.hand.length}
                </span>
              </div>
            </div>

            {/* Si espiaste cartas con Ecolocalización (volteo 3D) */}
            {spiedCards.length > 0 && (
              <div className="mt-1.5 rounded-md border border-sky-500/35 bg-sky-950/35 px-1.5 py-1.5 text-[10px] text-sky-200">
                <div className="mb-1 font-semibold">📡 Espiado (Ecolocalización):</div>
                <div className="flex flex-wrap gap-1.5" style={{ perspective: '600px' }}>
                  {spiedCards.map((c) => (
                    <motion.div
                      key={c.instanceId}
                      initial={{ rotateY: 180, opacity: 0.4, scale: 0.85 }}
                      animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-center gap-1 rounded border border-sky-400/40 bg-[#0d1f29] px-1.5 py-0.5"
                    >
                      <CardArtwork assetId={c.type} className="h-6 w-4 shrink-0" compact />
                      <span className="font-semibold text-sky-100">
                        {OBJECT_CARD_META[c.type].name}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Frutas visibles en su mesa */}
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] text-stone-400">
                <span>Frutas ({bot.tableFruits.length})</span>
                {bot.completedDrinks.length > 0 && (
                  <span className="text-amber-300">
                    🍹 {bot.completedDrinks.map((d) => DRINK_RECIPES[d.type].name).join(', ')}
                  </span>
                )}
              </div>
              <div className="mt-1 flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {bot.tableFruits.length === 0 ? (
                  <span className="text-[11px] italic text-stone-500">Sin frutas</span>
                ) : (
                  bot.tableFruits.map((fruit) => (
                    <div
                      key={fruit.instanceId}
                      title={FRUIT_NAMES[fruit.type]}
                      className="relative h-10 w-7 shrink-0 rounded border border-emerald-800/70"
                    >
                      <CardArtwork assetId={fruit.type} className="h-full w-full" compact />
                    </div>
                  ))
                )}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
};
