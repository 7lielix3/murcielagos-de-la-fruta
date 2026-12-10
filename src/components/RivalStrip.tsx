import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CupSoda, Pause, Zap } from 'lucide-react';
import {
  DRINK_RECIPES,
  FRUIT_NAMES,
  OBJECT_CARD_META,
  POINTS_TO_WIN,
} from '../engine/constants.ts';
import { getBlindCardCount, getPlayerPoints } from '../engine/gameEngine.ts';
import type { GameState, PlayerState } from '../engine/types.ts';
import type { BotSpeechBubbleData } from '../hooks/useBotChatter.ts';
import { BatAvatar, getPlayerBatExpression } from './BatAvatar.tsx';
import { CardArtwork } from './CardArtwork.tsx';
import { isPlayerDangerClose } from './GameImpactOverlay.tsx';

interface RivalStripProps {
  state: GameState;
  bots: PlayerState[];
  activePlayerId: string;
  expectedActorId: string | null;
  shakenPlayerId?: string | null;
  botBubbles?: Record<string, BotSpeechBubbleData>;
}

export const RivalStrip: React.FC<RivalStripProps> = ({
  state,
  bots,
  activePlayerId,
  expectedActorId,
  shakenPlayerId = null,
  botBubbles = {},
}) => {
  return (
    <section
      aria-label="Cápsulas de los Bots Rivales"
      className="pointer-events-none flex w-full items-start justify-between gap-2 px-2.5 pt-1.5 sm:px-4"
    >
      {bots.map((bot) => {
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
        const speechBubble = botBubbles[bot.id];

        return (
          <div key={bot.id} className="relative flex flex-col items-start">
            <article
              id={`rival-panel-${bot.id}`}
              className={`pointer-events-auto w-[166px] max-w-[46vw] rounded-2xl border bg-black/55 px-2 py-1.5 shadow-lg backdrop-blur-sm transition sm:w-[205px] ${
                isShaken ? 'animate-impact-shake' : ''
              } ${
                isTurn || isResponding
                  ? 'border-amber-400/85 ring-1 ring-amber-400/40'
                  : 'border-[#9e6730]/40'
              }`}
            >
            {/* Fila superior: Avatar + Nombre + Puntos + Ícono Licuadora */}
            <div className="flex items-center gap-1.5">
              <BatAvatar
                expression={batExpression}
                size="sm"
                dangerPulse={isDanger}
                alt={bot.name}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h2 className="truncate text-[11px] font-bold text-[#f7dcb4] sm:text-xs">
                    {bot.name.replace(/\s*\(Bot \d\)/i, '')}
                  </h2>
                  <span className="shrink-0 rounded-md bg-amber-500/25 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-amber-300">
                    {pts}/{POINTS_TO_WIN}
                  </span>
                </div>

                {/* Estado compacto de licuadora + mano + efectos */}
                <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                  <span
                    title={
                      job
                        ? `${DRINK_RECIPES[job.drink].name} (${job.turnsRemaining}t)`
                        : bot.blender.isBlockedFromStarting
                          ? 'Licuadora bloqueada'
                          : 'Licuadora libre'
                    }
                    className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono font-bold ${
                      isDanger
                        ? 'border border-rose-500 bg-rose-950/80 text-rose-200 animate-pulse'
                        : job
                          ? bot.blender.isPaused
                            ? 'bg-sky-500/25 text-sky-200'
                            : 'bg-amber-500/25 text-amber-200'
                          : bot.blender.isBlockedFromStarting
                            ? 'bg-sky-900/60 text-sky-300'
                            : 'bg-white/10 text-stone-300'
                    }`}
                  >
                    {bot.blender.isPaused ? (
                      <Pause className="h-2.5 w-2.5" />
                    ) : bot.blender.isBlockedFromStarting ? (
                      <Zap className="h-2.5 w-2.5" />
                    ) : (
                      <CupSoda className="h-2.5 w-2.5" />
                    )}
                    <span>{job ? `${job.turnsRemaining}t` : '—'}</span>
                  </span>

                  <span
                    title={`Cartas en mano: ${bot.hand.length}`}
                    className="rounded bg-white/10 px-1 py-0.5 font-mono text-[9px] text-stone-200"
                  >
                    🃏{bot.hand.length}
                  </span>

                  {bot.hasPesticide && <span title="Pesticida">🛡️</span>}
                  {bot.hasThirst && <span title="Sed">🥵</span>}
                  {bot.skipNextTurn && <span title="Vampiro">🧛</span>}
                  {blindCount > 0 && <span title={`Ciego (${blindCount})`}>🐀</span>}
                </div>
              </div>
            </div>

            {/* Miniaturas pequeñas de sus frutas visibles */}
            {bot.tableFruits.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
                {bot.tableFruits.map((fruit) => (
                  <div
                    key={fruit.instanceId}
                    title={FRUIT_NAMES[fruit.type]}
                    className="h-7 w-5 shrink-0"
                  >
                    <CardArtwork assetId={fruit.type} className="h-full w-full" compact />
                  </div>
                ))}
              </div>
            )}

            {/* Cartas espiadas con Ecolocalización (volteo 3D) */}
            {spiedCards.length > 0 && (
              <div
                className="mt-1 flex flex-wrap gap-1 border-t border-sky-500/25 pt-1 text-[9px] text-sky-200"
                style={{ perspective: '600px' }}
              >
                {spiedCards.map((c) => (
                  <motion.span
                    key={c.instanceId}
                    initial={{ rotateY: 180, opacity: 0.4 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    transition={{ duration: 0.5 }}
                    className="inline-flex items-center gap-0.5 rounded bg-sky-950/75 px-1 py-0.5"
                  >
                    📡{OBJECT_CARD_META[c.type].name}
                  </motion.span>
                ))}
              </div>
            )}
            </article>

            {/* Globo de diálogo estilo cómic (2.5s) */}
            <AnimatePresence>
              {speechBubble && (
                <motion.div
                  key={speechBubble.id}
                  initial={{ opacity: 0, scale: 0.72, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.8, y: -4 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  className="pointer-events-none relative mt-1.5 max-w-[175px] rounded-2xl border-2 border-[#1a110a] bg-[#fff8eb] px-2.5 py-1.5 text-[11px] font-extrabold leading-tight text-[#1a110a] shadow-lg sm:max-w-[210px]"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-5 h-2.5 w-2.5 rotate-45 border-l-2 border-t-2 border-[#1a110a] bg-[#fff8eb]"
                  />
                  {speechBubble.text}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </section>
  );
};
