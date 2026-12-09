import { DRINK_RECIPES, DRINK_TYPES } from './constants.ts';
import type {
  DrinkType,
  HandObjectCard,
  NormalFruitType,
  PlayerState,
  TableFruitCard,
} from './types.ts';

export interface ValidRecipeCombination {
  drink: DrinkType;
  pattern: 'THREE_EQUAL' | 'FOUR_DIFFERENT' | 'SINGLE_FRUIT';
  fruitInstanceIds: string[];
  ingredientCardId?: string;
  label: string;
}

/**
 * Verifica si un conjunto exacto de frutas seleccionadas (sin cartas sobrantes innecesarias)
 * satisface el patrón de "3 frutas iguales" considerando que cada Mega Fruta vale por 2 iguales.
 */
export function isValidThreeEqualSelection(fruits: readonly TableFruitCard[]): boolean {
  if (fruits.length === 0) return false;
  const targetType = fruits[0].baseFruit;
  if (!fruits.every((f) => f.baseFruit === targetType)) {
    return false;
  }

  // Suma de valor: Fruta normal = 1, Mega Fruta = 2
  const totalUnits = fruits.reduce((acc, f) => acc + (f.isMega ? 2 : 1), 0);
  if (totalUnits < 3) return false;

  // Evitar sobrepago innecesario: si quitando alguna carta el grupo sigue sumando >= 3, sobran frutas.
  for (let i = 0; i < fruits.length; i++) {
    const unitsWithoutI = totalUnits - (fruits[i].isMega ? 2 : 1);
    if (unitsWithoutI >= 3) {
      return false;
    }
  }
  return true;
}

/**
 * Verifica si un conjunto exacto de frutas seleccionadas satisface "4 frutas diferentes".
 * Nota: Una Mega Fruta cuenta como 2 frutas de su MISMO tipo, por lo que aporta 1 solo tipo distinto.
 */
export function isValidFourDifferentSelection(fruits: readonly TableFruitCard[]): boolean {
  if (fruits.length !== 4) return false;
  const distinctTypes = new Set<NormalFruitType>(fruits.map((f) => f.baseFruit));
  return distinctTypes.size === 4;
}

/**
 * Valida una selección explícita de bebida + frutas de la mesa + ingrediente opcional de la mano.
 */
export function validateRecipeSelection(
  drink: DrinkType,
  selectedFruits: readonly TableFruitCard[],
  selectedIngredient: HandObjectCard | null,
): { valid: boolean; reason?: string } {
  const recipe = DRINK_RECIPES[drink];

  if (recipe.requiredIngredient !== null) {
    if (!selectedIngredient) {
      return {
        valid: false,
        reason: `${recipe.name} requiere 1 carta revelada de ${
          recipe.requiredIngredient === 'leche' ? 'Leche' : 'Azúcar'
        } en tu mano.`,
      };
    }
    if (selectedIngredient.hiddenForOwner) {
      return {
        valid: false,
        reason: 'No puedes usar como ingrediente una carta oculta por Rata Ciega.',
      };
    }
    if (selectedIngredient.type !== recipe.requiredIngredient) {
      return {
        valid: false,
        reason: `Ingrediente incorrecto para ${recipe.name}.`,
      };
    }
  } else if (selectedIngredient !== null) {
    return {
      valid: false,
      reason: `${recipe.name} no utiliza ingredientes de objeto.`,
    };
  }

  if (recipe.allowsSingleFruit) {
    if (selectedFruits.length === 1) {
      return { valid: true };
    }
    return { valid: false, reason: 'Jugo requiere exactamente 1 fruta.' };
  }

  const matchesThreeEqual =
    recipe.allowsThreeEqual && isValidThreeEqualSelection(selectedFruits);
  const matchesFourDiff =
    recipe.allowsFourDifferent && isValidFourDifferentSelection(selectedFruits);

  if (matchesThreeEqual || matchesFourDiff) {
    return { valid: true };
  }

  return {
    valid: false,
    reason: `Las frutas seleccionadas no cumplen la receta de ${recipe.name} (${recipe.requirementText}).`,
  };
}

/**
 * Descubre combinaciones válidas para todas las recetas que un jugador puede iniciar ahora mismo.
 */
export function findAvailableRecipesForPlayer(
  player: PlayerState,
): ValidRecipeCombination[] {
  if (player.blender.inProgress !== null || player.blender.isBlockedFromStarting) {
    return [];
  }

  const results: ValidRecipeCombination[] = [];
  const fruits = player.tableFruits;

  const revealedMilk = player.hand.find((c) => !c.hiddenForOwner && c.type === 'leche');
  const revealedSugar = player.hand.find((c) => !c.hiddenForOwner && c.type === 'azucar');

  // Agrupar frutas por tipo base para detectar 3 iguales (3 normales, o 1 Mega + 1 normal)
  const byBase = new Map<NormalFruitType, TableFruitCard[]>();
  for (const f of fruits) {
    const list = byBase.get(f.baseFruit) ?? [];
    list.push(f);
    byBase.set(f.baseFruit, list);
  }

  const threeEqualSets: { base: NormalFruitType; ids: string[] }[] = [];
  for (const [base, list] of byBase.entries()) {
    const mega = list.find((c) => c.isMega);
    const normals = list.filter((c) => !c.isMega);
    if (mega && normals.length >= 1) {
      threeEqualSets.push({ base, ids: [mega.instanceId, normals[0].instanceId] });
    }
    if (normals.length >= 3) {
      threeEqualSets.push({
        base,
        ids: [normals[0].instanceId, normals[1].instanceId, normals[2].instanceId],
      });
    }
  }

  // Detectar al menos un conjunto de 4 frutas diferentes (prefiriendo frutas normales antes que Mega Frutas)
  const onePerType: TableFruitCard[] = [];
  for (const [, list] of byBase.entries()) {
    const normal = list.find((c) => !c.isMega);
    onePerType.push(normal ?? list[0]);
  }
  // Ordenar para usar normales primero
  onePerType.sort((a, b) => Number(a.isMega) - Number(b.isMega));
  const fourDiffIds =
    onePerType.length >= 4 ? onePerType.slice(0, 4).map((f) => f.instanceId) : null;

  for (const drink of DRINK_TYPES) {
    const meta = DRINK_RECIPES[drink];

    if (meta.requiredIngredient === 'leche' && !revealedMilk) continue;
    if (meta.requiredIngredient === 'azucar' && !revealedSugar) continue;

    const ingredientCardId =
      meta.requiredIngredient === 'leche'
        ? revealedMilk?.instanceId
        : meta.requiredIngredient === 'azucar'
          ? revealedSugar?.instanceId
          : undefined;

    if (meta.allowsThreeEqual) {
      for (const eq of threeEqualSets) {
        results.push({
          drink,
          pattern: 'THREE_EQUAL',
          fruitInstanceIds: eq.ids,
          ingredientCardId,
          label: `${meta.name} (3x ${eq.base})`,
        });
      }
    }

    if (meta.allowsFourDifferent && fourDiffIds) {
      results.push({
        drink,
        pattern: 'FOUR_DIFFERENT',
        fruitInstanceIds: fourDiffIds,
        ingredientCardId,
        label: `${meta.name} (4 frutas distintas)`,
      });
    }

    if (meta.allowsSingleFruit && fruits.length > 0) {
      // Preferir fruta normal con menor cantidad repetida para Jugo
      const sortedForJuice = [...fruits].sort((a, b) => {
        if (a.isMega !== b.isMega) return Number(a.isMega) - Number(b.isMega);
        const countA = (byBase.get(a.baseFruit) ?? []).reduce(
          (s, c) => s + (c.isMega ? 2 : 1),
          0,
        );
        const countB = (byBase.get(b.baseFruit) ?? []).reduce(
          (s, c) => s + (c.isMega ? 2 : 1),
          0,
        );
        return countA - countB;
      });

      results.push({
        drink,
        pattern: 'SINGLE_FRUIT',
        fruitInstanceIds: [sortedForJuice[0].instanceId],
        ingredientCardId,
        label: `${meta.name} (Azúcar + 1 fruta)`,
      });
    }
  }

  return results;
}
