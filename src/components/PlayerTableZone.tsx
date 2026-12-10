import React, { useState } from 'react';
import {
  DRINK_RECIPES,
  FRUIT_NAMES,
  POINTS_TO_WIN,
} from '../engine/constants.ts';
import { getBlindCardCount, getPlayerPoints } from '../engine/gameEngine.ts';
import { findAvailableRecipesForPlayer } from '../engine/recipes.ts';
import type { GameState, JuiceDrawReward, PlayerState } from '../engine/types.ts';
import { BatAvatar, getPlayerBatExpression } from './BatAvatar.tsx';
import { CardArtwork } from './CardArtwork.tsx';
import { isPlayerDangerClose } from './GameImpactOverlay.tsx';

interface PlayerTableZoneProps {
  state: GameState;
  player: PlayerState;
  isHumanMainTurn: boolean;
  isShaken?: boolean;
  onOpenBlenderSheet: () => void;
  onDrinkJuice: (drinkInstanceId: string, reward: JuiceDrawReward) => void;
}

export const PlayerTableZone: React.FC<PlayerTableZoneProps> = ({
  state,
  player,
  isHumanMainTurn,
  isShaken = false,
  onOpenBlenderSheet,
  onDrinkJuice,
}) => {
  const [juiceModalId, setJuiceModalId] = useState<string | null>(null);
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
      <section
        aria-label="Tu mesa visible"
        className={`mx-2.5 mt-2 rounded-2xl border p-3 backdrop-blur-xs transition sm:mx-4 ${
          isShaken ? 'animate-impact-shake' : ''
        } ${
          isHumanMainTurn
            ? 'border-amber-400/70 bg-[#11231c]/82 card-elevated'
            : 'border-emerald-900/70 bg-[#0d1b15]/78'
        }`}
      >
        {/* Cabecera de tu mesa */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BatAvatar
              expression={batExpression}
              size="md"
              dangerPulse={isDanger}
              alt={player.name}
            />
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  isHumanMainTurn ? 'bg-amber-400 animate-pulse' : 'bg-emerald-700'
                }`}
              />
              <h2 className="font-display text-base font-bold text-stone-100">
                {player.name} <span className="text-xs font-normal text-emerald-300">(Tu Mesa)</span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {player.hasPesticide && (
              <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                🛡️ Pesticida
              </span>
            )}
            {player.hasThirst && (
              <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                🥵 Sed
              </span>
            )}
            {player.skipNextTurn && (
              <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                🧛 Pierde próximo turno
              </span>
            )}
            {blindCount > 0 && (
              <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                🐀 Ciego ({blindCount})
              </span>
            )}
            {player.pendingBonusFruits > 0 && (
              <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                🌱 +{player.pendingBonusFruits} fruta(s) sig. turno
              </span>
            )}
            <span className="rounded-lg bg-amber-500 px-2.5 py-0.5 font-mono text-xs font-extrabold text-stone-950">
              {points}/{POINTS_TO_WIN} PTS
            </span>
          </div>
        </div>

        {/* Licuadora + Bebidas Terminadas */}
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {/* Tarjeta de Licuadora Permanente */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border bg-[#091410] p-2.5 ${
              isDanger
                ? 'border-rose-500 ring-2 ring-rose-500/70 animate-pulse'
                : 'border-emerald-800/70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <CardArtwork assetId="licuadora" className="h-16 w-12 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-amber-200">Tu Licuadora</p>
                {job ? (
                  <>
                    <p className="text-sm font-bold text-stone-100">
                      {DRINK_RECIPES[job.drink].name}
                    </p>
                    <p className="font-mono text-xs text-emerald-300">
                      {player.blender.isPaused
                        ? `⏸ Pausada • ${job.turnsRemaining} turno(s)`
                        : `⏳ Faltan ${job.turnsRemaining} de ${job.totalTurns} turno(s)`}
                    </p>
                    <p className="truncate text-[11px] text-stone-400">
                      {job.fruits.map((f) => FRUIT_NAMES[f.type]).join(', ')}
                    </p>
                  </>
                ) : player.blender.isBlockedFromStarting ? (
                  <p className="text-xs text-rose-300">
                    ⚡ Bloqueada este turno por clima/desconexión
                  </p>
                ) : (
                  <p className="text-xs text-stone-400">
                    {availableRecipes.length > 0
                      ? `${availableRecipes.length} combinación(es) lista(s)`
                      : 'Reúne ingredientes para licuar'}
                  </p>
                )}
              </div>
            </div>

            {job === null && (
              <button
                id="btn-open-blender"
                type="button"
                disabled={!isHumanMainTurn || player.blender.isBlockedFromStarting}
                onClick={onOpenBlenderSheet}
                className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  canStartBlender
                    ? 'bg-amber-500 text-stone-950 shadow-md hover:bg-amber-400'
                    : isHumanMainTurn && !player.blender.isBlockedFromStarting
                      ? 'border border-emerald-700 bg-[#12241d] text-emerald-200 hover:bg-emerald-900/50'
                      : 'cursor-not-allowed bg-stone-800/60 text-stone-500'
                }`}
              >
                Licuar
              </button>
            )}
          </div>

          {/* Bebidas Terminadas (incluyendo Jugo) */}
          <div className="rounded-xl border border-emerald-800/60 bg-[#091410] p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-200">
                Bebidas Terminadas ({player.completedDrinks.length})
              </span>
              <span className="text-[11px] text-stone-400">Meta: 3 puntos</span>
            </div>

            {player.completedDrinks.length === 0 ? (
              <p className="mt-2 text-xs italic text-stone-500">
                Aún no tienes bebidas terminadas en tu mesa.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {player.completedDrinks.map((drink) => {
                  const meta = DRINK_RECIPES[drink.type];
                  const isJuice = drink.type === 'jugo';
                  return (
                    <div
                      key={drink.instanceId}
                      className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-[#13261f] px-2 py-1"
                    >
                      <CardArtwork assetId={drink.type} className="h-10 w-7" compact />
                      <div>
                        <p className="text-xs font-bold text-stone-100">{meta.name}</p>
                        {isJuice ? (
                          isHumanMainTurn ? (
                            <button
                              type="button"
                              onClick={() => setJuiceModalId(drink.instanceId)}
                              className="mt-0.5 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-stone-950 hover:bg-amber-400"
                            >
                              Beber (+2 cartas)
                            </button>
                          ) : (
                            <span className="text-[10px] text-emerald-300">
                              Escudo / +2 cartas
                            </span>
                          )
                        ) : (
                          <span className="font-mono text-[11px] font-bold text-amber-300">
                            +{drink.points} pt{drink.points === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Frutas Visibles en tu Mesa */}
        <div className="mt-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-200">
              Tus Frutas en Mesa ({player.tableFruits.length})
            </span>
            <span className="text-[11px] text-stone-400">
              Visibles para todos • Mega vale x2 iguales
            </span>
          </div>

          {player.tableFruits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-emerald-900/70 py-3 text-center text-xs text-stone-500">
              No tienes frutas en tu mesa en este momento.
            </div>
          ) : (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {player.tableFruits.map((fruit) => (
                <div
                  key={fruit.instanceId}
                  className={`flex w-16 shrink-0 flex-col items-center rounded-xl border p-1 ${
                    fruit.isMega
                      ? 'border-amber-400/70 bg-amber-500/10'
                      : 'border-emerald-800/70 bg-[#0b1712]'
                  }`}
                >
                  <CardArtwork assetId={fruit.type} className="h-20 w-14" />
                  <span className="mt-1 w-full truncate text-center text-[10px] font-semibold text-stone-200">
                    {FRUIT_NAMES[fruit.type]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Modal para elegir recompensa al beber Jugo en tu turno */}
      {juiceModalId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-emerald-800 bg-[#0d1a15] p-5 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-amber-300">
              Beber Jugo Energético
            </h3>
            <p className="mt-1 text-xs text-stone-300">
              Consume este Jugo usando tu acción del turno para recolectar 2 cartas:
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onDrinkJuice(juiceModalId, 'TWO_FRUITS');
                  setJuiceModalId(null);
                }}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Recolectar 2 Frutas
              </button>
              <button
                type="button"
                onClick={() => {
                  onDrinkJuice(juiceModalId, 'ONE_EACH');
                  setJuiceModalId(null);
                }}
                className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Recolectar 1 Fruta y 1 Objeto
              </button>
              <button
                type="button"
                onClick={() => {
                  onDrinkJuice(juiceModalId, 'TWO_OBJECTS');
                  setJuiceModalId(null);
                }}
                className="w-full rounded-xl border border-amber-400/50 bg-[#13261f] px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-emerald-900/50"
              >
                Recolectar 2 Objetos
              </button>
            </div>
            <button
              type="button"
              onClick={() => setJuiceModalId(null)}
              className="mt-3 w-full rounded-xl py-2 text-xs font-semibold text-stone-400 hover:text-stone-200"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </>
  );
};
