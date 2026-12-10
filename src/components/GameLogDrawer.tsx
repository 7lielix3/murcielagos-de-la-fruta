import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ScrollText, X } from 'lucide-react';
import type { GameLogCategory, GameLogEntry } from '../engine/types.ts';

interface GameLogDrawerProps {
  entries: GameLogEntry[];
  isOpenMobile: boolean;
  onOpen: () => void;
  onCloseMobile: () => void;
}

const CATEGORY_STYLES: Record<GameLogCategory, string> = {
  system: 'border-emerald-700/70 text-emerald-200',
  turn: 'border-stone-600/70 text-stone-200',
  draw: 'border-emerald-600/70 text-stone-100',
  blender: 'border-amber-400/70 text-amber-200',
  object: 'border-teal-500/70 text-teal-100',
  reaction: 'border-sky-400/70 text-sky-200',
  sabotage: 'border-rose-500/70 text-rose-200',
  dice: 'border-amber-400/80 text-amber-100',
  victory: 'border-amber-400 bg-amber-500/15 text-amber-200 font-bold',
};

export const GameLogDrawer: React.FC<GameLogDrawerProps> = ({
  entries,
  isOpenMobile,
  onOpen,
  onCloseMobile,
}) => {
  const reversed = [...entries].reverse();
  const latest = entries.length > 0 ? entries[entries.length - 1] : null;
  const [visibleToastId, setVisibleToastId] = useState<string | null>(null);

  // Mostrar únicamente la última jugada como toast discreto que se atenúa automáticamente
  useEffect(() => {
    if (!latest) return;
    setVisibleToastId(latest.id);
    const timer = window.setTimeout(() => {
      setVisibleToastId((curr) => (curr === latest.id ? null : curr));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [latest]);

  return (
    <>
      {/* Botón flotante pequeño de Historial en el borde derecho */}
      <button
        id="btn-open-log-floating"
        type="button"
        onClick={onOpen}
        aria-label="Abrir historial de jugadas"
        className="pointer-events-auto fixed right-2.5 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-2xl border border-[#9e6730]/50 bg-black/55 px-2.5 py-2.5 text-[10px] font-bold text-[#f7dcb4] shadow-lg backdrop-blur-sm transition hover:border-amber-400/70 hover:bg-black/75 active:scale-95"
      >
        <ScrollText className="h-4 w-4 text-amber-300" />
        <span>Historial</span>
        <span className="rounded-full bg-amber-500/25 px-1.5 py-0.5 font-mono text-[9px] text-amber-200">
          {entries.length}
        </span>
      </button>

      {/* Toast discreto de la última jugada (se atenúa automáticamente) */}
      <AnimatePresence>
        {latest && visibleToastId === latest.id && !isOpenMobile && (
          <motion.div
            key={latest.id}
            initial={{ opacity: 0, x: 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-none fixed right-2.5 top-[34%] z-20 max-w-[230px] sm:max-w-[280px]"
          >
            <div
              className={`rounded-xl border border-white/10 border-l-2 bg-black/60 px-2.5 py-1.5 text-[11px] leading-snug shadow-lg backdrop-blur-sm ${
                CATEGORY_STYLES[latest.category]
              }`}
            >
              {latest.message}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel desplegable lateral de Historial (solo al hacer clic, móvil y escritorio) */}
      <AnimatePresence>
        {isOpenMobile && (
          <motion.div
            key="log-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCloseMobile}
            className="pointer-events-auto fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Historial de jugadas"
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-xs flex-col border-l border-[#9e6730]/50 bg-[#18100a]/95 shadow-2xl sm:max-w-sm"
            >
              <div className="flex items-center justify-between border-b border-[#9e6730]/35 px-4 py-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#f7dcb4]">
                    Historial ({entries.length})
                  </h3>
                  <p className="text-[10px] font-mono text-emerald-300/80">EN VIVO</p>
                </div>
                <button
                  id="btn-close-log-mobile"
                  type="button"
                  onClick={onCloseMobile}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#9e6730]/45 bg-[#2a1b10] text-[#f7dcb4] hover:bg-[#3a2516]"
                  aria-label="Cerrar historial"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-3.5 text-xs">
                {reversed.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg border-l-2 bg-black/45 px-2.5 py-2 ${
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
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
