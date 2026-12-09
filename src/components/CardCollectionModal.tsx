import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Sparkles, X } from 'lucide-react';
import {
  DRINK_RECIPES,
  DRINK_TYPES,
  FRUIT_NAMES,
  MEGA_FRUITS,
  NORMAL_FRUITS,
  OBJECT_CARDS,
  OBJECT_CARD_META,
} from '../engine/constants.ts';
import type { CardAssetId, ObjectCardType } from '../engine/types.ts';
import { CardArtwork } from './CardArtwork.tsx';

type CollectionFilter = 'todas' | 'frutas' | 'mega' | 'bebidas' | 'objetos';

interface CollectionItem {
  id: CardAssetId;
  name: string;
  category: Exclude<CollectionFilter, 'todas'>;
  categoryLabel: string;
  badge: string;
  description: string;
  howToApply: string;
}

const OBJECT_HOW_TO_APPLY: Record<ObjectCardType, string> = {
  azucar: 'Consérvala en tu mano oculta y combínala con 1 fruta en tu Licuadora para preparar un Jugo (1 turno).',
  leche: 'Consérvala en tu mano oculta y combínala con 3 frutas iguales o 4 diferentes en tu Licuadora para lograr un Batido (2 puntos).',
  abono: 'Juégala en tu fase de acción: elige 1 fruta de tu mesa para descartarla y en tu próximo turno robarás +2 frutas extra.',
  fertilizante: 'Juégala en tu fase de acción: lanza el dado 1d6 y suma floor(dado / 2) frutas extra al inicio de tu próximo turno.',
  hormonas_vegetales: 'Juégala en tu fase de acción para elegir 1 Mega Fruta disponible de la reserva y ponerla directamente en tu mesa visible.',
  raiz_abundancia: 'Juégala en tu fase de acción: elige entre buscar 1 fruta específica en el mazo o robar 2 frutas al azar.',
  bateria: 'No se juega en tu turno. Cuando un rival lance Tormenta Eléctrica o Desconexión, aparecerá una alerta para usarla como Reacción y proteger tu licuadora.',
  pesticida: 'Juégala en tu fase de acción: hasta que te vuelva a tocar el turno, tus frutas y tu licuadora son inmunes a objetos rivales.',
  ajo: 'Úsala en tu turno para destruir la bebida en proceso de un rival, o guárdala en mano para usarla como Reacción y bloquear un ataque de Vampiro.',
  ecolocalizacion: 'Juégala en tu fase de acción: lanza 1d6 para espiar esa cantidad de cartas ocultas de un rival, o revelar las tuyas si sufres Rata Ciega.',
  rata_ciega: 'Juégala sobre un rival: su mano de objetos se voltea y revuelve. Solo podrá revelar 1 carta gratis al inicio de cada turno (o usar Ecolocalización).',
  tormenta_electrica: 'Juégala en tu fase de acción: pausa 1 turno todas las licuadoras activas de la mesa (sin perder ingredientes). Quien tenga Batería puede bloquearla.',
  desconexion: 'Juégala eligiendo a un rival con licuadora activa: su bebida se pausa 1 turno sin perder ingredientes, salvo que responda con Batería.',
  golpe_calor: 'Afecta a todos los jugadores: cada uno debe consumir 1 bebida terminada (puede usar Jugo como escudo sin perder puntos) o recibir estado "Sed".',
  plaga: 'Juégala en tu fase de acción eligiendo 1 fruta visible de un rival (sin Pesticida) para robarla y sumarla a tu propia mesa.',
  mosca_fruta: 'Juégala en tu fase de acción eligiendo 1 fruta visible de un rival (sin Pesticida) para enviarla al descarte.',
  moho: 'Elige un rival y lanza 1d6: debe descartar esa cantidad de frutas. Si el dado supera sus frutas, el afectado elige a otro jugador para descartar el excedente.',
  vampiro: 'Juégala eligiendo a un rival: perderá su próximo turno completo, a menos que reaccione con una carta de Ajo.',
  cambio: 'Juégala en tu fase de acción: elige 1 fruta tuya y 1 de un rival (sin Pesticida) para intercambiarlas de inmediato, sin negociación.',
  trueque: 'Propón cambiar 1 fruta tuya por 1 de un rival. Si el rival rechaza el trato, no pierdes la carta ni tu acción de turno.',
};

function buildCollection(): CollectionItem[] {
  const items: CollectionItem[] = [];

  for (const fruit of NORMAL_FRUITS) {
    items.push({
      id: fruit,
      name: FRUIT_NAMES[fruit],
      category: 'frutas',
      categoryLabel: 'Fruta Normal',
      badge: '5 copias en mazo',
      description: `Fruta básica del bosque (${FRUIT_NAMES[fruit]}). Queda visible en tu mesa al robarla.`,
      howToApply:
        'Úsala desde tu mesa visible al iniciar una bebida en la Licuadora (3 iguales para Agua/Pulpa/Batido, 4 distintas para Agua/Batido, o 1 + Azúcar para Jugo).',
    });
  }

  for (const mega of MEGA_FRUITS) {
    const baseName = FRUIT_NAMES[mega].replace(/^Mega\s+/i, '');
    items.push({
      id: mega,
      name: FRUIT_NAMES[mega],
      category: 'mega',
      categoryLabel: 'Mega Fruta',
      badge: 'Reserva • Vale ×2',
      description: `Fruta gigante de la reserva especial. Cuenta automáticamente como 2 frutas de ${baseName}.`,
      howToApply:
        'Solo se obtiene jugando Hormonas Vegetales. En la Licuadora cubre 2 de las 3 frutas iguales de una receta, acelerando muchísimo Pulpa o Batido.',
    });
  }

  items.push({
    id: 'licuadora',
    name: 'Licuadora',
    category: 'bebidas',
    categoryLabel: 'Base Permanente',
    badge: '1 por jugador',
    description: 'Tu estación permanente en la mesa. Solo puede preparar 1 bebida a la vez.',
    howToApply:
      'En tu fase de acción puedes cargar ingredientes para iniciar una bebida. Al volver tu turno (si no fue pausada), baja en 1 el contador; al llegar a 0 se completa.',
  });

  for (const drink of DRINK_TYPES) {
    const recipe = DRINK_RECIPES[drink];
    items.push({
      id: drink,
      name: recipe.name,
      category: 'bebidas',
      categoryLabel: 'Bebida',
      badge: `${recipe.points} pt${recipe.points === 1 ? '' : 's'} • ${recipe.turns}t`,
      description: recipe.description,
      howToApply: `Requisitos: ${recipe.requirementText}. Tarda ${recipe.turns} turno${recipe.turns === 1 ? '' : 's'} en la Licuadora.${
        drink === 'jugo'
          ? ' Queda en tu mesa como escudo ante Golpe de Calor o para beberlo y robar +2 cartas.'
          : ' Al completarse suma puntos directos hacia la meta de 3 puntos (salvo que tengas Sed).'
      }`,
    });
  }

  for (const obj of OBJECT_CARDS) {
    const meta = OBJECT_CARD_META[obj];
    items.push({
      id: obj,
      name: meta.name,
      category: 'objetos',
      categoryLabel: `Objeto • ${meta.category}`,
      badge: `3 copias • ${meta.usageBadge}`,
      description: meta.description,
      howToApply: OBJECT_HOW_TO_APPLY[obj],
    });
  }

  return items;
}

const FILTER_TABS: { id: CollectionFilter; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'frutas', label: 'Frutas' },
  { id: 'mega', label: 'Mega Frutas' },
  { id: 'bebidas', label: 'Bebidas' },
  { id: 'objetos', label: 'Objetos' },
];

interface CardCollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CardCollectionModal: React.FC<CardCollectionModalProps> = ({ isOpen, onClose }) => {
  const [filter, setFilter] = useState<CollectionFilter>('todas');
  const [selectedCard, setSelectedCard] = useState<CollectionItem | null>(null);

  const allCards = useMemo(() => buildCollection(), []);
  const filteredCards = useMemo(
    () => (filter === 'todas' ? allCards : allCards.filter((c) => c.category === filter)),
    [allCards, filter],
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="collection-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="collection-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 36, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 28, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-3xl border border-[#9e6730]/50 bg-[#22160d] shadow-2xl sm:rounded-3xl"
          >
            {/* Cabecera */}
            <div className="flex items-center justify-between border-b border-[#9e6730]/35 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3d2818] text-amber-300 border border-[#9e6730]/40">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="collection-modal-title"
                    className="font-display text-lg font-bold text-[#f7dcb4]"
                  >
                    Colección de Cartas
                  </h2>
                  <p className="text-[11px] text-amber-200/70">
                    {filteredCards.length} carta{filteredCards.length === 1 ? '' : 's'} • Toca cualquiera para ampliarla
                  </p>
                </div>
              </div>
              <button
                id="btn-close-collection"
                type="button"
                onClick={onClose}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#9e6730]/45 bg-[#322013] text-[#f7dcb4] transition hover:bg-[#462d1b]"
                aria-label="Cerrar colección"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Filtros táctiles */}
            <div className="flex gap-2 overflow-x-auto border-b border-[#9e6730]/25 px-4 py-3 no-scrollbar sm:px-5">
              {FILTER_TABS.map((tab) => {
                const count =
                  tab.id === 'todas'
                    ? allCards.length
                    : allCards.filter((c) => c.category === tab.id).length;
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[44px] shrink-0 rounded-xl border px-3.5 text-xs font-bold whitespace-nowrap transition ${
                      active
                        ? 'border-amber-400 bg-amber-500 text-stone-950 shadow-md'
                        : 'border-[#9e6730]/40 bg-[#2e1e12] text-[#f7dcb4]/85 hover:border-amber-500/60'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className={active ? 'text-stone-900/75' : 'text-amber-300/70'}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Galería */}
            <div className="grid grid-cols-2 gap-3 overflow-y-auto p-4 sm:grid-cols-3 md:grid-cols-4 sm:p-5">
              {filteredCards.map((card) => (
                <motion.button
                  key={card.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setSelectedCard(card)}
                  className="group flex flex-col items-center rounded-2xl p-1.5 text-center transition hover:bg-[#352215]/70 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <CardArtwork
                    assetId={card.id}
                    alt={card.name}
                    className="aspect-[2/3] w-full"
                  />
                  <span className="mt-1.5 line-clamp-1 text-xs font-bold text-[#f7dcb4] group-hover:text-amber-300">
                    {card.name}
                  </span>
                  <span className="text-[10px] font-medium text-amber-200/65">
                    {card.badge}
                  </span>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Modal de carta ampliada */}
          <AnimatePresence>
            {selectedCard && (
              <motion.div
                key="card-zoom-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedCard(null);
                }}
                className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
                role="dialog"
                aria-modal="true"
                aria-label={selectedCard.name}
              >
                <motion.div
                  initial={{ scale: 0.9, opacity: 0, y: 16 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.92, opacity: 0, y: 12 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex max-h-[90vh] w-full max-w-sm flex-col overflow-y-auto rounded-3xl border border-[#9e6730]/60 bg-[#24170e] p-5 shadow-2xl"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-lg bg-[#1f3a24] px-2.5 py-0.5 text-[11px] font-bold text-emerald-200 border border-emerald-700/40">
                        {selectedCard.categoryLabel}
                      </span>
                      <h3 className="mt-1 font-display text-xl font-bold text-[#f7dcb4]">
                        {selectedCard.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCard(null)}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#9e6730]/45 bg-[#322013] text-[#f7dcb4] hover:bg-[#462d1b]"
                      aria-label="Cerrar detalle de carta"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Arte limpio ampliado sin doble marco */}
                  <div className="my-4 flex justify-center">
                    <CardArtwork
                      assetId={selectedCard.id}
                      alt={selectedCard.name}
                      className="aspect-[2/3] w-52 max-w-full"
                    />
                  </div>

                  <div className="space-y-3 text-left">
                    <div className="rounded-2xl border border-[#9e6730]/35 bg-[#312014] p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        Descripción • {selectedCard.badge}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#f7dcb4]/90">
                        {selectedCard.description}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-emerald-700/40 bg-[#1a2f1e] p-3">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        <BookOpen className="h-3.5 w-3.5" />
                        Cómo se aplica
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-emerald-100/90">
                        {selectedCard.howToApply}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedCard(null)}
                    className="mt-4 min-h-[48px] w-full rounded-xl bg-amber-500 text-sm font-bold text-stone-950 transition hover:bg-amber-400 active:scale-[0.98]"
                  >
                    Volver a la Colección
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
