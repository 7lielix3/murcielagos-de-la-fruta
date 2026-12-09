import React from 'react';
import type { GameLogCategory, GameLogEntry } from '../engine/types.ts';

interface GameLogDrawerProps {
  entries: GameLogEntry[];
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const CATEGORY_STYLES: Record<GameLogCategory, string> = {
  system: 'border-emerald-800/50 text-emerald-300',
  turn: 'border-stone-700/60 text-stone-300',
  draw: 'border-emerald-700/60 text-stone-200',
  blender: 'border-amber-500/50 text-amber-200',
  object: 'border-teal-600/50 text-teal-100',
  reaction: 'border-sky-500/60 text-sky-200',
  sabotage: 'border-rose-500/50 text-rose-200',
  dice: 'border-amber-400/60 text-amber-100',
  victory: 'border-amber-400 bg-amber-500/15 text-amber-200 font-bold',
};

export const GameLogDrawer: React.FC<GameLogDrawerProps> = ({
  entries,
  isOpenMobile,
  onCloseMobile,
}) => {
  const reversed = [...entries].reverse();

  return (
    <>
      {/* Columna fija en escritorio (lg+) */}
      <aside
        aria-label="Registro de Eventos de la Partida"
        className="hidden w-80 shrink-0 flex-col border-l border-emerald-900/70 bg-[#09130f] lg:flex"
      >
        <div className="flex items-center justify-between border-b border-emerald-900/60 px-4 py-3">
          <h2 className="font-display text-sm font-bold text-amber-300">
            Registro de Eventos ({entries.length})
          </h2>
          <span className="font-mono text-[11px] text-emerald-400">EN VIVO</span>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-3 text-xs">
          {reversed.map((item) => (
            <div
              key={item.id}
              className={`rounded-lg border-l-2 bg-[#0e1c16] px-2.5 py-2 ${
                CATEGORY_STYLES[item.category]
              }`}
            >
              <div className="mb-0.5 flex items-center justify-between font-mono text-[10px] opacity-75">
                <span>
                  Ronda {item.round} • Turno {item.turn}
                </span>
                {item.diceRoll && <span>🎲 {item.diceRoll}</span>}
              </div>
              <p className="leading-snug">{item.message}</p>
            </div>
          ))}
        </div>
      </aside>

      {/* Drawer deslizable en móvil (< lg) */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[82vh] flex-col rounded-t-2xl border-t border-emerald-800 bg-[#0b1612]">
            <div className="flex items-center justify-between border-b border-emerald-900/70 px-4 py-3">
              <h3 className="font-display text-base font-bold text-amber-300">
                Registro de Eventos ({entries.length})
              </h3>
              <button
                id="btn-close-log-mobile"
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg bg-emerald-950 px-3 py-1 text-xs font-semibold text-emerald-200"
              >
                Cerrar
              </button>
            </div>
            <div className="space-y-2 overflow-y-auto p-3.5 text-xs">
              {reversed.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-lg border-l-2 bg-[#10211a] px-2.5 py-2 ${
                    CATEGORY_STYLES[item.category]
                  }`}
                >
                  <div className="mb-0.5 flex items-center justify-between font-mono text-[10px] opacity-75">
                    <span>
                      R{item.round} • T{item.turn}
                    </span>
                    {item.diceRoll && <span>🎲 {item.diceRoll}</span>}
                  </div>
                  <p className="leading-snug">{item.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
