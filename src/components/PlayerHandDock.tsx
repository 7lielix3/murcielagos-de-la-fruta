import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Play } from 'lucide-react';
import {
  DRINK_RECIPES,
  FRUIT_NAMES,
  OBJECT_CARD_META,
} from '../engine/constants.ts';
import { getSearchableFruitTypesInDeck } from '../engine/gameEngine.ts';
import type {
  GameState,
  HandObjectCard,
  MegaFruitType,
  NormalFruitType,
  PlayObjectPayload,
  PlayerState,
} from '../engine/types.ts';
import { playCardSlide } from '../utils/soundFX.ts';
import { Card3DVolume } from './Card3DVolume.tsx';
import { CardArtwork } from './CardArtwork.tsx';

interface PlayerHandDockProps {
  state: GameState;
  human: PlayerState;
  isHumanMainTurn: boolean;
  onRevealBlindCard: (cardInstanceId: string) => void;
  onSkipBlindReveal: () => void;
  onPlayObject: (cardInstanceId: string, payload: PlayObjectPayload) => void;
  onPassTurn: () => void;
}

interface CardPlayability {
  canPlay: boolean;
  reason?: string;
  needsTargetStep: boolean;
}

export const PlayerHandDock: React.FC<PlayerHandDockProps> = ({
  state,
  human,
  isHumanMainTurn,
  onRevealBlindCard,
  onSkipBlindReveal,
  onPlayObject,
  onPassTurn,
}) => {
  const [inspectedCard, setInspectedCard] = useState<HandObjectCard | null>(null);
  const [isSelectingTarget, setIsSelectingTarget] = useState(false);

  // Estados auxiliares del selector de objetivo
  const [selectedOwnFruitId, setSelectedOwnFruitId] = useState<string>('');
  const [selectedRivalId, setSelectedRivalId] = useState<string>('');
  const [selectedRivalFruitId, setSelectedRivalFruitId] = useState<string>('');
  const [selectedMegaType, setSelectedMegaType] = useState<MegaFruitType | ''>('');
  const [rootMode, setRootMode] = useState<'DRAW_TWO' | 'PICK_ONE'>('DRAW_TWO');
  const [selectedDeckFruit, setSelectedDeckFruit] = useState<NormalFruitType | ''>('');

  const isBlindRevealPhase =
    state.phase === 'BLIND_REVEAL' &&
    state.pendingPrompt?.kind === 'BLIND_FREE_REVEAL' &&
    state.pendingPrompt.responderId === human.id;

  const rivals = state.players.filter((p) => p.id !== human.id);
  const vulnerableRivals = rivals.filter((r) => !r.hasPesticide);
  const searchableDeckFruits = getSearchableFruitTypesInDeck(state);

  const getCardPlayability = (card: HandObjectCard): CardPlayability => {
    const meta = OBJECT_CARD_META[card.type];
    if (!isHumanMainTurn) {
      return {
        canPlay: false,
        reason: 'Espera a tu turno de acción principal para jugar esta carta.',
        needsTargetStep: false,
      };
    }
    if (!meta.playableOnTurn) {
      return {
        canPlay: false,
        reason:
          card.type === 'bateria'
            ? 'Carta de Reacción: se ofrece automáticamente ante Tormenta Eléctrica o Desconexión.'
            : 'Ingrediente: úsalo desde el botón "Licuar" en tu mesa.',
        needsTargetStep: false,
      };
    }

    switch (card.type) {
      case 'fertilizante':
      case 'pesticida':
      case 'tormenta_electrica':
      case 'golpe_calor':
        return { canPlay: true, needsTargetStep: false };

      case 'abono':
        return human.tableFruits.length > 0
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'Necesitas al menos 1 fruta en tu mesa para descartar con Abono.',
              needsTargetStep: true,
            };

      case 'hormonas_vegetales':
        return state.megaFruitReserve.length > 0
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'No quedan Mega Frutas disponibles en la reserva.',
              needsTargetStep: true,
            };

      case 'raiz_abundancia':
        return { canPlay: true, needsTargetStep: true };

      case 'ajo':
        return vulnerableRivals.some((r) => r.blender.inProgress !== null)
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'Ningún rival vulnerable tiene una bebida en proceso ahora (también bloquea Vampiro como Reacción).',
              needsTargetStep: true,
            };

      case 'desconexion':
        return vulnerableRivals.some(
          (r) => r.blender.inProgress !== null && !r.blender.isPaused,
        )
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'Ningún rival vulnerable tiene una licuadora activa para pausar.',
              needsTargetStep: true,
            };

      case 'plaga':
      case 'mosca_fruta':
      case 'moho':
        return vulnerableRivals.some((r) => r.tableFruits.length > 0)
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'No hay rivales vulnerables con frutas visibles en su mesa.',
              needsTargetStep: true,
            };

      case 'cambio':
      case 'trueque':
        if (human.tableFruits.length === 0) {
          return {
            canPlay: false,
            reason: 'Necesitas al menos 1 fruta propia en tu mesa para intercambiar.',
            needsTargetStep: true,
          };
        }
        return vulnerableRivals.some((r) => r.tableFruits.length > 0)
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'Ningún rival vulnerable tiene frutas visibles para intercambiar.',
              needsTargetStep: true,
            };

      case 'rata_ciega':
        return vulnerableRivals.some((r) => r.hand.length > 0)
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'Ningún rival vulnerable tiene cartas en su mano.',
              needsTargetStep: true,
            };

      case 'vampiro':
        return vulnerableRivals.length > 0
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'Todos los rivales están protegidos con Pesticida.',
              needsTargetStep: true,
            };

      case 'ecolocalizacion': {
        const hasOwnBlind = human.hand.some((c) => c.hiddenForOwner);
        const hasRivalHand = rivals.some((r) => r.hand.length > 0);
        return hasOwnBlind || hasRivalHand
          ? { canPlay: true, needsTargetStep: true }
          : {
              canPlay: false,
              reason: 'No hay cartas ocultas que revelar o espiar en este momento.',
              needsTargetStep: true,
            };
      }

      default:
        return { canPlay: false, reason: 'Carta no jugable ahora.', needsTargetStep: false };
    }
  };

  const openCardInspector = (card: HandObjectCard) => {
    if (isBlindRevealPhase && card.hiddenForOwner) {
      playCardSlide();
      onRevealBlindCard(card.instanceId);
      return;
    }
    if (card.hiddenForOwner) return;

    playCardSlide();
    setInspectedCard(card);
    setIsSelectingTarget(false);
    setSelectedOwnFruitId(human.tableFruits[0]?.instanceId ?? '');
    const defaultVulnRival =
      vulnerableRivals.find((r) => r.tableFruits.length > 0) ??
      vulnerableRivals[0] ??
      rivals[0];
    setSelectedRivalId(defaultVulnRival?.id ?? '');
    setSelectedRivalFruitId(defaultVulnRival?.tableFruits[0]?.instanceId ?? '');
    setSelectedMegaType(
      (state.megaFruitReserve[0]?.type as MegaFruitType | undefined) ?? '',
    );
    setRootMode('DRAW_TWO');
    setSelectedDeckFruit(searchableDeckFruits[0] ?? '');
  };

  const closeInspector = () => {
    setInspectedCard(null);
    setIsSelectingTarget(false);
  };

  const submitPlay = (payload: PlayObjectPayload) => {
    if (!inspectedCard) return;
    playCardSlide();
    onPlayObject(inspectedCard.instanceId, payload);
    closeInspector();
  };

  const handlePrimaryPlayClick = (card: HandObjectCard, playability: CardPlayability) => {
    if (!playability.canPlay) return;
    if (!playability.needsTargetStep) {
      if (
        card.type === 'fertilizante' ||
        card.type === 'pesticida' ||
        card.type === 'tormenta_electrica' ||
        card.type === 'golpe_calor'
      ) {
        submitPlay({ objectType: card.type });
      }
      return;
    }
    setIsSelectingTarget(true);
  };

  const renderTargetControls = (card: HandObjectCard) => {
    const meta = OBJECT_CARD_META[card.type];
    if (!isHumanMainTurn) {
      return (
        <p className="rounded-xl bg-emerald-950/60 p-3 text-center text-xs text-stone-300">
          Espera a tu fase de acción principal para jugar cartas de turno.
        </p>
      );
    }

    if (!meta.playableOnTurn) {
      return (
        <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-200">
          {card.type === 'bateria'
            ? 'Batería es una carta de Reacción: se activará automáticamente para preguntarte cuando recibas Tormenta Eléctrica o Desconexión.'
            : `${meta.name} es un Ingrediente: úsala desde el botón "Licuar" en tu mesa junto con tus frutas.`}
        </p>
      );
    }

    switch (card.type) {
      case 'fertilizante':
      case 'pesticida':
      case 'tormenta_electrica':
      case 'golpe_calor': {
        const simpleType = card.type;
        return (
          <button
            id={`btn-confirm-play-${simpleType}`}
            type="button"
            onClick={() => submitPlay({ objectType: simpleType })}
            className="w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
          >
            Jugar {meta.name}
          </button>
        );
      }

      case 'abono': {
        if (human.tableFruits.length === 0) {
          return (
            <p className="text-xs text-rose-300">
              Necesitas al menos 1 fruta en tu mesa para descartar con Abono.
            </p>
          );
        }
        return (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-emerald-200">
              Elige 1 fruta propia para descartar (+2 frutas en tu siguiente turno):
            </p>
            <div className="flex flex-wrap gap-2">
              {human.tableFruits.map((f) => (
                <button
                  key={f.instanceId}
                  type="button"
                  onClick={() => setSelectedOwnFruitId(f.instanceId)}
                  className={`flex w-16 flex-col items-center rounded-xl border p-1 ${
                    selectedOwnFruitId === f.instanceId
                      ? 'border-amber-400 bg-amber-500/20'
                      : 'border-emerald-800 bg-[#091410]'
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
              disabled={!selectedOwnFruitId}
              onClick={() =>
                submitPlay({
                  objectType: 'abono',
                  discardFruitId: selectedOwnFruitId,
                })
              }
              className="w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 disabled:opacity-40"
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
                  className={`flex flex-col items-center rounded-xl border p-1.5 ${
                    selectedMegaType === mf.type
                      ? 'border-amber-400 bg-amber-500/20'
                      : 'border-emerald-800 bg-[#091410]'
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
              disabled={!selectedMegaType}
              onClick={() =>
                selectedMegaType &&
                submitPlay({
                  objectType: 'hormonas_vegetales',
                  megaFruitType: selectedMegaType,
                })
              }
              className="w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 disabled:opacity-40"
            >
              Tomar Mega Fruta
            </button>
          </div>
        );
      }

      case 'raiz_abundancia': {
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRootMode('DRAW_TWO')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  rootMode === 'DRAW_TWO'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-emerald-800 bg-[#091410] text-stone-300'
                }`}
              >
                Robar 2 al azar
              </button>
              <button
                type="button"
                onClick={() => setRootMode('PICK_ONE')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  rootMode === 'PICK_ONE'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-emerald-800 bg-[#091410] text-stone-300'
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
                    className={`flex flex-col items-center rounded-xl border p-1.5 ${
                      selectedDeckFruit === ft
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-emerald-800 bg-[#091410]'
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
              disabled={rootMode === 'PICK_ONE' && !selectedDeckFruit}
              onClick={() =>
                rootMode === 'DRAW_TWO'
                  ? submitPlay({ objectType: 'raiz_abundancia', mode: 'DRAW_TWO' })
                  : selectedDeckFruit &&
                    submitPlay({
                      objectType: 'raiz_abundancia',
                      mode: 'PICK_ONE',
                      chosenFruitType: selectedDeckFruit,
                    })
              }
              className="w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 disabled:opacity-40"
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
              Ningún rival vulnerable tiene una bebida en proceso en su licuadora. (Conserva Ajo en mano si quieres bloquear un ataque de Vampiro como reacción).
            </p>
          );
        }
        return (
          <div className="space-y-2">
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
                className="w-full rounded-xl border border-rose-400/50 bg-rose-950/40 px-4 py-2.5 text-left text-xs font-bold text-rose-100 hover:bg-rose-900/50"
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
          <div className="space-y-2">
            {ownBlindCards.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  submitPlay({
                    objectType: 'ecolocalizacion',
                    targetPlayerId: human.id,
                  })
                }
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Destapar mis propias cartas ocultas ({ownBlindCards.length})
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
                className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Espiar mano de {r.name} ({r.hand.length} cartas)
              </button>
            ))}
            {ownBlindCards.length === 0 && validRivals.length === 0 && (
              <p className="text-xs text-stone-400">
                No hay cartas ocultas rivales ni propias para revelar ahora.
              </p>
            )}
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

        if (candidates.length === 0) {
          return (
            <p className="text-xs text-rose-300">
              No hay ningún rival válido disponible para esta carta ahora mismo.
            </p>
          );
        }

        return (
          <div className="space-y-2">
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
                className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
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
        if (targetsWithFruits.length === 0) {
          return (
            <p className="text-xs text-rose-300">
              Ningún rival vulnerable tiene frutas visibles en su mesa.
            </p>
          );
        }
        return (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-emerald-200">
              Toca la fruta del rival que deseas{' '}
              {card.type === 'plaga' ? 'robar para tu mesa' : 'descartar'}:
            </p>
            {targetsWithFruits.map((r) => (
              <div key={r.id} className="space-y-1.5">
                <p className="text-xs font-bold text-stone-300">{r.name}:</p>
                <div className="flex flex-wrap gap-2">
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
                      className="flex w-16 flex-col items-center rounded-xl border border-emerald-700 bg-[#091410] p-1 hover:border-amber-400"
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

      case 'cambio':
      case 'trueque': {
        const targetsWithFruits = vulnerableRivals.filter(
          (r) => r.tableFruits.length > 0,
        );
        if (human.tableFruits.length === 0 || targetsWithFruits.length === 0) {
          return (
            <p className="text-xs text-rose-300">
              Se requiere al menos 1 fruta en tu mesa y 1 fruta en la mesa de un rival sin Pesticida.
            </p>
          );
        }
        const activeRival =
          targetsWithFruits.find((r) => r.id === selectedRivalId) ??
          targetsWithFruits[0];

        return (
          <div className="space-y-3">
            <div>
              <p className="mb-1 text-xs font-semibold text-emerald-200">
                1. Fruta tuya a entregar:
              </p>
              <div className="flex flex-wrap gap-2">
                {human.tableFruits.map((f) => (
                  <button
                    key={f.instanceId}
                    type="button"
                    onClick={() => setSelectedOwnFruitId(f.instanceId)}
                    className={`flex w-14 flex-col items-center rounded-lg border p-1 ${
                      selectedOwnFruitId === f.instanceId
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-emerald-800 bg-[#091410]'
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
              <p className="mb-1 text-xs font-semibold text-emerald-200">
                2. Fruta rival a recibir:
              </p>
              <div className="mb-1.5 flex gap-2">
                {targetsWithFruits.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRivalId(r.id);
                      setSelectedRivalFruitId(r.tableFruits[0]?.instanceId ?? '');
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      activeRival.id === r.id
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-emerald-950 text-stone-300'
                    }`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {activeRival.tableFruits.map((rf) => (
                  <button
                    key={rf.instanceId}
                    type="button"
                    onClick={() => {
                      setSelectedRivalId(activeRival.id);
                      setSelectedRivalFruitId(rf.instanceId);
                    }}
                    className={`flex w-14 flex-col items-center rounded-lg border p-1 ${
                      selectedRivalFruitId === rf.instanceId
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-emerald-800 bg-[#091410]'
                    }`}
                  >
                    <CardArtwork assetId={rf.type} className="h-12 w-9" compact />
                    <span className="mt-0.5 truncate text-[9px] text-stone-200">
                      {FRUIT_NAMES[rf.type]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={!selectedOwnFruitId || !selectedRivalFruitId}
              onClick={() =>
                submitPlay({
                  objectType: card.type === 'cambio' ? 'cambio' : 'trueque',
                  ownFruitId: selectedOwnFruitId,
                  targetPlayerId: activeRival.id,
                  targetFruitId: selectedRivalFruitId,
                })
              }
              className="w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 disabled:opacity-40"
            >
              {card.type === 'cambio'
                ? 'Ejecutar Cambio Directo'
                : 'Proponer Trueque (sin riesgo si rechaza)'}
            </button>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const totalCards = human.hand.length;
  const inspectedPlayability = inspectedCard ? getCardPlayability(inspectedCard) : null;

  return (
    <>
      {/* Centro inferior: Mano en Abanico flotando directamente sobre la mesa 3D (fondo 100% transparente) */}
      <section
        aria-label="Tu mano oculta de objetos"
        className="pointer-events-none relative flex flex-1 flex-col items-center justify-end px-2 pb-2"
      >
        {isBlindRevealPhase && (
          <div className="pointer-events-auto mb-1 rounded-full border border-amber-400/80 bg-black/75 px-3 py-1 text-[11px] font-bold text-amber-300 shadow-lg backdrop-blur-sm">
            🐀 Toca 1 carta oculta para revelarla gratis
          </div>
        )}

        {totalCards === 0 ? (
          <div className="pointer-events-none mb-3 rounded-full bg-black/45 px-3 py-1 text-[11px] italic text-stone-300 backdrop-blur-xs">
            Sin objetos en mano
          </div>
        ) : (
          <div className="pointer-events-none relative flex min-h-[136px] max-w-full items-end justify-center overflow-x-auto overflow-y-visible px-4 pt-4 pb-1 no-scrollbar">
            <div className="flex items-end justify-center">
              <AnimatePresence mode="popLayout">
                {human.hand.map((card, index) => {
                  const mid = (totalCards - 1) / 2;
                  const offset = index - mid;
                  const angleStep =
                    totalCards <= 1 ? 0 : Math.min(8.5, 34 / Math.max(1, totalCards - 1));
                  const rotateDeg = offset * angleStep;
                  const arcY = Math.abs(offset) * Math.abs(offset) * 3.4;
                  const overlapPx =
                    totalCards <= 3 ? -6 : totalCards <= 5 ? -16 : totalCards <= 7 ? -24 : -30;
                  const isSelected = inspectedCard?.instanceId === card.instanceId;
                  const meta = OBJECT_CARD_META[card.type];
                  const isActionPlayable =
                    !card.hiddenForOwner && isHumanMainTurn && meta.playableOnTurn;

                  return (
                    <motion.div
                      key={card.instanceId}
                      layout
                      initial={{ opacity: 0, y: 48, scale: 0.7, rotate: -14 }}
                      animate={{
                        opacity: 1,
                        y: isSelected ? -24 : arcY,
                        scale: isSelected ? 1.08 : 1,
                        rotate: isSelected ? 0 : rotateDeg,
                        zIndex: isSelected ? 40 : index + 1,
                      }}
                      exit={{
                        opacity: 0,
                        y: -72,
                        scale: 0.72,
                        rotate: 10,
                        transition: { duration: 0.24, ease: 'easeIn' },
                      }}
                      whileHover={!isSelected ? { y: arcY - 12, scale: 1.05, zIndex: 35 } : undefined}
                      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                      style={{
                        marginLeft: index === 0 ? 0 : overlapPx,
                        transformOrigin: 'bottom center',
                        perspective: 800,
                      }}
                      className="pointer-events-auto relative shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => openCardInspector(card)}
                        aria-label={
                          card.hiddenForOwner
                            ? isBlindRevealPhase
                              ? 'Revelar carta oculta gratis'
                              : 'Carta oculta por Rata Ciega'
                            : `Inspeccionar ${meta.name}`
                        }
                        className="block w-[74px] sm:w-[86px] focus:outline-none"
                      >
                        <motion.div
                          animate={{ rotateY: card.hiddenForOwner ? 180 : 0 }}
                          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                          style={{ transformStyle: 'preserve-3d' }}
                          className="relative aspect-[2/3] w-full"
                        >
                          <div
                            style={{ backfaceVisibility: 'hidden' }}
                            className={`absolute inset-0 rounded-xl transition ${
                              isSelected
                                ? 'ring-2 ring-amber-400 shadow-[0_12px_28px_rgba(245,158,11,0.45)]'
                                : isActionPlayable
                                  ? 'ring-1 ring-emerald-400/50'
                                  : 'opacity-95'
                            }`}
                          >
                            <Card3DVolume maxTilt={11} thickness="sm" className="h-full w-full">
                              <CardArtwork
                                assetId={card.type}
                                alt={meta.name}
                                className="h-full w-full"
                              />
                            </Card3DVolume>
                          </div>

                          <div
                            style={{
                              backfaceVisibility: 'hidden',
                              transform: 'rotateY(180deg)',
                            }}
                            className={`absolute inset-0 rounded-xl ${
                              isBlindRevealPhase
                                ? 'ring-2 ring-amber-400 animate-pulse shadow-[0_0_20px_rgba(251,191,36,0.55)]'
                                : 'ring-1 ring-stone-600 shadow-md'
                            }`}
                          >
                            <CardArtwork
                              assetId="dorso_objeto"
                              alt="Dorso de objeto"
                              className="h-full w-full"
                            />
                            {isBlindRevealPhase && (
                              <span className="absolute inset-x-1 bottom-1 rounded-md bg-amber-500/95 px-1 py-0.5 text-center text-[9px] font-extrabold text-stone-950 shadow">
                                Revelar
                              </span>
                            )}
                          </div>
                        </motion.div>
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        )}
      </section>

      {/* Esquina inferior derecha: Botón flotante "Pasar Turno" (o Saltar en Rata Ciega) */}
      <div className="pointer-events-auto fixed right-2.5 bottom-3 z-20 sm:right-4 sm:bottom-4">
        {isBlindRevealPhase ? (
          <button
            id="btn-skip-blind-reveal"
            type="button"
            onClick={onSkipBlindReveal}
            className="min-h-[48px] rounded-2xl border border-amber-400/75 bg-black/70 px-4 text-xs font-extrabold text-amber-200 shadow-xl backdrop-blur-sm transition hover:bg-black/85 active:scale-95"
          >
            Saltar revelar
          </button>
        ) : (
          <button
            id="btn-pass-turn"
            type="button"
            disabled={!isHumanMainTurn}
            onClick={onPassTurn}
            className={`min-h-[48px] rounded-2xl border px-4 text-xs font-extrabold shadow-xl backdrop-blur-sm transition active:scale-95 sm:text-sm ${
              isHumanMainTurn
                ? 'border-[#9e6730]/75 bg-black/70 text-[#f7dcb4] hover:border-amber-400 hover:bg-[#2a1b10]/90'
                : 'cursor-not-allowed border-white/10 bg-black/40 text-stone-500'
            }`}
          >
            Pasar Turno
          </button>
        )}
      </div>

      {/* Inspección ampliada al centro-abajo (NO juega de inmediato) */}
      <AnimatePresence>
        {inspectedCard && inspectedPlayability && (
          <motion.div
            key="hand-inspector-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeInspector}
            className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 pb-4 backdrop-blur-xs sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label={`Inspección de ${OBJECT_CARD_META[inspectedCard.type].name}`}
          >
            <motion.div
              key={inspectedCard.instanceId}
              initial={{ y: 56, opacity: 0, scale: 0.92 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 48, opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#9e6730]/60 bg-[#22160d] p-4 shadow-2xl sm:p-5"
            >
              {!isSelectingTarget ? (
                /* Paso 1: Carta ampliada con volumen 3D interactivo + "Jugar carta" y "Volver" */
                <div className="flex flex-col items-center text-center">
                  <motion.div
                    initial={{ y: 18, scale: 0.9 }}
                    animate={{ y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    className="mb-3"
                  >
                    <Card3DVolume maxTilt={16} thickness="md" className="aspect-[2/3] w-44 sm:w-48">
                      <CardArtwork
                        assetId={inspectedCard.type}
                        alt={OBJECT_CARD_META[inspectedCard.type].name}
                        className="h-full w-full"
                      />
                    </Card3DVolume>
                  </motion.div>

                  <span className="rounded-lg border border-[#9e6730]/40 bg-[#322013] px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    {OBJECT_CARD_META[inspectedCard.type].usageBadge}
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#f7dcb4]">
                    {OBJECT_CARD_META[inspectedCard.type].name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-amber-100/85">
                    {OBJECT_CARD_META[inspectedCard.type].description}
                  </p>

                  {/* Aviso claro si no tiene objetivos válidos o no se puede jugar */}
                  {!inspectedPlayability.canPlay && inspectedPlayability.reason && (
                    <div className="mt-3 flex w-full items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-left text-xs text-amber-200">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      <span>{inspectedPlayability.reason}</span>
                    </div>
                  )}

                  {/* Dos botones claros: Jugar carta y Volver */}
                  <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
                    <button
                      id="btn-inspector-back"
                      type="button"
                      onClick={closeInspector}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#9e6730]/55 bg-[#312014] px-4 text-sm font-bold text-[#f7dcb4] transition hover:bg-[#412b1b] active:scale-[0.98]"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Volver
                    </button>
                    <button
                      id="btn-inspector-play"
                      type="button"
                      disabled={!inspectedPlayability.canPlay}
                      onClick={() => handlePrimaryPlayClick(inspectedCard, inspectedPlayability)}
                      className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-extrabold transition active:scale-[0.98] ${
                        inspectedPlayability.canPlay
                          ? 'bg-amber-500 text-stone-950 shadow-lg hover:bg-amber-400'
                          : 'cursor-not-allowed bg-stone-800 text-stone-500'
                      }`}
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Jugar carta
                    </button>
                  </div>
                </div>
              ) : (
                /* Paso 2: Selección de objetivo para cartas dirigidas */
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#9e6730]/35 pb-3">
                    <div className="flex items-center gap-2.5">
                      <CardArtwork
                        assetId={inspectedCard.type}
                        alt={OBJECT_CARD_META[inspectedCard.type].name}
                        className="h-14 w-10 shrink-0"
                        compact
                      />
                      <div>
                        <h3 className="font-display text-base font-bold text-[#f7dcb4]">
                          {OBJECT_CARD_META[inspectedCard.type].name}
                        </h3>
                        <p className="text-[11px] text-amber-200/75">
                          Elige el objetivo para aplicar el efecto
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsSelectingTarget(false)}
                      className="flex min-h-[40px] items-center gap-1 rounded-xl border border-[#9e6730]/45 bg-[#312014] px-3 text-xs font-bold text-[#f7dcb4]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Volver
                    </button>
                  </div>

                  <div className="mt-3.5 max-h-[52vh] overflow-y-auto">
                    {renderTargetControls(inspectedCard)}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
