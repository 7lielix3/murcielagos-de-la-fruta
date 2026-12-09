import React, { useState } from 'react';
import { FRUIT_NAMES } from '../engine/constants.ts';
import type { GameState } from '../engine/types.ts';
import { CardArtwork } from './CardArtwork.tsx';

interface TableCenterBarProps {
  state: GameState;
  onOpenLog: () => void;
  onOpenRules: () => void;
  onRestart: () => void;
}

export const TableCenterBar: React.FC<TableCenterBarProps> = ({
  state,
  onOpenLog,
  onOpenRules,
  onRestart,
}) => {
  const [showMegaModal, setShowMegaModal] = useState(false);
  const latestLog = state.log[state.log.length - 1];

  return (
    <>
      <section
        aria-label="Mazos centrales y estado de ronda"
        className="mx-2.5 mt-2 rounded-xl border border-emerald-900/70 bg-[#0b1612] px-3 py-2 sm:mx-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Mazos y Reserva */}
          <div className="flex items-center gap-2.5">
            <div
              className="flex items-center gap-1.5"
              title={`Mazo de Frutas: ${state.fruitDeck.length} | Descarte: ${state.fruitDiscard.length}`}
            >
              <CardArtwork assetId="dorso_fruta" className="h-8 w-6 shrink-0" compact />
              <div className="leading-tight">
                <p className="text-[10px] font-semibold text-emerald-300">Frutas</p>
                <p className="font-mono text-xs font-bold text-stone-100">
                  {state.fruitDeck.length}
                </p>
              </div>
            </div>

            <div
              className="flex items-center gap-1.5"
              title={`Mazo de Objetos: ${state.objectDeck.length} | Descarte: ${state.objectDiscard.length}`}
            >
              <CardArtwork assetId="dorso_objeto" className="h-8 w-6 shrink-0" compact />
              <div className="leading-tight">
                <p className="text-[10px] font-semibold text-amber-300">Objetos</p>
                <p className="font-mono text-xs font-bold text-stone-100">
                  {state.objectDeck.length}
                </p>
              </div>
            </div>

            <button
              id="btn-view-mega-reserve"
              type="button"
              onClick={() => setShowMegaModal(true)}
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-left transition hover:bg-amber-500/20"
            >
              <p className="text-[10px] font-semibold text-amber-300">Mega x2</p>
              <p className="font-mono text-xs font-bold text-amber-100">
                {state.megaFruitReserve.length}/8
              </p>
            </button>

            {state.lastDiceRoll && (
              <div
                className="rounded-lg border border-emerald-700/60 bg-emerald-950/70 px-2 py-1 text-center"
                title={`Último dado (${state.lastDiceRoll.reason})`}
              >
                <p className="text-[9px] text-emerald-300">{state.lastDiceRoll.reason}</p>
                <p className="font-mono text-xs font-bold text-amber-300">
                  🎲 {state.lastDiceRoll.value}
                </p>
              </div>
            )}
          </div>

          {/* Acciones rápidas UI */}
          <div className="flex items-center gap-1.5">
            <button
              id="btn-open-rules-ingame"
              type="button"
              onClick={onOpenRules}
              className="rounded-lg border border-emerald-800/80 bg-[#12241d] px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60"
            >
              Reglas
            </button>
            <button
              id="btn-toggle-log"
              type="button"
              onClick={onOpenLog}
              className="rounded-lg border border-emerald-800/80 bg-[#12241d] px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-emerald-900/60 lg:hidden"
            >
              Log ({state.log.length})
            </button>
            <button
              id="btn-exit-match"
              type="button"
              onClick={onRestart}
              className="rounded-lg border border-emerald-900/80 bg-[#0d1a15] px-2 py-1.5 text-xs text-stone-400 hover:text-stone-200"
              title="Volver a portada"
            >
              Salir
            </button>
          </div>
        </div>

        {/* Ticker con el último evento ocurrido */}
        {latestLog && (
          <p className="mt-1.5 truncate border-t border-emerald-900/50 pt-1.5 text-xs text-stone-300">
            <span className="mr-1.5 font-mono text-[10px] text-emerald-400">
              [R{state.roundNumber}•T{state.turnNumber}]
            </span>
            {latestLog.message}
          </p>
        )}
      </section>

      {/* Modal Reserva de Mega Frutas */}
      {showMegaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-emerald-900 bg-[#0d1a15] p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3">
              <h3 className="font-display text-base font-bold text-amber-300">
                Reserva de Mega Frutas ({state.megaFruitReserve.length}/8)
              </h3>
              <button
                type="button"
                onClick={() => setShowMegaModal(false)}
                className="rounded-lg bg-emerald-950 px-2.5 py-1 text-xs font-semibold text-emerald-200"
              >
                Cerrar
              </button>
            </div>
            <p className="mb-3 text-xs text-stone-300">
              Se obtienen jugando <strong>Hormonas Vegetales</strong>. Cada Mega Fruta vale por <strong>2 frutas iguales</strong> de su tipo al preparar bebidas.
            </p>
            {state.megaFruitReserve.length === 0 ? (
              <p className="py-4 text-center text-xs text-stone-400">
                Todas las Mega Frutas están actualmente en las mesas o licuadoras.
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {state.megaFruitReserve.map((mf) => (
                  <div
                    key={mf.instanceId}
                    className="flex flex-col items-center rounded-xl border border-amber-500/30 bg-[#12241d] p-1.5"
                  >
                    <CardArtwork assetId={mf.type} className="h-16 w-12" />
                    <span className="mt-1 text-center text-[10px] font-semibold text-amber-200">
                      {FRUIT_NAMES[mf.type]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
