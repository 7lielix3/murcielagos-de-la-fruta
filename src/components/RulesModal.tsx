import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CupSoda, Eye, EyeOff, RefreshCw, Shield, X } from 'lucide-react';
import { DRINK_RECIPES, DRINK_TYPES } from '../engine/constants.ts';
import { CardArtwork } from './CardArtwork.tsx';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<'resumen' | 'zonas' | 'recetas'>('resumen');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="rules-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rules-modal-title"
        >
          <motion.div
            initial={{ y: 32, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl border border-[#9e6730]/50 bg-[#22160d] shadow-2xl sm:rounded-3xl"
          >
            {/* Cabecera */}
            <div className="flex items-center justify-between border-b border-[#9e6730]/35 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-700/40 bg-[#1f3a24] text-emerald-300">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="rules-modal-title"
                    className="font-display text-lg font-bold text-[#f7dcb4]"
                  >
                    Cómo Jugar
                  </h2>
                  <p className="text-[11px] text-amber-200/70">
                    Primero en llegar a 3 puntos en bebidas gana
                  </p>
                </div>
              </div>
              <button
                id="btn-close-rules"
                type="button"
                onClick={onClose}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#9e6730]/45 bg-[#322013] text-[#f7dcb4] transition hover:bg-[#462d1b]"
                aria-label="Cerrar reglas"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Pestañas táctiles */}
            <div className="grid grid-cols-3 gap-1.5 border-b border-[#9e6730]/25 px-4 py-3 text-xs font-bold sm:px-5">
              <button
                id="tab-rules-flujo"
                type="button"
                onClick={() => setTab('resumen')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 transition ${
                  tab === 'resumen'
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-[#9e6730]/35 bg-[#2e1e12] text-[#f7dcb4]/85'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>Turno</span>
              </button>
              <button
                id="tab-rules-zonas"
                type="button"
                onClick={() => setTab('zonas')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 transition ${
                  tab === 'zonas'
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-[#9e6730]/35 bg-[#2e1e12] text-[#f7dcb4]/85'
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>Mesa / Mano</span>
              </button>
              <button
                id="tab-rules-recetas"
                type="button"
                onClick={() => setTab('recetas')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 transition ${
                  tab === 'recetas'
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-[#9e6730]/35 bg-[#2e1e12] text-[#f7dcb4]/85'
                }`}
              >
                <CupSoda className="h-3.5 w-3.5 shrink-0" />
                <span>Recetas</span>
              </button>
            </div>

            {/* Contenido */}
            <div className="overflow-y-auto p-4 text-sm leading-relaxed text-[#f7dcb4]/90 sm:p-5">
              {tab === 'resumen' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[#9e6730]/35 bg-[#2e1e12] p-3.5">
                    <h3 className="font-display text-sm font-bold text-amber-300">
                      Flujo de cada turno
                    </h3>
                    <ol className="mt-2 list-decimal space-y-2 pl-4 text-xs text-[#f7dcb4]/90">
                      <li>
                        <strong>Avanza tu Licuadora:</strong> si tenías una bebida en proceso y no fue pausada, su contador baja en 1. Al llegar a 0 se completa y suma puntos.
                      </li>
                      <li>
                        <strong>Efecto Rata Ciega (si lo sufres):</strong> antes de jugar puedes revelar 1 carta oculta de tu mano gratis.
                      </li>
                      <li>
                        <strong>Robo automático:</strong> robas <strong>1 Fruta</strong> (visible en tu mesa) y <strong>1 Objeto</strong> (oculto en tu mano), más frutas extra de <em>Abono</em> o <em>Fertilizante</em>.
                      </li>
                      <li>
                        <strong>Máximo 1 Acción:</strong> jugar <strong>1 Objeto</strong>, <em>o</em> iniciar <strong>1 Bebida</strong> en la Licuadora, <em>o</em> beber un <strong>Jugo</strong> (+2 cartas), <em>o</em> <strong>Pasar</strong>.
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-2xl border border-emerald-700/40 bg-[#1a2f1e] p-3.5">
                    <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-emerald-300">
                      <Shield className="h-4 w-4" />
                      Reacciones inmediatas (fuera de turno)
                    </h3>
                    <ul className="mt-1.5 space-y-1.5 text-xs text-emerald-100/90">
                      <li>
                        <strong>Batería:</strong> evita que <em>Tormenta Eléctrica</em> o <em>Desconexión</em> pausen tu licuadora.
                      </li>
                      <li>
                        <strong>Ajo:</strong> bloquea un ataque de <em>Vampiro</em> (o destruye una bebida rival en tu turno).
                      </li>
                      <li>
                        <strong>Jugo:</strong> sirve de escudo ante <em>Golpe de Calor</em> para no perder bebidas con puntos ni recibir <em>Sed</em>.
                      </li>
                    </ul>
                  </div>
                </div>
              )}

              {tab === 'zonas' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-emerald-700/45 bg-[#1a2f1e] p-4">
                    <div className="flex items-center gap-2 text-emerald-300">
                      <Eye className="h-4 w-4" />
                      <h3 className="font-display text-sm font-bold">
                        Mesa Visible (todos la ven)
                      </h3>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-emerald-100/90">
                      <li>
                        <strong>Frutas y Mega Frutas:</strong> todas tus frutas recolectadas están a la vista y pueden ser objetivo de <em>Plaga</em>, <em>Mosca</em>, <em>Moho</em>, <em>Cambio</em> o <em>Trueque</em>.
                      </li>
                      <li>
                        <strong>Licuadora permanente:</strong> muestra qué bebida estás preparando y cuántos turnos faltan (vulnerable a <em>Ajo</em> o <em>Desconexión</em>).
                      </li>
                      <li>
                        <strong>Bebidas terminadas y Jugo:</strong> muestran tus puntos acumulados (meta: 3 pts) y si tienes <em>Jugo</em> como escudo.
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#9e6730]/45 bg-[#2e1e12] p-4">
                    <div className="flex items-center gap-2 text-amber-300">
                      <EyeOff className="h-4 w-4" />
                      <h3 className="font-display text-sm font-bold">
                        Mano Oculta (solo tú la ves)
                      </h3>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-[#f7dcb4]/90">
                      <li>
                        <strong>Cartas de Objeto:</strong> ingredientes (<em>Leche</em>, <em>Azúcar</em>), defensas (<em>Batería</em>, <em>Pesticida</em>, <em>Ajo</em>), recolección y sabotajes permanecen secretos.
                      </li>
                      <li>
                        <strong>Espionaje y Ceguera:</strong> <em>Ecolocalización</em> permite espiar cartas rivales, mientras <em>Rata Ciega</em> voltea y mezcla tu propia mano.
                      </li>
                    </ul>
                  </div>
                </div>
              )}

              {tab === 'recetas' && (
                <div className="space-y-3">
                  <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    Meta: <strong>3 puntos</strong>. Recuerda que cada <strong>Mega Fruta</strong> cuenta como <strong>2 frutas iguales</strong>.
                  </p>

                  <div className="overflow-hidden rounded-2xl border border-[#9e6730]/40 bg-[#2b1c11]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#9e6730]/35 bg-[#382416] text-[11px] uppercase tracking-wider text-amber-300">
                        <tr>
                          <th className="px-3 py-2.5">Bebida</th>
                          <th className="px-2 py-2.5">Ingredientes</th>
                          <th className="px-2 py-2.5 text-center">Turnos</th>
                          <th className="px-3 py-2.5 text-right">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#9e6730]/20">
                        {DRINK_TYPES.map((dt) => {
                          const r = DRINK_RECIPES[dt];
                          return (
                            <tr key={dt} className="align-middle">
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-2">
                                  <CardArtwork
                                    assetId={dt}
                                    className="h-12 w-8 shrink-0"
                                    compact
                                  />
                                  <span className="font-bold text-[#f7dcb4]">{r.name}</span>
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-[11px] text-emerald-200/90">
                                {r.requirementText}
                              </td>
                              <td className="px-2 py-2.5 text-center font-mono text-amber-200">
                                {r.turns}t
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-amber-300">
                                {r.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
