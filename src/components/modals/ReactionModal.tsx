import React, { useState } from 'react';
import { DRINK_RECIPES, FRUIT_NAMES } from '../../engine/constants.ts';
import { getPlayerById } from '../../engine/gameEngine.ts';
import type { GameCommand, GameState, PlayerState } from '../../engine/types.ts';
import { CardArtwork } from '../CardArtwork.tsx';

interface ReactionModalProps {
  state: GameState;
  human: PlayerState;
  onDispatch: (command: GameCommand) => boolean;
}

export const ReactionModal: React.FC<ReactionModalProps> = ({
  state,
  human,
  onDispatch,
}) => {
  const [moldFruitSelection, setMoldFruitSelection] = useState<string[]>([]);

  const prompt = state.pendingPrompt;
  if (!prompt || state.phase !== 'AWAITING_PROMPT' || prompt.responderId !== human.id) {
    return null;
  }

  // 1. REACTION_BATTERY
  if (prompt.kind === 'REACTION_BATTERY') {
    const actor = getPlayerById(state, prompt.actorId);
    const sourceLabel =
      prompt.sourceCard === 'tormenta_electrica'
        ? 'Tormenta Eléctrica'
        : 'Desconexión';
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-sm rounded-2xl border border-sky-400/60 bg-[#1b120b] p-5 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <CardArtwork assetId="bateria" className="h-20 w-14 shrink-0" />
            <div>
              <p className="font-mono text-[11px] font-bold text-sky-300 uppercase tracking-wider">
                ¡Reacción Instantánea!
              </p>
              <h3 className="font-display text-lg font-bold text-amber-200">
                ¿Usar Batería?
              </h3>
              <p className="mt-1 text-xs text-stone-300">
                {actor?.name} jugó <strong>{sourceLabel}</strong>. Usa tu Batería para evitar que tu licuadora se pause o bloquee.
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_BATTERY_REACTION',
                  playerId: human.id,
                  useBattery: false,
                })
              }
              className="min-h-[48px] rounded-xl border border-stone-700 bg-[#2b1d12] py-3 text-xs font-semibold text-stone-300 hover:bg-[#3d2818]"
            >
              No usar
            </button>
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_BATTERY_REACTION',
                  playerId: human.id,
                  useBattery: true,
                })
              }
              className="min-h-[48px] rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              Usar Batería
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. REACTION_GARLIC
  if (prompt.kind === 'REACTION_GARLIC') {
    const actor = getPlayerById(state, prompt.actorId);
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-sm rounded-2xl border border-rose-400/60 bg-[#1b120b] p-5 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <CardArtwork assetId="ajo" className="h-20 w-14 shrink-0" />
            <div>
              <p className="font-mono text-[11px] font-bold text-rose-300 uppercase tracking-wider">
                ¡Ataque de Vampiro!
              </p>
              <h3 className="font-display text-lg font-bold text-amber-200">
                ¿Defenderte con Ajo?
              </h3>
              <p className="mt-1 text-xs text-stone-300">
                {actor?.name} te atacó con <strong>Vampiro</strong>. Usa tu Ajo como reacción para no perder tu próximo turno.
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_GARLIC_REACTION',
                  playerId: human.id,
                  useGarlic: false,
                })
              }
              className="min-h-[48px] rounded-xl border border-stone-700 bg-[#2b1d12] py-3 text-xs font-semibold text-stone-300 hover:bg-[#3d2818]"
            >
              Perder turno
            </button>
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_GARLIC_REACTION',
                  playerId: human.id,
                  useGarlic: true,
                })
              }
              className="min-h-[48px] rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              Bloquear con Ajo
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. REACTION_JUICE_SHIELD (Golpe de Calor -> Jugo escudo)
  if (prompt.kind === 'REACTION_JUICE_SHIELD') {
    const actor = getPlayerById(state, prompt.actorId);
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-md rounded-2xl border border-amber-400/60 bg-[#1b120b] p-5 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <CardArtwork assetId="jugo" className="h-20 w-14 shrink-0" />
            <div>
              <p className="font-mono text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                ☀️ ¡Golpe de Calor!
              </p>
              <h3 className="font-display text-lg font-bold text-amber-200">
                ¿Usar Jugo como Escudo?
              </h3>
              <p className="mt-1 text-xs text-stone-300">
                {actor?.name} jugó <strong>Golpe de Calor</strong>. Si dices <strong>Sí</strong>, consumes 1 Jugo como escudo sin perder puntos. Si dices <strong>No</strong>, conservas tu Jugo pero deberás consumir otra bebida terminada con puntos o recibir estado de <em>Sed</em>.
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_JUICE_REACTION',
                  playerId: human.id,
                  useJuice: false,
                })
              }
              className="min-h-[48px] rounded-xl border border-stone-700 bg-[#2b1d12] py-3 text-xs font-semibold text-stone-300 hover:bg-[#3d2818]"
            >
              No (Conservar Jugo)
            </button>
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_JUICE_REACTION',
                  playerId: human.id,
                  useJuice: true,
                })
              }
              className="min-h-[48px] rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              Sí (Usar como Escudo)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. HEATWAVE_DECISION
  if (prompt.kind === 'HEATWAVE_DECISION') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-md rounded-2xl border border-amber-400/60 bg-[#1b120b] p-5 shadow-2xl">
          <h3 className="font-display text-lg font-bold text-amber-300">
            ☀️ ¡Golpe de Calor!
          </h3>
          <p className="mt-1 text-xs text-stone-300">
            Debes consumir 1 bebida terminada con puntos de tu mesa debido al clima:
          </p>
          <div className="mt-4 space-y-2.5">
            {human.completedDrinks.map((d) => {
              const meta = DRINK_RECIPES[d.type];
              return (
                <button
                  key={d.instanceId}
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'RESPOND_HEATWAVE_DRINK',
                      playerId: human.id,
                      drinkInstanceId: d.instanceId,
                    })
                  }
                  className="min-h-[48px] flex w-full items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs font-bold text-rose-200 hover:bg-rose-900/50"
                >
                  <span>Consumir {meta.name}</span>
                  <span className="font-mono text-amber-300">-{d.points} pt(s)</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 5. MOLD_DISCARD_SELECTION
  if (prompt.kind === 'MOLD_DISCARD_SELECTION') {
    const toggleMoldFruit = (id: string) => {
      setMoldFruitSelection((prev) => {
        if (prev.includes(id)) return prev.filter((x) => x !== id);
        if (prev.length >= prompt.count) return prev;
        return [...prev, id];
      });
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-md rounded-2xl border border-rose-400/60 bg-[#1b120b] p-5 shadow-2xl">
          <h3 className="font-display text-lg font-bold text-rose-300">
            🍄 ¡Infección de Moho!
          </h3>
          <p className="mt-1 text-xs text-stone-300">
            Selecciona exactamente <strong>{prompt.count}</strong> fruta(s) de tu mesa para descartar:
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2.5">
            {human.tableFruits.map((f) => {
              const selected = moldFruitSelection.includes(f.instanceId);
              return (
                <button
                  key={f.instanceId}
                  type="button"
                  onClick={() => toggleMoldFruit(f.instanceId)}
                  className={`min-h-[48px] flex w-18 flex-col items-center justify-center rounded-xl border p-1.5 transition ${
                    selected
                      ? 'border-rose-400 bg-rose-500/25 ring-2 ring-rose-400/50'
                      : 'border-stone-700 bg-[#2b1d12]'
                  }`}
                >
                  <CardArtwork assetId={f.type} className="h-14 w-10" compact />
                  <span className="mt-1 truncate text-[10px] text-stone-200">
                    {FRUIT_NAMES[f.type]}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={moldFruitSelection.length !== prompt.count}
            onClick={() => {
              const chosen = [...moldFruitSelection];
              setMoldFruitSelection([]);
              onDispatch({
                type: 'RESPOND_MOLD_DISCARD',
                playerId: human.id,
                fruitInstanceIds: chosen,
              });
            }}
            className="min-h-[48px] mt-5 w-full rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-40"
          >
            Confirmar Descarte ({moldFruitSelection.length}/{prompt.count})
          </button>
        </div>
      </div>
    );
  }

  // 6. MOLD_OVERFLOW_TARGET
  if (prompt.kind === 'MOLD_OVERFLOW_TARGET') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-md rounded-2xl border border-amber-400/60 bg-[#1b120b] p-5 shadow-2xl">
          <h3 className="font-display text-lg font-bold text-amber-300">
            🍄 Excedente de Moho ({prompt.overflowCount})
          </h3>
          <p className="mt-1 text-xs text-stone-300">
            El dado superó tus frutas. Elige a qué otro jugador infectar con las <strong>{prompt.overflowCount}</strong> fruta(s) restantes:
          </p>
          <div className="mt-4 space-y-2.5">
            {prompt.eligibleTargetIds.map((tid) => {
              const p = getPlayerById(state, tid);
              if (!p) return null;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'RESPOND_MOLD_OVERFLOW_TARGET',
                      playerId: human.id,
                      targetPlayerId: tid,
                    })
                  }
                  className="min-h-[48px] w-full rounded-xl bg-amber-500 px-4 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
                >
                  Desviar Moho hacia {p.name} ({p.tableFruits.length} frutas)
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 7. TRADE_RESPONSE (When bot proposed trade to human)
  if (prompt.kind === 'TRADE_RESPONSE') {
    const proposer = getPlayerById(state, prompt.proposerId);
    const offeredFruit = proposer?.tableFruits.find(
      (f) => f.instanceId === prompt.proposerFruitId,
    );
    const requestedFruit = human.tableFruits.find(
      (f) => f.instanceId === prompt.responderFruitId,
    );

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
        <div className="w-full max-w-md rounded-2xl border border-amber-400/60 bg-[#1b120b] p-5 shadow-2xl">
          <h3 className="font-display text-lg font-bold text-amber-300">
            🤝 Propuesta de Trueque
          </h3>
          <p className="mt-1 text-xs text-stone-300">
            <strong>{proposer?.name}</strong> te propone un intercambio de frutas:
          </p>

          <div className="mt-4 flex items-center justify-around rounded-xl border border-stone-700 bg-[#2b1d12] p-3.5">
            {offeredFruit && (
              <div className="flex flex-col items-center">
                <span className="mb-1 text-[10px] font-bold text-emerald-300 uppercase">
                  Recibes
                </span>
                <CardArtwork assetId={offeredFruit.type} className="h-18 w-13" />
                <span className="mt-1 text-xs font-bold text-stone-100">
                  {FRUIT_NAMES[offeredFruit.type]}
                </span>
              </div>
            )}
            <span className="font-mono text-xl text-amber-400">⇄</span>
            {requestedFruit && (
              <div className="flex flex-col items-center">
                <span className="mb-1 text-[10px] font-bold text-rose-300 uppercase">
                  Entregas
                </span>
                <CardArtwork assetId={requestedFruit.type} className="h-18 w-13" />
                <span className="mt-1 text-xs font-bold text-stone-100">
                  {FRUIT_NAMES[requestedFruit.type]}
                </span>
              </div>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_TRADE',
                  playerId: human.id,
                  accept: false,
                })
              }
              className="min-h-[48px] rounded-xl border border-stone-700 bg-[#2b1d12] py-3 text-xs font-semibold text-stone-300 hover:bg-[#3d2818]"
            >
              Rechazar
            </button>
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'RESPOND_TRADE',
                  playerId: human.id,
                  accept: true,
                })
              }
              className="min-h-[48px] rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              Aceptar Trueque
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
