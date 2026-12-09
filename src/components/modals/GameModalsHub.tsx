import React from 'react';
import { POINTS_TO_WIN } from '../../engine/constants.ts';
import { getPlayerById, getPlayerPoints } from '../../engine/gameEngine.ts';
import type {
  CardAssetId,
  CompletedDrinkCard,
  GameCommand,
  GameState,
  HandObjectCard,
  PlayObjectPayload,
  PlayerState,
  TableFruitCard,
} from '../../engine/types.ts';
import { BlenderRecipeModal } from './BlenderRecipeModal.tsx';
import { ReactionModal } from './ReactionModal.tsx';
import { InspectedCardContext, TargetSelectionModal } from './TargetSelectionModal.tsx';

export type { InspectedCardContext };

export interface GameModalsHubProps {
  state: GameState;
  human: PlayerState;
  isHumanMainTurn: boolean;
  isBlenderOpen: boolean;
  onCloseBlender: () => void;
  inspectedCard: InspectedCardContext | null;
  onCloseInspectedCard: () => void;
  onDispatch: (command: GameCommand) => boolean;
  onPlayAgain: () => void;
  onOpenLog: () => void;
  onPlayObject?: (cardInstanceId: string, payload: PlayObjectPayload) => void;
}

export const GameModalsHub: React.FC<GameModalsHubProps> = ({
  state,
  human,
  isHumanMainTurn,
  isBlenderOpen,
  onCloseBlender,
  inspectedCard,
  onCloseInspectedCard,
  onDispatch,
  onPlayAgain,
  onOpenLog,
  onPlayObject = () => {},
}) => {
  // 1. Game Over Modal
  if (state.phase === 'GAME_OVER' && state.winnerId) {
    const winner = getPlayerById(state, state.winnerId);
    const humanWon = state.winnerId === human.id;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-md rounded-2xl border border-amber-500/60 bg-[#1b120b] p-6 text-center shadow-2xl">
          <p className="font-mono text-xs font-bold tracking-widest text-emerald-300 uppercase">
            Partida Finalizada • Ronda {state.roundNumber}
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-amber-300">
            {humanWon ? '¡Victoria Nocturna!' : `Gana ${winner?.name}`}
          </h2>
          <p className="mt-2 text-sm text-stone-300">
            {humanWon
              ? 'Reuniste 3 puntos en bebidas frescas antes que tus rivales.'
              : `${winner?.name} completó sus 3 puntos en bebidas primero.`}
          </p>

          <div className="mt-5 space-y-2 rounded-xl border border-stone-800 bg-[#2b1d12] p-3.5 text-left">
            {state.players.map((p) => {
              const pts = getPlayerPoints(p);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs font-semibold"
                >
                  <span className="text-stone-200">
                    {p.id === state.winnerId ? '🏆 ' : '🦇 '}
                    {p.name}
                  </span>
                  <span className="font-mono text-amber-300">
                    {pts}/{POINTS_TO_WIN} pts
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex gap-3">
            <button
              id="btn-view-final-log"
              type="button"
              onClick={onOpenLog}
              className="min-h-[48px] flex-1 rounded-xl border border-emerald-700 bg-[#13261f] py-3 text-xs font-bold text-emerald-200 hover:bg-emerald-950"
            >
              Ver Registro
            </button>
            <button
              id="btn-play-again"
              type="button"
              onClick={onPlayAgain}
              className="min-h-[48px] flex-1 rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              Jugar Revancha
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <ReactionModal
        state={state}
        human={human}
        onDispatch={onDispatch}
      />

      <BlenderRecipeModal
        isOpen={isBlenderOpen}
        player={human}
        onClose={onCloseBlender}
        onStartBlender={(drink, fruits, ing) => {
          onDispatch({
            type: 'START_BLENDER',
            playerId: human.id,
            drink,
            fruitInstanceIds: fruits,
            ingredientCardId: ing,
          });
        }}
      />

      <TargetSelectionModal
        state={state}
        human={human}
        isHumanMainTurn={isHumanMainTurn}
        inspectedCard={inspectedCard}
        onClose={onCloseInspectedCard}
        onDispatch={onDispatch}
        onPlayObject={onPlayObject}
      />
    </>
  );
};
