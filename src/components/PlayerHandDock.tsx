import React, { useState } from 'react';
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

  const openCardInspector = (card: HandObjectCard) => {
    if (isBlindRevealPhase && card.hiddenForOwner) {
      onRevealBlindCard(card.instanceId);
      return;
    }
    if (card.hiddenForOwner) return;

    setInspectedCard(card);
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

  const closeInspector = () => setInspectedCard(null);

  const submitPlay = (payload: PlayObjectPayload) => {
    if (!inspectedCard) return;
    onPlayObject(inspectedCard.instanceId, payload);
    closeInspector();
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

  return (
    <>
      <section
        aria-label="Tu mano oculta de objetos"
        className="mt-auto border-t border-emerald-900/70 bg-[#09130f]/95 px-2.5 pt-2.5 pb-4 sm:px-4"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-amber-200">
              Tu Mano de Objetos ({human.hand.length})
            </span>
            {isBlindRevealPhase ? (
              <span className="ml-2 rounded bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-stone-950">
                Toca 1 carta oculta para revelarla gratis
              </span>
            ) : (
              <span className="ml-2 text-[11px] text-stone-400">
                {isHumanMainTurn
                  ? 'Tu turno: juega 1 objeto, licúa o pasa'
                  : 'Turno de los Bots...'}
              </span>
            )}
          </div>

          {isBlindRevealPhase ? (
            <button
              id="btn-skip-blind-reveal"
              type="button"
              onClick={onSkipBlindReveal}
              className="rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-200"
            >
              Saltar
            </button>
          ) : (
            <button
              id="btn-pass-turn"
              type="button"
              disabled={!isHumanMainTurn}
              onClick={onPassTurn}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                isHumanMainTurn
                  ? 'border border-emerald-700 bg-[#13261f] text-stone-100 hover:bg-emerald-900/60'
                  : 'cursor-not-allowed bg-stone-900 text-stone-600'
              }`}
            >
              Pasar Turno
            </button>
          )}
        </div>

        {/* Carrusel horizontal táctil de cartas en mano */}
        {human.hand.length === 0 ? (
          <div className="py-4 text-center text-xs italic text-stone-500">
            No tienes cartas de objeto en tu mano.
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {human.hand.map((card) => {
              if (card.hiddenForOwner) {
                return (
                  <button
                    key={card.instanceId}
                    type="button"
                    onClick={() => openCardInspector(card)}
                    className={`flex w-22 shrink-0 flex-col items-center rounded-xl border p-1.5 transition ${
                      isBlindRevealPhase
                        ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/50 animate-pulse'
                        : 'border-stone-700 bg-[#12181b]'
                    }`}
                  >
                    <CardArtwork assetId="dorso_objeto" className="h-24 w-18" />
                    <span className="mt-1 text-[10px] font-bold text-amber-300">
                      {isBlindRevealPhase ? 'Revelar gratis' : 'Oculta (Rata)'}
                    </span>
                  </button>
                );
              }

              const meta = OBJECT_CARD_META[card.type];
              const isActionPlayable = isHumanMainTurn && meta.playableOnTurn;

              return (
                <button
                  key={card.instanceId}
                  type="button"
                  onClick={() => openCardInspector(card)}
                  className={`flex w-24 shrink-0 flex-col items-center rounded-xl border p-1.5 text-center transition active:scale-[0.98] ${
                    isActionPlayable
                      ? 'border-emerald-600/80 bg-[#12261e] hover:border-amber-400'
                      : 'border-emerald-900/70 bg-[#0d1b15] opacity-90'
                  }`}
                >
                  <CardArtwork assetId={card.type} className="h-24 w-18" />
                  <span className="mt-1 w-full truncate text-[11px] font-bold text-stone-100">
                    {meta.name}
                  </span>
                  <span className="text-[9px] font-semibold text-amber-300/90">
                    {meta.usageBadge}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Inspector / Selector de Objetivo de Carta de Objeto */}
      {inspectedCard && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-2xl border border-emerald-800 bg-[#0d1a15] p-4 shadow-2xl sm:rounded-2xl">
            <div className="flex items-start gap-3.5 pb-3 border-b border-emerald-900/60">
              <CardArtwork
                assetId={inspectedCard.type}
                className="h-24 w-18 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-amber-300">
                    {OBJECT_CARD_META[inspectedCard.type].name}
                  </h3>
                  <button
                    type="button"
                    onClick={closeInspector}
                    className="rounded-lg bg-emerald-950 px-2.5 py-1 text-xs font-semibold text-emerald-200"
                  >
                    Cerrar
                  </button>
                </div>
                <span className="mt-0.5 inline-block rounded bg-emerald-950 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                  {OBJECT_CARD_META[inspectedCard.type].usageBadge}
                </span>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                  {OBJECT_CARD_META[inspectedCard.type].description}
                </p>
              </div>
            </div>

            <div className="mt-3.5 max-h-[52vh] overflow-y-auto">
              {renderTargetControls(inspectedCard)}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
