import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CupSoda, Pause, Smile, Zap } from 'lucide-react';
import {
  DRINK_RECIPES,
  FRUIT_NAMES,
  POINTS_TO_WIN,
} from '../engine/constants.ts';
import { getBlindCardCount, getPlayerPoints } from '../engine/gameEngine.ts';
import { findAvailableRecipesForPlayer } from '../engine/recipes.ts';
import type { GameState, JuiceDrawReward, PlayerState } from '../engine/types.ts';
import type { HumanReactionBubbleData } from '../hooks/useBotChatter.ts';
import { PLAYER_REACTIONS, type PlayerReactionId } from '../utils/botChatter.ts';
import { BatAvatar, getPlayerBatExpression } from './BatAvatar.tsx';
import { CardArtwork } from './CardArtwork.tsx';
import { isPlayerDangerClose } from './GameImpactOverlay.tsx';

interface PlayerTableZoneProps {
  state: GameState;
  player: PlayerState;
  isHumanMainTurn: boolean;
  isShaken?: boolean;
  humanReaction?: HumanReactionBubbleData | null;
  onSendReaction?: (reactionId: PlayerReactionId) => void;
  onOpenBlenderSheet: () => void;
  onDrinkJuice: (drinkInstanceId: string, reward: JuiceDrawReward) => void;
}

export const PlayerTableZone: React.FC<PlayerTableZoneProps> = ({
  state,
  player,
  isHumanMainTurn,
  isShaken = false,
  humanReaction = null,
  onSendReaction,
  onOpenBlenderSheet,
  onDrinkJuice,
}) => {
  const [juiceModalId, setJuiceModalId] = useState<string | null>(null);
  const [isReactionPickerOpen, setIsReactionPickerOpen] = useState(false);
  const points = getPlayerPoints(player);
  const blindCount = getBlindCardCount(player);
  const job = player.blender.inProgress;
  const availableRecipes = findAvailableRecipesForPlayer(player);
  const canStartBlender =
    isHumanMainTurn &&
    job === null &&
    !player.blender.isBlockedFromStarting &&
    availableRecipes.length > 0;
  const batExpression = getPlayerBatExpression(player, state);
  const isDanger = isPlayerDangerClose(player) && !state.winnerId;

  return (
    <>
      {/* Widget compacto flotante en esquina inferior izquierda */}
      <section
        aria-label="Tu estado, frutas y licuadora"
        className={`pointer-events-auto relative w-[218px] max-w-[64vw] rounded-2xl border bg-black/60 p-2.5 shadow-xl backdrop-blur-sm transition sm:w-[260px] ${
          isShaken ? 'animate-impact-shake' : ''
        } ${
          isHumanMainTurn
            ? 'border-amber-400/75 ring-1 ring-amber-400/35'
            : 'border-[#9e6730]/45'
        }`}
      >
        {/* Reacción flotante con rebote sobre tu avatar */}
        <AnimatePresence>
          {humanReaction && (
            <motion.div
              key={humanReaction.id}
              initial={{ opacity: 0, y: 12, scale: 0.4 }}
              animate={{ opacity: 1, y: [-2, -22, -16], scale: [0.6, 1.25, 1] }}
              exit={{ opacity: 0, y: -32, scale: 0.7 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="pointer-events-none absolute -top-11 left-2 z-30 flex items-center gap-1 rounded-2xl border-2 border-[#1a110a] bg-[#fff8eb] px-2.5 py-1 shadow-xl"
            >
              <span className="text-xl leading-none">{humanReaction.emoji}</span>
              <span className="text-[10px] font-extrabold text-[#1a110a]">
                {humanReaction.label}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Menú desplegable de 6 reacciones rápidas caricatura */}
        <AnimatePresence>
          {isReactionPickerOpen && onSendReaction && (
            <motion.div
              key="reaction-picker"
              initial={{ opacity: 0, scale: 0.85, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 6 }}
              transition={{ duration: 0.16 }}
              className="absolute -top-14 left-0 z-30 flex items-center gap-1 rounded-2xl border-2 border-[#1a110a] bg-[#fff8eb] p-1.5 shadow-2xl"
              role="menu"
              aria-label="Reacciones rápidas"
            >
              {PLAYER_REACTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    onSendReaction(item.id);
                    setIsReactionPickerOpen(false);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-lg transition hover:scale-115 hover:bg-amber-200/80 active:scale-95"
                >
                  {item.emoji}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Fila superior: Avatar + Botón carita + Nombre + Puntos + Estados */}
        <div className="flex items-center gap-2">
          <div className="relative shrink-0">
            <BatAvatar
              expression={batExpression}
              size="sm"
              dangerPulse={isDanger}
              alt={player.name}
            />
            {onSendReaction && (
              <button
                id="btn-toggle-reactions"
                type="button"
                onClick={() => setIsReactionPickerOpen((prev) => !prev)}
                aria-label="Enviar reacción rápida"
                title="Reacciones rápidas"
                className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#1a110a] shadow transition hover:scale-110 ${
                  isReactionPickerOpen
                    ? 'bg-amber-400 text-[#1a110a]'
                    : 'bg-[#fff8eb] text-[#1a110a]'
                }`}
              >
                <Smile className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <h2 className="truncate font-display text-xs font-bold text-[#f7dcb4] sm:text-sm">
                {player.name}
              </h2>
              <span className="shrink-0 rounded-md bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-stone-950">
                {points}/{POINTS_TO_WIN}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
              {player.hasPesticide && <span title="Pesticida activo">🛡️</span>}
              {player.hasThirst && <span title="Sed activa">🥵</span>}
              {player.skipNextTurn && <span title="Pierdes próximo turno">🧛</span>}
              {blindCount > 0 && (
                <span className="rounded bg-amber-500/20 px-1 text-amber-200">
                  🐀{blindCount}
                </span>
              )}
              {player.pendingBonusFruits > 0 && (
                <span className="rounded bg-emerald-500/25 px-1 text-emerald-200">
                  🌱+{player.pendingBonusFruits}
                </span>
              )}
              {/* Bebidas terminadas compactas (Jugo clickable) */}
              {player.completedDrinks.map((drink) => {
                const isJuice = drink.type === 'jugo';
                return (
                  <button
                    key={drink.instanceId}
                    type="button"
                    disabled={!isJuice || !isHumanMainTurn}
                    onClick={() => isJuice && isHumanMainTurn && setJuiceModalId(drink.instanceId)}
                    title={
                      isJuice
                        ? 'Jugo (escudo ante Golpe de Calor o beber +2 cartas)'
                        : `${DRINK_RECIPES[drink.type].name} (+${drink.points} pts)`
                    }
                    className={`rounded px-1 py-0.5 font-semibold ${
                      isJuice && isHumanMainTurn
                        ? 'bg-emerald-600/80 text-white hover:bg-emerald-500'
                        : 'bg-white/10 text-amber-200'
                    }`}
                  >
                    {isJuice ? '🧃' : '🍹'}
                    {drink.points > 0 ? `+${drink.points}` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Frutas visibles en fila compacta */}
        <div className="mt-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {player.tableFruits.length === 0 ? (
            <span className="text-[10px] italic text-stone-400">Sin frutas en mesa</span>
          ) : (
            player.tableFruits.map((fruit) => (
              <div
                key={fruit.instanceId}
                title={FRUIT_NAMES[fruit.type]}
                className="relative h-9 w-6 shrink-0"
              >
                <CardArtwork assetId={fruit.type} className="h-full w-full" compact />
                {fruit.isMega && (
                  <span className="absolute -right-0.5 -top-0.5 rounded bg-amber-400 px-0.5 text-[8px] font-black text-stone-950">
                    ×2
                  </span>
                )}
              </div>
            ))
          )}
        </div>

        {/* Botón destacado Licuar / Estado de Licuadora */}
        <div className="mt-2">
          {job ? (
            <div
              className={`flex min-h-[40px] items-center justify-between gap-2 rounded-xl border bg-black/55 px-2.5 py-1.5 text-[11px] ${
                isDanger
                  ? 'border-rose-500 ring-2 ring-rose-500/70 animate-pulse'
                  : player.blender.isPaused
                    ? 'border-sky-400/70'
                    : 'border-amber-400/60'
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {player.blender.isPaused ? (
                  <Pause className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                ) : (
                  <CupSoda className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                )}
                <span className="truncate font-bold text-[#f7dcb4]">
                  {DRINK_RECIPES[job.drink].name}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-extrabold text-amber-300">
                {player.blender.isPaused ? `⏸ ${job.turnsRemaining}t` : `⏳ ${job.turnsRemaining}t`}
              </span>
            </div>
          ) : (
            <button
              id="btn-open-blender"
              type="button"
              disabled={!canStartBlender}
              onClick={onOpenBlenderSheet}
              className={`flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 text-xs font-extrabold transition active:scale-[0.98] ${
                isDanger
                  ? 'border border-rose-500 bg-amber-500 text-stone-950 ring-2 ring-rose-500/70 animate-pulse'
                  : canStartBlender
                    ? 'bg-amber-500 text-stone-950 shadow-lg hover:bg-amber-400'
                    : 'cursor-not-allowed border border-white/10 bg-white/5 text-stone-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {player.blender.isBlockedFromStarting ? (
                  <Zap className="h-3.5 w-3.5 text-sky-300" />
                ) : (
                  <CupSoda className="h-3.5 w-3.5" />
                )}
                <span>
                  {player.blender.isBlockedFromStarting ? 'Bloqueada' : 'Licuar'}
                </span>
              </span>
              <span className="rounded-md bg-black/20 px-1.5 py-0.5 font-mono text-[10px]">
                {availableRecipes.length > 0
                  ? `${availableRecipes.length} lista${availableRecipes.length === 1 ? '' : 's'}`
                  : '0 listas'}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Modal para beber Jugo (+2 cartas) */}
      {juiceModalId && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/50 bg-[#22160d] p-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#f7dcb4]">
              Beber Jugo (Acción de turno)
            </h3>
            <p className="mt-1 text-xs text-amber-100/80">
              Al consumir tu Jugo, elige qué 2 cartas robar (gasta tu acción principal):
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onDrinkJuice(juiceModalId, 'TWO_FRUITS');
                  setJuiceModalId(null);
                }}
                className="min-h-[44px] rounded-xl border border-emerald-700 bg-[#182e1e] px-3 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-900"
              >
                🍎 +2 Frutas visibles
              </button>
              <button
                type="button"
                onClick={() => {
                  onDrinkJuice(juiceModalId, 'TWO_OBJECTS');
                  setJuiceModalId(null);
                }}
                className="min-h-[44px] rounded-xl border border-amber-700 bg-[#322013] px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-900/50"
              >
                🃏 +2 Objetos ocultos
              </button>
              <button
                type="button"
                onClick={() => {
                  onDrinkJuice(juiceModalId, 'ONE_EACH');
                  setJuiceModalId(null);
                }}
                className="min-h-[44px] rounded-xl bg-amber-500 px-3 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400"
              >
                ✨ +1 Fruta y +1 Objeto
              </button>
              <button
                type="button"
                onClick={() => setJuiceModalId(null)}
                className="mt-1 min-h-[40px] rounded-xl border border-white/15 bg-black/40 text-xs font-semibold text-stone-300"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
