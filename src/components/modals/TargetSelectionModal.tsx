import React, { useState } from 'react';
import { DRINK_RECIPES, FRUIT_NAMES, OBJECT_CARD_META } from '../../engine/constants.ts';
import { getSearchableFruitTypesInDeck } from '../../engine/gameEngine.ts';
import type {
  CardAssetId,
  CompletedDrinkCard,
  GameCommand,
  GameState,
  HandObjectCard,
  JuiceDrawReward,
  MegaFruitType,
  NormalFruitType,
  PlayObjectPayload,
  PlayerState,
  TableFruitCard,
} from '../../engine/types.ts';
import { CardArtwork } from '../CardArtwork.tsx';
import { TradeModal } from './TradeModal.tsx';

export type InspectedCardContext =
  | { source: 'human_hand'; card: HandObjectCard }
  | { source: 'human_fruit'; card: TableFruitCard }
  | { source: 'human_drink'; drink: CompletedDrinkCard }
  | { source: 'rival_fruit'; rival: PlayerState; card: TableFruitCard }
  | { source: 'rival_drink'; rival: PlayerState; drink: CompletedDrinkCard }
  | { source: 'static_asset'; assetId: CardAssetId; title?: string };

interface TargetSelectionModalProps {
  state: GameState;
  human: PlayerState;
  isHumanMainTurn: boolean;
  inspectedCard: InspectedCardContext | null;
  onClose: () => void;
  onDispatch: (command: GameCommand) => boolean;
  onPlayObject: (cardInstanceId: string, payload: PlayObjectPayload) => void;
}

export const TargetSelectionModal: React.FC<TargetSelectionModalProps> = ({
  state,
  human,
  isHumanMainTurn,
  inspectedCard,
  onClose,
  onDispatch,
  onPlayObject,
}) => {
  const [showTradeModal, setShowTradeModal] = useState(false);

  // Selector states for object cards
  const [selectedOwnFruitId, setSelectedOwnFruitId] = useState<string>('');
  const [selectedRivalId, setSelectedRivalId] = useState<string>('');
  const [selectedRivalFruitId, setSelectedRivalFruitId] = useState<string>('');
  const [selectedMegaType, setSelectedMegaType] = useState<MegaFruitType | ''>('');
  const [rootMode, setRootMode] = useState<'DRAW_TWO' | 'PICK_ONE'>('DRAW_TWO');
  const [selectedDeckFruit, setSelectedDeckFruit] = useState<NormalFruitType | ''>('');

  if (!inspectedCard) return null;

  const rivals = state.players.filter((p) => p.id !== human.id);
  const vulnerableRivals = rivals.filter((r) => !r.hasPesticide);
  const searchableDeckFruits = getSearchableFruitTypesInDeck(state);

  // 1. If inspecting human hand object card
  if (inspectedCard.source === 'human_hand') {
    const card = inspectedCard.card;
    const meta = OBJECT_CARD_META[card.type];

    // If card is trueque and human main turn, open TradeModal directly
    if (card.type === 'trueque' && isHumanMainTurn && !showTradeModal) {
      return (
        <TradeModal
          state={state}
          human={human}
          cardInstanceId={card.instanceId}
          onClose={onClose}
          onDispatch={onDispatch}
          onPlayObject={onPlayObject}
        />
      );
    }

    const submitPlay = (payload: PlayObjectPayload) => {
      onPlayObject(card.instanceId, payload);
      onClose();
    };

    return (
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-md rounded-t-2xl border border-amber-600/50 bg-[#1b120b] p-5 shadow-2xl sm:rounded-2xl">
          <div className="flex items-start gap-4 border-b border-stone-800 pb-4">
            <CardArtwork assetId={card.type} className="h-28 w-20 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-amber-300">
                  {meta.name}
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-xl bg-[#2b1d12] px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-[#3d2818]"
                >
                  Cerrar
                </button>
              </div>
              <span className="mt-1 inline-block rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                {meta.usageBadge}
              </span>
              <p className="mt-2 text-xs leading-relaxed text-stone-300">
                {meta.description}
              </p>
            </div>
          </div>

          <div className="mt-4 max-h-[50vh] overflow-y-auto space-y-3">
            {!isHumanMainTurn ? (
              <p className="rounded-xl bg-emerald-950/60 p-3 text-center text-xs text-stone-300">
                Espera a tu fase de acción principal para jugar cartas de objeto.
              </p>
            ) : !meta.playableOnTurn ? (
              <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-200">
                {card.type === 'bateria'
                  ? 'Batería es una carta de Reacción: se activará automáticamente cuando recibas Tormenta Eléctrica o Desconexión.'
                  : `${meta.name} es un Ingrediente: úsala desde el botón "Licuar" en tu mesa junto con tus frutas.`}
              </p>
            ) : (
              // Render target controls based on card type
              (() => {
                switch (card.type) {
                  case 'fertilizante':
                  case 'pesticida':
                  case 'tormenta_electrica':
                  case 'golpe_calor':
                    return (
                      <button
                        type="button"
                        onClick={() => submitPlay({ objectType: card.type })}
                        className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
                      >
                        Jugar {meta.name}
                      </button>
                    );

                  case 'abono': {
                    if (human.tableFruits.length === 0) {
                      return (
                        <p className="text-xs text-rose-300">
                          Necesitas al menos 1 fruta en tu mesa para descartar con Abono.
                        </p>
                      );
                    }
                    const activeFruit = selectedOwnFruitId || human.tableFruits[0].instanceId;
                    return (
                      <div className="space-y-3">
                        <p className="text-xs font-semibold text-emerald-200">
                          Elige 1 fruta propia para descartar (+2 frutas en tu siguiente turno):
                        </p>
                        <div className="flex flex-wrap gap-2.5">
                          {human.tableFruits.map((f) => (
                            <button
                              key={f.instanceId}
                              type="button"
                              onClick={() => setSelectedOwnFruitId(f.instanceId)}
                              className={`min-h-[48px] flex w-18 flex-col items-center justify-center rounded-xl border p-1 ${
                                activeFruit === f.instanceId
                                  ? 'border-amber-400 bg-amber-500/20'
                                  : 'border-stone-700 bg-[#2b1d12]'
                              }`}
                            >
                              <CardArtwork assetId={f.type} className="h-14 w-10" compact />
                              <span className="mt-1 truncate text-[10px] text-stone-200">
                                {FRUIT_NAMES[f.type]}
                              </span>
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            submitPlay({
                              objectType: 'abono',
                              discardFruitId: activeFruit,
                            })
                          }
                          className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
                        >
                          Confirmar Abono
                        </button>
                      </div>
                    );
                  }

                  case 'hormonas_vegetales': {
                    if (state.megaFruitReserve.length === 0) {
                      return (
                        <p className="text-xs text-rose-300">
                          No quedan Mega Frutas disponibles en la reserva.
                        </p>
                      );
                    }
                    const activeMega = selectedMegaType || (state.megaFruitReserve[0]?.type as MegaFruitType);
                    return (
                      <div className="space-y-3">
                        <p className="text-xs font-semibold text-emerald-200">
                          Elige qué Mega Fruta (x2) tomar de la reserva:
                        </p>
                        <div className="grid grid-cols-4 gap-2">
                          {state.megaFruitReserve.map((mf) => (
                            <button
                              key={mf.instanceId}
                              type="button"
                              onClick={() => setSelectedMegaType(mf.type as MegaFruitType)}
                              className={`min-h-[56px] flex flex-col items-center justify-center rounded-xl border p-1.5 ${
                                activeMega === mf.type
                                  ? 'border-amber-400 bg-amber-500/20'
                                  : 'border-stone-700 bg-[#2b1d12]'
                              }`}
                            >
                              <CardArtwork assetId={mf.type} className="h-14 w-10" compact />
                              <span className="mt-1 truncate text-[9px] text-stone-200">
                                {FRUIT_NAMES[mf.type]}
                              </span>
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          disabled={!activeMega}
                          onClick={() =>
                            activeMega &&
                            submitPlay({
                              objectType: 'hormonas_vegetales',
                              megaFruitType: activeMega,
                            })
                          }
                          className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-40"
                        >
                          Tomar Mega Fruta
                        </button>
                      </div>
                    );
                  }

                  case 'raiz_abundancia': {
                    const activeDeckFruit = selectedDeckFruit || searchableDeckFruits[0] || 'manzana';
                    return (
                      <div className="space-y-3.5">
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setRootMode('DRAW_TWO')}
                            className={`min-h-[48px] rounded-xl border py-2.5 text-xs font-bold ${
                              rootMode === 'DRAW_TWO'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : 'border-stone-700 bg-[#2b1d12] text-stone-300'
                            }`}
                          >
                            Robar 2 al azar
                          </button>
                          <button
                            type="button"
                            onClick={() => setRootMode('PICK_ONE')}
                            className={`min-h-[48px] rounded-xl border py-2.5 text-xs font-bold ${
                              rootMode === 'PICK_ONE'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : 'border-stone-700 bg-[#2b1d12] text-stone-300'
                            }`}
                          >
                            Elegir 1 del mazo
                          </button>
                        </div>

                        {rootMode === 'PICK_ONE' && (
                          <div className="grid grid-cols-4 gap-2">
                            {searchableDeckFruits.map((ft) => (
                              <button
                                key={ft}
                                type="button"
                                onClick={() => setSelectedDeckFruit(ft)}
                                className={`min-h-[56px] flex flex-col items-center justify-center rounded-xl border p-1.5 ${
                                  activeDeckFruit === ft
                                    ? 'border-amber-400 bg-amber-500/20'
                                    : 'border-stone-700 bg-[#2b1d12]'
                                }`}
                              >
                                <CardArtwork assetId={ft} className="h-12 w-9" compact />
                                <span className="mt-1 text-[10px] text-stone-200">
                                  {FRUIT_NAMES[ft]}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            rootMode === 'DRAW_TWO'
                              ? submitPlay({ objectType: 'raiz_abundancia', mode: 'DRAW_TWO' })
                              : submitPlay({
                                  objectType: 'raiz_abundancia',
                                  mode: 'PICK_ONE',
                                  chosenFruitType: activeDeckFruit,
                                })
                          }
                          className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
                        >
                          Jugar Raíz de la Abundancia
                        </button>
                      </div>
                    );
                  }

                  case 'ajo': {
                    const targets = vulnerableRivals.filter((r) => r.blender.inProgress !== null);
                    if (targets.length === 0) {
                      return (
                        <p className="text-xs text-amber-200">
                          Ningún rival vulnerable tiene una bebida en proceso. (Conserva Ajo para bloquear Vampiro).
                        </p>
                      );
                    }
                    return (
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-emerald-200">
                          Elige qué bebida en proceso destruir:
                        </p>
                        {targets.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() =>
                              submitPlay({ objectType: 'ajo', targetPlayerId: t.id })
                            }
                            className="min-h-[48px] w-full rounded-xl border border-rose-400/50 bg-rose-950/40 px-4 py-3 text-left text-xs font-bold text-rose-100 hover:bg-rose-900/50"
                          >
                            Destruir {DRINK_RECIPES[t.blender.inProgress!.drink].name} de {t.name}
                          </button>
                        ))}
                      </div>
                    );
                  }

                  case 'ecolocalizacion': {
                    const ownBlindCards = human.hand.filter(
                      (c) => c.hiddenForOwner && c.instanceId !== card.instanceId,
                    );
                    const validRivals = rivals.filter((r) => r.hand.length > 0);
                    return (
                      <div className="space-y-2.5">
                        {ownBlindCards.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              submitPlay({
                                objectType: 'ecolocalizacion',
                                targetPlayerId: human.id,
                              })
                            }
                            className="min-h-[48px] w-full rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-500"
                          >
                            Destapar mis cartas ocultas ({ownBlindCards.length})
                          </button>
                        )}
                        {validRivals.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() =>
                              submitPlay({
                                objectType: 'ecolocalizacion',
                                targetPlayerId: r.id,
                              })
                            }
                            className="min-h-[48px] w-full rounded-xl bg-amber-500 px-4 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
                          >
                            Espiar mano de {r.name} ({r.hand.length} cartas)
                          </button>
                        ))}
                      </div>
                    );
                  }

                  case 'rata_ciega':
                  case 'vampiro':
                  case 'desconexion':
                  case 'moho': {
                    const candidates = rivals.filter((r) => {
                      if (card.type === 'desconexion' || card.type === 'moho') {
                        if (r.hasPesticide) return false;
                      }
                      if (card.type === 'moho') return r.tableFruits.length > 0;
                      if (card.type === 'rata_ciega') return r.hand.length > 0;
                      return true;
                    });

                    return (
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-emerald-200">Elige rival objetivo:</p>
                        {candidates.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() =>
                              submitPlay({
                                objectType: card.type,
                                targetPlayerId: r.id,
                              } as PlayObjectPayload)
                            }
                            className="min-h-[48px] w-full rounded-xl bg-amber-500 px-4 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
                          >
                            Atacar a {r.name}
                          </button>
                        ))}
                      </div>
                    );
                  }

                  case 'plaga':
                  case 'mosca_fruta': {
                    const targetsWithFruits = vulnerableRivals.filter(
                      (r) => r.tableFruits.length > 0,
                    );
                    return (
                      <div className="space-y-3.5">
                        <p className="text-xs font-semibold text-emerald-200">
                          Toca la fruta del rival a {card.type === 'plaga' ? 'robar' : 'descartar'}:
                        </p>
                        {targetsWithFruits.map((r) => (
                          <div key={r.id} className="space-y-2">
                            <p className="text-xs font-bold text-stone-300">{r.name}:</p>
                            <div className="flex flex-wrap gap-2.5">
                              {r.tableFruits.map((rf) => (
                                <button
                                  key={rf.instanceId}
                                  type="button"
                                  onClick={() =>
                                    submitPlay({
                                      objectType: card.type,
                                      targetPlayerId: r.id,
                                      targetFruitId: rf.instanceId,
                                    } as PlayObjectPayload)
                                  }
                                  className="min-h-[48px] flex w-18 flex-col items-center justify-center rounded-xl border border-stone-700 bg-[#2b1d12] p-1.5 hover:border-amber-400"
                                >
                                  <CardArtwork assetId={rf.type} className="h-14 w-10" compact />
                                  <span className="mt-1 truncate text-[10px] text-stone-200">
                                    {FRUIT_NAMES[rf.type]}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  }

                  case 'cambio': {
                    const targetsWithFruits = vulnerableRivals.filter(
                      (r) => r.tableFruits.length > 0,
                    );
                    const activeOwn = selectedOwnFruitId || human.tableFruits[0]?.instanceId;
                    const activeRival = rivals.find((r) => r.id === selectedRivalId) || targetsWithFruits[0];
                    const activeRivalFruit = selectedRivalFruitId || activeRival?.tableFruits[0]?.instanceId;

                    return (
                      <div className="space-y-4">
                        <div>
                          <p className="mb-2 text-xs font-semibold text-emerald-200">
                            1. Fruta tuya a entregar:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {human.tableFruits.map((f) => (
                              <button
                                key={f.instanceId}
                                type="button"
                                onClick={() => setSelectedOwnFruitId(f.instanceId)}
                                className={`min-h-[48px] flex w-16 flex-col items-center justify-center rounded-xl border p-1 ${
                                  activeOwn === f.instanceId
                                    ? 'border-amber-400 bg-amber-500/20'
                                    : 'border-stone-700 bg-[#2b1d12]'
                                }`}
                              >
                                <CardArtwork assetId={f.type} className="h-12 w-9" compact />
                                <span className="mt-0.5 truncate text-[9px] text-stone-200">
                                  {FRUIT_NAMES[f.type]}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="mb-2 text-xs font-semibold text-emerald-200">
                            2. Fruta rival a recibir:
                          </p>
                          <div className="mb-2.5 flex gap-2">
                            {targetsWithFruits.map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => {
                                  setSelectedRivalId(r.id);
                                  setSelectedRivalFruitId(r.tableFruits[0]?.instanceId ?? '');
                                }}
                                className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-bold ${
                                  (activeRival?.id ?? '') === r.id
                                    ? 'bg-amber-500 text-stone-950'
                                    : 'border border-stone-700 bg-[#2b1d12] text-stone-300'
                                }`}
                              >
                                {r.name}
                              </button>
                            ))}
                          </div>
                          {activeRival && (
                            <div className="flex flex-wrap gap-2.5">
                              {activeRival.tableFruits.map((rf) => (
                                <button
                                  key={rf.instanceId}
                                  type="button"
                                  onClick={() => setSelectedRivalFruitId(rf.instanceId)}
                                  className={`min-h-[48px] flex w-16 flex-col items-center justify-center rounded-xl border p-1 ${
                                    activeRivalFruit === rf.instanceId
                                      ? 'border-amber-400 bg-amber-500/20'
                                      : 'border-stone-700 bg-[#2b1d12]'
                                  }`}
                                >
                                  <CardArtwork assetId={rf.type} className="h-12 w-9" compact />
                                  <span className="mt-0.5 truncate text-[9px] text-stone-200">
                                    {FRUIT_NAMES[rf.type]}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={!activeOwn || !activeRival || !activeRivalFruit}
                          onClick={() =>
                            activeRival &&
                            submitPlay({
                              objectType: 'cambio',
                              ownFruitId: activeOwn,
                              targetPlayerId: activeRival.id,
                              targetFruitId: activeRivalFruit,
                            })
                          }
                          className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-40"
                        >
                          Ejecutar Cambio Directo
                        </button>
                      </div>
                    );
                  }

                  default:
                    return null;
                }
              })()
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. If inspecting human drink (specifically 'jugo')
  if (inspectedCard.source === 'human_drink') {
    const drink = inspectedCard.drink;
    const isJugo = drink.type === 'jugo';
    const meta = DRINK_RECIPES[drink.type];

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-sm rounded-2xl border border-amber-600/50 bg-[#1b120b] p-5 shadow-2xl text-center">
          <div className="flex justify-center mb-3">
            <CardArtwork assetId={drink.type} className="h-32 w-24" />
          </div>
          <h3 className="font-display text-lg font-bold text-amber-300">
            {meta.name}
          </h3>
          <p className="mt-1 text-xs text-stone-300">{meta.description}</p>

          {isJugo && isHumanMainTurn ? (
            <div className="mt-5 space-y-2.5">
              <p className="text-xs font-bold text-emerald-300 uppercase tracking-wide">
                Beber Jugo en tu turno:
              </p>
              <button
                type="button"
                onClick={() => {
                  onDispatch({
                    type: 'DRINK_JUICE_ACTION',
                    playerId: human.id,
                    drinkInstanceId: drink.instanceId,
                    reward: 'TWO_FRUITS',
                  });
                  onClose();
                }}
                className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Beber (+2 Frutas extra)
              </button>
              <button
                type="button"
                onClick={() => {
                  onDispatch({
                    type: 'DRINK_JUICE_ACTION',
                    playerId: human.id,
                    drinkInstanceId: drink.instanceId,
                    reward: 'TWO_OBJECTS',
                  });
                  onClose();
                }}
                className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Beber (+2 Objetos extra)
              </button>
              <button
                type="button"
                onClick={() => {
                  onDispatch({
                    type: 'DRINK_JUICE_ACTION',
                    playerId: human.id,
                    drinkInstanceId: drink.instanceId,
                    reward: 'ONE_EACH',
                  });
                  onClose();
                }}
                className="min-h-[48px] w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Beber (+1 Fruta y +1 Objeto)
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] mt-5 w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              Cerrar
            </button>
          )}
        </div>
      </div>
    );
  }

  // 3. General static asset / fruit / rival inspection zoom view
  const assetId =
    inspectedCard.source === 'human_fruit' || inspectedCard.source === 'rival_fruit'
      ? inspectedCard.card.type
      : inspectedCard.source === 'human_drink' || inspectedCard.source === 'rival_drink'
        ? inspectedCard.drink.type
        : inspectedCard.source === 'static_asset'
          ? inspectedCard.assetId
          : 'portada';

  const title =
    inspectedCard.source === 'static_asset' && inspectedCard.title
      ? inspectedCard.title
      : FRUIT_NAMES[assetId as NormalFruitType] ?? assetId;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl border border-amber-600/50 bg-[#1b120b] p-5 shadow-2xl text-center">
        <div className="flex justify-center mb-3">
          <CardArtwork assetId={assetId} className="h-40 w-28" />
        </div>
        <h3 className="font-display text-xl font-bold text-amber-300">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] mt-5 w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};
