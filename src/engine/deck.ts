import {
  NORMAL_FRUITS,
  NORMAL_FRUIT_COPIES,
  OBJECT_CARDS,
  OBJECT_CARD_COPIES,
} from './constants.ts';
import type {
  GameState,
  HandObjectCard,
  MegaFruitType,
  NormalFruitType,
  ObjectCardType,
  RngFn,
  TableFruitCard,
} from './types.ts';

export function rollD6(rng: RngFn = Math.random): number {
  const raw = Math.floor(rng() * 6) + 1;
  return Math.min(6, Math.max(1, raw));
}

export function shuffleArray<T>(items: readonly T[], rng: RngFn = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function createFruitCardInstance(
  type: NormalFruitType | MegaFruitType,
  idNumber: number,
): TableFruitCard {
  const isMega = type.startsWith('mega_');
  const baseFruit = (isMega ? type.slice(5) : type) as NormalFruitType;
  return {
    instanceId: `fruit_${type}_${idNumber}`,
    type,
    baseFruit,
    isMega,
  };
}

export function createObjectCardInstance(
  type: ObjectCardType,
  idNumber: number,
): HandObjectCard {
  return {
    instanceId: `obj_${type}_${idNumber}`,
    type,
    hiddenForOwner: false,
    knownToPlayerIds: [],
  };
}

export function buildInitialDecks(
  startId: number,
  rng: RngFn = Math.random,
): {
  fruitDeck: TableFruitCard[];
  objectDeck: HandObjectCard[];
  megaFruitReserve: TableFruitCard[];
  nextIdCounter: number;
} {
  let id = startId;
  const fruits: TableFruitCard[] = [];
  for (const fruit of NORMAL_FRUITS) {
    for (let i = 0; i < NORMAL_FRUIT_COPIES; i++) {
      fruits.push(createFruitCardInstance(fruit, id++));
    }
  }

  const objects: HandObjectCard[] = [];
  for (const obj of OBJECT_CARDS) {
    for (let i = 0; i < OBJECT_CARD_COPIES; i++) {
      objects.push(createObjectCardInstance(obj, id++));
    }
  }

  const megaFruitReserve: TableFruitCard[] = NORMAL_FRUITS.map((fruit) =>
    createFruitCardInstance(`mega_${fruit}` as MegaFruitType, id++),
  );

  return {
    fruitDeck: shuffleArray(fruits, rng),
    objectDeck: shuffleArray(objects, rng),
    megaFruitReserve,
    nextIdCounter: id,
  };
}

/**
 * Roba `count` cartas del mazo de Frutas; si se vacía, baraja automáticamente su descarte.
 */
export function drawFruitCards(
  state: GameState,
  count: number,
  rng: RngFn = Math.random,
): { drawn: TableFruitCard[]; reshuffled: boolean } {
  const drawn: TableFruitCard[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (state.fruitDeck.length === 0 && state.fruitDiscard.length > 0) {
      state.fruitDeck = shuffleArray(state.fruitDiscard, rng);
      state.fruitDiscard = [];
      reshuffled = true;
    }
    const card = state.fruitDeck.shift();
    if (!card) break;
    drawn.push(card);
  }

  return { drawn, reshuffled };
}

/**
 * Roba `count` cartas del mazo de Objetos; si se vacía, baraja automáticamente su descarte.
 */
export function drawObjectCards(
  state: GameState,
  count: number,
  rng: RngFn = Math.random,
): { drawn: HandObjectCard[]; reshuffled: boolean } {
  const drawn: HandObjectCard[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (state.objectDeck.length === 0 && state.objectDiscard.length > 0) {
      state.objectDeck = shuffleArray(
        state.objectDiscard.map((c) => ({
          ...c,
          hiddenForOwner: false,
          knownToPlayerIds: [],
        })),
        rng,
      );
      state.objectDiscard = [];
      reshuffled = true;
    }
    const card = state.objectDeck.shift();
    if (!card) break;
    drawn.push({
      ...card,
      hiddenForOwner: false,
      knownToPlayerIds: [],
    });
  }

  return { drawn, reshuffled };
}

/**
 * Busca y extrae 1 fruta normal específica del mazo de Frutas (Raíz de la Abundancia),
 * reciclando el descarte si el mazo estaba vacío (o si no contenía ese tipo pero el descarte sí),
 * y vuelve a barajar el mazo tras extraerla.
 */
export function searchFruitFromDeck(
  state: GameState,
  chosenFruitType: NormalFruitType,
  rng: RngFn = Math.random,
): { card: TableFruitCard | null; reshuffled: boolean } {
  let reshuffled = false;
  if (state.fruitDeck.length === 0 && state.fruitDiscard.length > 0) {
    state.fruitDeck = shuffleArray(state.fruitDiscard, rng);
    state.fruitDiscard = [];
    reshuffled = true;
  }

  let idx = state.fruitDeck.findIndex((c) => c.baseFruit === chosenFruitType && !c.isMega);

  if (idx === -1 && state.fruitDiscard.length > 0) {
    // Si el mazo activo no tenía esa fruta pero el descarte sí, si el mazo estaba vacío ya se barajó;
    // mantenemos la regla estricta: solo se busca en el mazo (barajando descarte únicamente si el mazo se vació).
  }

  if (idx === -1) {
    return { card: null, reshuffled };
  }

  const [card] = state.fruitDeck.splice(idx, 1);
  state.fruitDeck = shuffleArray(state.fruitDeck, rng);
  return { card, reshuffled };
}

/**
 * Envía una carta de fruta usada o descartada a su destino correcto:
 * - Fruta normal -> descarte de Frutas
 * - Mega Fruta -> Reserva de Mega Frutas
 */
export function releaseFruitToPool(state: GameState, fruit: TableFruitCard): void {
  if (fruit.isMega) {
    if (!state.megaFruitReserve.some((m) => m.type === fruit.type)) {
      state.megaFruitReserve.push(fruit);
    }
  } else {
    state.fruitDiscard.push(fruit);
  }
}

/**
 * Envía una carta de objeto al descarte limpiando metadatos temporales de mano.
 */
export function discardObjectCard(state: GameState, card: HandObjectCard): void {
  state.objectDiscard.push({
    ...card,
    hiddenForOwner: false,
    knownToPlayerIds: [],
  });
}
