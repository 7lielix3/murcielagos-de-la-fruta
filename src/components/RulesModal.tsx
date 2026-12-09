import React, { useState } from 'react';
import {
  DRINK_RECIPES,
  DRINK_TYPES,
  OBJECT_CARDS,
  OBJECT_CARD_META,
} from '../engine/constants.ts';
import { CardArtwork } from './CardArtwork.tsx';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<'recetas' | 'objetos' | 'flujo'>('recetas');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-2xl border border-emerald-900/70 bg-[#0d1a15] shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-emerald-900/60 px-4 py-3.5">
          <h2 id="rules-modal-title" className="font-display text-lg font-bold text-amber-300">
            Guía Oficial — Murciélagos de la Fruta
          </h2>
          <button
            id="btn-close-rules"
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-950/80 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900"
          >
            Cerrar
          </button>
        </div>

        <div className="flex gap-1.5 border-b border-emerald-900/50 px-4 py-2.5 text-xs font-semibold">
          <button
            id="tab-rules-recetas"
            type="button"
            onClick={() => setTab('recetas')}
            className={`rounded-lg px-3 py-1.5 transition ${
              tab === 'recetas'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-emerald-950/70 text-emerald-200'
            }`}
          >
            Recetas (4)
          </button>
          <button
            id="tab-rules-objetos"
            type="button"
            onClick={() => setTab('objetos')}
            className={`rounded-lg px-3 py-1.5 transition ${
              tab === 'objetos'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-emerald-950/70 text-emerald-200'
            }`}
          >
            Objetos (20)
          </button>
          <button
            id="tab-rules-flujo"
            type="button"
            onClick={() => setTab('flujo')}
            className={`rounded-lg px-3 py-1.5 transition ${
              tab === 'flujo'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-emerald-950/70 text-emerald-200'
            }`}
          >
            Flujo de Turno
          </button>
        </div>

        <div className="overflow-y-auto p-4 text-sm leading-relaxed text-stone-200">
          {tab === 'recetas' && (
            <div className="space-y-3">
              <p className="text-xs text-emerald-200/80">
                El primer jugador en reunir <strong>3 puntos</strong> en bebidas terminadas gana inmediatamente. Cada <strong>Mega Fruta</strong> cuenta como <strong>2 frutas iguales</strong>.
              </p>
              {DRINK_TYPES.map((dt) => {
                const r = DRINK_RECIPES[dt];
                return (
                  <div
                    key={dt}
                    className="flex items-center gap-3 rounded-xl border border-emerald-900/60 bg-[#12241d] p-3"
                  >
                    <CardArtwork assetId={dt} className="h-16 w-12 shrink-0" compact />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-amber-200">{r.name}</span>
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                          {r.points} pt{r.points === 1 ? '' : 's'} • {r.turns}t
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-emerald-300">
                        {r.requirementText}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-300">{r.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'objetos' && (
            <div className="space-y-2.5">
              {OBJECT_CARDS.map((objId) => {
                const meta = OBJECT_CARD_META[objId];
                return (
                  <div
                    key={objId}
                    className="flex items-start gap-3 rounded-xl border border-emerald-900/50 bg-[#12241d] p-2.5"
                  >
                    <CardArtwork assetId={objId} className="h-14 w-10 shrink-0" compact />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-semibold text-stone-100">{meta.name}</span>
                        <span className="rounded bg-emerald-950 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                          {meta.usageBadge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-stone-300">{meta.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'flujo' && (
            <ol className="list-decimal space-y-2.5 pl-4 text-xs text-stone-200">
              <li>
                <strong>Preparación:</strong> 1 humano contra 2 bots. Todos inician con 1 Licuadora permanente y 1 fruta visible en mesa.
              </li>
              <li>
                <strong>Inicio de tu turno:</strong> Si tu licuadora tenía una bebida en proceso (y no fue pausada), su contador baja en 1; al llegar a 0 se completa. Si sufres <em>Rata Ciega</em>, puedes revelar 1 carta oculta de tu mano gratis.
              </li>
              <li>
                <strong>Fase de robo:</strong> Robas <strong>1 fruta</strong> (visible a tu mesa) y <strong>1 objeto</strong> (oculto a tu mano), más cualquier fruta extra pendiente de <em>Abono</em> o <em>Fertilizante</em>.
              </li>
              <li>
                <strong>1 Acción máxima:</strong> Puedes jugar 1 carta de objeto, <strong>o</strong> iniciar 1 bebida en tu licuadora, <strong>o</strong> beber 1 <em>Jugo</em> de tu mesa (+2 cartas), <strong>o</strong> pasar.
              </li>
              <li>
                <strong>Reacciones fuera de turno:</strong> <em>Batería</em> bloquea <em>Tormenta Eléctrica</em> / <em>Desconexión</em>; <em>Ajo</em> puede bloquear <em>Vampiro</em>; y <em>Jugo</em> sirve de escudo ante <em>Golpe de Calor</em>.
              </li>
            </ol>
          )}
        </div>
      </div>
    </div>
  );
};
