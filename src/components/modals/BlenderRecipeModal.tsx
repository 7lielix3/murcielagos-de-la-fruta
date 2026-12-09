import React, { useMemo, useState } from 'react';
import { DRINK_RECIPES, DRINK_TYPES, FRUIT_NAMES, OBJECT_CARD_META } from '../../engine/constants.ts';
import { findAvailableRecipesForPlayer, validateRecipeSelection } from '../../engine/recipes.ts';
import type { DrinkType, PlayerState } from '../../engine/types.ts';
import { CardArtwork } from '../CardArtwork.tsx';

interface BlenderRecipeModalProps {
  isOpen: boolean;
  player: PlayerState;
  onClose: () => void;
  onStartBlender: (
    drink: DrinkType,
    fruitInstanceIds: string[],
    ingredientCardId?: string,
  ) => void;
}

export const BlenderRecipeModal: React.FC<BlenderRecipeModalProps> = ({
  isOpen,
  player,
  onClose,
  onStartBlender,
}) => {
  const [selectedDrink, setSelectedDrink] = useState<DrinkType>('agua_fruta');
  const [selectedFruitIds, setSelectedFruitIds] = useState<string[]>([]);

  const quickCombos = useMemo(
    () => findAvailableRecipesForPlayer(player),
    [player],
  );

  if (!isOpen) return null;

  const recipe = DRINK_RECIPES[selectedDrink];
  const requiredIngredientCard =
    recipe.requiredIngredient !== null
      ? player.hand.find(
          (c) => !c.hiddenForOwner && c.type === recipe.requiredIngredient,
        ) ?? null
      : null;

  const selectedFruits = player.tableFruits.filter((f) =>
    selectedFruitIds.includes(f.instanceId),
  );

  const manualValidation = validateRecipeSelection(
    selectedDrink,
    selectedFruits,
    requiredIngredientCard,
  );

  const toggleFruit = (id: string) => {
    setSelectedFruitIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blender-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-2xl border border-amber-600/50 bg-[#1b120b] shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 px-4 py-4">
          <h3 id="blender-modal-title" className="font-display text-lg font-bold text-amber-300">
            🍹 Preparar Bebida en tu Licuadora
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-[#2b1d12] px-3.5 py-2 text-xs font-semibold text-stone-300 hover:bg-[#3d2818]"
          >
            Cerrar
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          {/* Quick 1-touch combos */}
          {quickCombos.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-emerald-300 uppercase tracking-wide">
                ⚡ Recetas listas en 1 toque
              </p>
              <div className="space-y-2.5">
                {quickCombos.map((combo, idx) => {
                  const meta = DRINK_RECIPES[combo.drink];
                  const usedNames = combo.fruitInstanceIds
                    .map((fid) => {
                      const f = player.tableFruits.find((tf) => tf.instanceId === fid);
                      return f ? FRUIT_NAMES[f.type] : '';
                    })
                    .join(' + ');
                  return (
                    <button
                      key={`${combo.drink}_${idx}`}
                      type="button"
                      onClick={() => {
                        onStartBlender(
                          combo.drink,
                          combo.fruitInstanceIds,
                          combo.ingredientCardId,
                        );
                        onClose();
                      }}
                      className="min-h-[56px] flex w-full items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-[#2b1d12] p-3 text-left transition hover:border-amber-400 hover:bg-[#3d2818]"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <CardArtwork assetId={combo.drink} className="h-16 w-12 shrink-0" compact />
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-amber-200">
                            {meta.name}
                          </p>
                          <p className="truncate text-xs text-stone-300">
                            {usedNames}
                            {meta.requiredIngredient
                              ? ` + ${OBJECT_CARD_META[meta.requiredIngredient].name}`
                              : ''}
                          </p>
                          <p className="font-mono text-[11px] text-emerald-300">
                            {meta.turns} turno(s) • +{meta.points} pt{meta.points === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                      <span className="min-h-[44px] flex items-center justify-center rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400">
                        Licuar
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Manual Selector */}
          <div className="space-y-3.5 border-t border-stone-800 pt-4">
            <p className="text-xs font-bold text-stone-300 uppercase tracking-wide">
              🛠️ Selector manual de recetas
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {DRINK_TYPES.map((dt) => {
                const r = DRINK_RECIPES[dt];
                const active = selectedDrink === dt;
                return (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => {
                      setSelectedDrink(dt);
                      setSelectedFruitIds([]);
                    }}
                    className={`min-h-[56px] rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-stone-700 bg-[#2b1d12] hover:border-stone-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-100">{r.name}</span>
                      <span className="font-mono text-[11px] font-bold text-amber-300">
                        {r.points}pt/{r.turns}t
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-400">{r.requirementText}</p>
                  </button>
                );
              })}
            </div>

            {recipe.requiredIngredient && (
              <div
                className={`rounded-xl p-3 text-xs font-semibold ${
                  requiredIngredientCard
                    ? 'bg-emerald-950/70 text-emerald-200 border border-emerald-800'
                    : 'bg-rose-950/60 text-rose-200 border border-rose-800'
                }`}
              >
                Ingrediente necesario ({OBJECT_CARD_META[recipe.requiredIngredient].name}):{' '}
                <strong>
                  {requiredIngredientCard ? 'Disponible ✓' : 'Falta esta carta revelada en mano'}
                </strong>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs text-stone-300">
                Selecciona las frutas de tu mesa:
              </p>
              <div className="flex flex-wrap gap-2.5">
                {player.tableFruits.map((fruit) => {
                  const chosen = selectedFruitIds.includes(fruit.instanceId);
                  return (
                    <button
                      key={fruit.instanceId}
                      type="button"
                      onClick={() => toggleFruit(fruit.instanceId)}
                      className={`min-h-[48px] flex w-18 flex-col items-center justify-center rounded-xl border p-1.5 transition ${
                        chosen
                          ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/50'
                          : 'border-stone-700 bg-[#2b1d12]'
                      }`}
                    >
                      <CardArtwork assetId={fruit.type} className="h-16 w-12" compact />
                      <span className="mt-1 truncate text-[10px] font-semibold text-stone-200">
                        {FRUIT_NAMES[fruit.type]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={!manualValidation.valid}
              onClick={() => {
                onStartBlender(
                  selectedDrink,
                  selectedFruitIds,
                  requiredIngredientCard?.instanceId,
                );
                onClose();
              }}
              className={`min-h-[48px] w-full rounded-xl py-3.5 text-xs font-bold transition ${
                manualValidation.valid
                  ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                  : 'cursor-not-allowed bg-stone-800 text-stone-500'
              }`}
            >
              {manualValidation.valid
                ? `Iniciar ${recipe.name} en Licuadora`
                : manualValidation.reason}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
