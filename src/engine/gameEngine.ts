import {
  DRINK_RECIPES,
  FRUIT_NAMES,
  OBJECT_CARD_META,
  POINTS_TO_WIN,
} from './constants.ts';
import {
  buildInitialDecks,
  discardObjectCard,
  drawFruitCards,
  drawObjectCards,
  releaseFruitToPool,
  rollD6,
  searchFruitFromDeck,
  shuffleArray,
} from './deck.ts';
import { validateRecipeSelection } from './recipes.ts';
import type {
  EngineResult,
  GameCommand,
  GameLogCategory,
  GameState,
  NormalFruitType,
  PlayObjectPayload,
  PlayerState,
  RngFn,
} from './types.ts';

export interface CreateGameOptions {
  humanName?: string;
  botNames?: [string, string];
  startingPlayerIndex?: number;
}

export function getPlayerPoints(player: PlayerState): number {
  return player.completedDrinks.reduce((total, d) => total + d.points, 0);
}

export function getPlayerById(state: GameState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getActivePlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function getBlindCardCount(player: PlayerState): number {
  return player.hand.filter((c) => c.hiddenForOwner).length;
}

function addLog(
  state: GameState,
  category: GameLogCategory,
  message: string,
  extra?: { actorId?: string; diceRoll?: number },
): void {
  state.log.push({
    id: `log_${state.nextIdCounter++}`,
    turn: state.turnNumber,
    round: state.roundNumber,
    category,
    message,
    actorId: extra?.actorId,
    diceRoll: extra?.diceRoll,
  });
}

function createEmptyPlayer(
  id: string,
  name: string,
  isBot: boolean,
  botProfile?: 'tactical' | 'aggressive',
): PlayerState {
  return {
    id,
    name,
    isBot,
    botProfile,
    hasPermanentBlender: true,
    tableFruits: [],
    blender: {
      inProgress: null,
      isPaused: false,
      isBlockedFromStarting: false,
    },
    completedDrinks: [],
    hand: [],
    hasPesticide: false,
    hasThirst: false,
    skipNextTurn: false,
    pendingBonusFruits: 0,
  };
}

function performTurnStartDraws(
  state: GameState,
  player: PlayerState,
  rng: RngFn,
): void {
  const fruitDraw = drawFruitCards(state, 1, rng);
  if (fruitDraw.reshuffled) {
    addLog(state, 'system', '♻️ Se barajó el descarte de Frutas para formar un nuevo mazo.');
  }
  player.tableFruits.push(...fruitDraw.drawn);

  const objectDraw = drawObjectCards(state, 1, rng);
  if (objectDraw.reshuffled) {
    addLog(state, 'system', '♻️ Se barajó el descarte de Objetos para formar un nuevo mazo.');
  }
  player.hand.push(...objectDraw.drawn);

  const fruitDesc =
    fruitDraw.drawn.length > 0
      ? FRUIT_NAMES[fruitDraw.drawn[0].type]
      : 'ninguna fruta (mazo agotado)';
  const objDesc = objectDraw.drawn.length > 0 ? '1 objeto' : '0 objetos (mazo agotado)';

  addLog(
    state,
    'draw',
    `🦇 Turno ${state.turnNumber} de ${player.name}: roba ${fruitDesc} y ${objDesc}.`,
    { actorId: player.id },
  );

  if (player.pendingBonusFruits > 0) {
    const bonusCount = player.pendingBonusFruits;
    player.pendingBonusFruits = 0;
    const extraDraw = drawFruitCards(state, bonusCount, rng);
    if (extraDraw.reshuffled) {
      addLog(state, 'system', '♻️ Se barajó el descarte de Frutas para completar el robo extra.');
    }
    player.tableFruits.push(...extraDraw.drawn);
    const names = extraDraw.drawn.map((f) => FRUIT_NAMES[f.type]).join(', ');
    addLog(
      state,
      'draw',
      `🌱 ${player.name} recibe +${extraDraw.drawn.length} fruta(s) extra (${names || 'mazo vacío'}).`,
      { actorId: player.id },
    );
  }
}

function enterPlayerTurn(
  state: GameState,
  targetIndex: number,
  rng: RngFn,
  isFirstTurnOfGame = false,
): void {
  let idx = targetIndex;

  for (let safety = 0; safety <= state.players.length + 1; safety++) {
    state.currentPlayerIndex = idx;
    if (isFirstTurnOfGame && safety === 0) {
      state.turnNumber = 1;
      state.roundNumber = 1;
    } else {
      state.turnNumber += 1;
      if (idx === 0) {
        state.roundNumber += 1;
      }
    }

    state.turnRejectedTrades = [];
    const player = state.players[idx];

    // 1. Expirar Pesticida propio ("dura 1 turno completo hasta que te vuelva a tocar")
    if (player.hasPesticide) {
      player.hasPesticide = false;
      addLog(state, 'turn', `🛡️ Termina la inmunidad de Pesticida de ${player.name}.`, {
        actorId: player.id,
      });
    }

    // 2. Actualizar Licuadora si había bebida en proceso
    if (player.blender.inProgress !== null) {
      const job = player.blender.inProgress;
      const recipe = DRINK_RECIPES[job.drink];

      if (player.blender.isPaused) {
        player.blender.isPaused = false;
        addLog(
          state,
          'blender',
          `⏸️ La licuadora de ${player.name} estuvo pausada (${recipe.name}: sigue en ${job.turnsRemaining} turno(s)).`,
          { actorId: player.id },
        );
      } else {
        job.turnsRemaining -= 1;

        if (job.turnsRemaining <= 0) {
          for (const f of job.fruits) {
            releaseFruitToPool(state, f);
          }
          if (job.ingredientObject) {
            discardObjectCard(state, job.ingredientObject);
          }
          player.blender.inProgress = null;

          if (player.hasThirst) {
            player.hasThirst = false;
            addLog(
              state,
              'blender',
              `💧 ${player.name} completó ${recipe.name}, pero la bebe automáticamente para quitarse la Sed (0 puntos).`,
              { actorId: player.id },
            );
          } else {
            player.completedDrinks.push({
              instanceId: `drink_${recipe.id}_${state.nextIdCounter++}`,
              type: recipe.id,
              points: recipe.points,
            });
            const totalPoints = getPlayerPoints(player);
            addLog(
              state,
              'blender',
              `🍹 ¡${player.name} completó ${recipe.name}! (+${recipe.points} pt${
                recipe.points === 1 ? '' : 's'
              } • Total: ${totalPoints}/${POINTS_TO_WIN}).`,
              { actorId: player.id },
            );

            if (totalPoints >= POINTS_TO_WIN) {
              state.winnerId = player.id;
              state.phase = 'GAME_OVER';
              state.pendingPrompt = null;
              state.weather = 'sunny';
              state.weatherTurnsRemaining = 0;
              addLog(
                state,
                'victory',
                `🏆 ¡${player.name} alcanzó ${totalPoints} puntos y gana la partida!`,
                { actorId: player.id },
              );
              return;
            }
          }
        } else {
          addLog(
            state,
            'blender',
            `🔄 Licuadora de ${player.name}: ${recipe.name} avanza (${job.turnsRemaining} turno(s) restante(s)).`,
            { actorId: player.id },
          );
        }
      }
    }

    // 3. Revisar si pierde su turno completo por Vampiro
    if (player.skipNextTurn) {
      player.skipNextTurn = false;
      player.blender.isBlockedFromStarting = false;
      if (state.weather !== 'sunny') {
        state.weatherTurnsRemaining = Math.max(0, state.weatherTurnsRemaining - 1);
        if (state.weatherTurnsRemaining <= 0) {
          state.weather = 'sunny';
        }
      }
      addLog(
        state,
        'sabotage',
        `🧛 ${player.name} pierde su turno completo por efecto de Vampiro.`,
        { actorId: player.id },
      );
      idx = (idx + 1) % state.players.length;
      continue;
    }

    // 4. Si tiene cartas ocultas por Rata Ciega, puede revelar 1 gratis antes de robar
    if (player.hand.some((c) => c.hiddenForOwner)) {
      state.phase = 'BLIND_REVEAL';
      state.pendingPrompt = {
        kind: 'BLIND_FREE_REVEAL',
        responderId: player.id,
      };
      addLog(
        state,
        'turn',
        `🕶️ Inicio del turno de ${player.name}: puede revelar 1 carta oculta gratis (Rata Ciega).`,
        { actorId: player.id },
      );
      return;
    }

    // 5. Fase de robo normal + extras pendientes
    performTurnStartDraws(state, player, rng);
    state.phase = 'MAIN_ACTION';
    state.pendingPrompt = null;
    return;
  }
}

function endCurrentTurn(state: GameState, rng: RngFn): void {
  const activePlayer = getActivePlayer(state);
  activePlayer.blender.isBlockedFromStarting = false;
  state.pendingPrompt = null;

  if (state.weather !== 'sunny') {
    state.weatherTurnsRemaining = Math.max(0, state.weatherTurnsRemaining - 1);
    if (state.weatherTurnsRemaining <= 0) {
      state.weather = 'sunny';
      state.weatherTurnsRemaining = 0;
    }
  }

  const nextIndex = (state.currentPlayerIndex + 1) % state.players.length;
  enterPlayerTurn(state, nextIndex, rng, false);
}

export function createInitialGame(
  options: CreateGameOptions = {},
  rng: RngFn = Math.random,
): GameState {
  const { fruitDeck, objectDeck, megaFruitReserve, nextIdCounter } = buildInitialDecks(
    1,
    rng,
  );

  const botNames = options.botNames ?? ['Noctilio (Bot 1)', 'Artibeo (Bot 2)'];
  const players: PlayerState[] = [
    createEmptyPlayer('human', options.humanName ?? 'Tú', false),
    createEmptyPlayer('bot_1', botNames[0], true, 'tactical'),
    createEmptyPlayer('bot_2', botNames[1], true, 'aggressive'),
  ];

  const state: GameState = {
    players,
    currentPlayerIndex: options.startingPlayerIndex ?? 0,
    turnNumber: 1,
    roundNumber: 1,
    phase: 'MAIN_ACTION',
    pendingPrompt: null,
    weather: 'sunny',
    weatherTurnsRemaining: 0,
    fruitDeck,
    fruitDiscard: [],
    objectDeck,
    objectDiscard: [],
    megaFruitReserve,
    winnerId: null,
    lastDiceRoll: null,
    turnRejectedTrades: [],
    log: [],
    nextIdCounter,
  };

  // Preparación inicial: 1 Licuadora permanente + 1 fruta visible para cada jugador
  for (const p of state.players) {
    const initialFruit = drawFruitCards(state, 1, rng);
    p.tableFruits.push(...initialFruit.drawn);
  }

  addLog(
    state,
    'system',
    '🌙 ¡Comienza Murciélagos de la Fruta! Todos inician con 1 Licuadora y 1 fruta visible.',
  );

  enterPlayerTurn(state, state.currentPlayerIndex, rng, true);
  return state;
}

function applyBlenderInterruption(
  state: GameState,
  affectedPlayerIds: string[],
  blockedByBatteryIds: string[],
  actorId: string,
  sourceName: string,
): void {
  for (const pid of affectedPlayerIds) {
    if (blockedByBatteryIds.includes(pid)) continue;
    const p = getPlayerById(state, pid);
    if (!p) continue;

    let appliedAny = false;
    if (p.blender.inProgress !== null) {
      p.blender.isPaused = true;
      appliedAny = true;
    }
    if (p.id !== actorId) {
      p.blender.isBlockedFromStarting = true;
      appliedAny = true;
    }

    if (appliedAny) {
      addLog(
        state,
        'sabotage',
        `⚡ La licuadora de ${p.name} queda pausada por 1 turno (${sourceName}).`,
        { actorId },
      );
    }
  }
}

function consumeCompletedDrinkForHeatwave(
  state: GameState,
  player: PlayerState,
  drinkInstanceId: string,
): boolean {
  const idx = player.completedDrinks.findIndex((d) => d.instanceId === drinkInstanceId);
  if (idx === -1) return false;
  const [consumed] = player.completedDrinks.splice(idx, 1);
  const recipe = DRINK_RECIPES[consumed.type];

  if (consumed.type === 'jugo') {
    addLog(
      state,
      'reaction',
      `🧃 ${player.name} usa Jugo como escudo ante Golpe de Calor sin perder puntos.`,
      { actorId: player.id },
    );
  } else {
    addLog(
      state,
      'sabotage',
      `🥵 ${player.name} debe beber su ${recipe.name} (-${recipe.points} pt${
        recipe.points === 1 ? '' : 's'
      }) por el Golpe de Calor.`,
      { actorId: player.id },
    );
  }
  return true;
}

function resolveHeatwaveQueue(
  state: GameState,
  playerQueue: string[],
  actorId: string,
  rng: RngFn,
): void {
  for (let i = 0; i < playerQueue.length; i++) {
    const pid = playerQueue[i];
    const p = getPlayerById(state, pid);
    if (!p) continue;

    // Si el jugador tiene al menos 1 jugo en completedDrinks, SIEMPRE abre primero el prompt de reacción inmediata
    if (p.completedDrinks.some((d) => d.type === 'jugo')) {
      state.phase = 'AWAITING_PROMPT';
      state.pendingPrompt = {
        kind: 'REACTION_JUICE_SHIELD',
        responderId: p.id,
        remainingPlayerIds: playerQueue.slice(i + 1),
        actorId,
      };
      return;
    }

    if (p.completedDrinks.length === 0) {
      p.hasThirst = true;
      addLog(
        state,
        'sabotage',
        `☀️ ${p.name} no tiene bebidas terminadas y recibe estado "Sed".`,
        { actorId: p.id },
      );
      continue;
    }

    const distinctDrinkTypes = new Set(p.completedDrinks.map((d) => d.type));
    if (distinctDrinkTypes.size === 1) {
      consumeCompletedDrinkForHeatwave(state, p, p.completedDrinks[0].instanceId);
      continue;
    }

    // Tiene más de un tipo de bebida terminada (p. ej. Agua + Batido): solicitar decisión
    state.phase = 'AWAITING_PROMPT';
    state.pendingPrompt = {
      kind: 'HEATWAVE_DECISION',
      responderId: p.id,
      remainingPlayerIds: playerQueue.slice(i + 1),
      actorId,
    };
    return;
  }

  endCurrentTurn(state, rng);
}

function applyMoldDiscardToTarget(
  state: GameState,
  actorId: string,
  target: PlayerState,
  discardCount: number,
  allowOverflowRedirect: boolean,
  rng: RngFn,
): void {
  const currentFruitCount = target.tableFruits.length;

  if (discardCount >= currentFruitCount) {
    const discardedNames = target.tableFruits.map((f) => FRUIT_NAMES[f.type]).join(', ');
    for (const f of target.tableFruits) {
      releaseFruitToPool(state, f);
    }
    target.tableFruits = [];

    addLog(
      state,
      'sabotage',
      `🍄 ${target.name} pierde ${currentFruitCount} fruta(s) por Moho (${discardedNames}).`,
      { actorId },
    );

    const overflow = discardCount - currentFruitCount;
    if (allowOverflowRedirect && overflow > 0) {
      const eligibleOthers = state.players.filter(
        (p) => p.id !== target.id && !p.hasPesticide && p.tableFruits.length > 0,
      );

      if (eligibleOthers.length === 0) {
        addLog(
          state,
          'sabotage',
          `🍄 Sobran ${overflow} punto(s) de Moho, pero ningún otro jugador tiene frutas vulnerables.`,
          { actorId: target.id },
        );
        endCurrentTurn(state, rng);
        return;
      }

      state.phase = 'AWAITING_PROMPT';
      state.pendingPrompt = {
        kind: 'MOLD_OVERFLOW_TARGET',
        responderId: target.id,
        overflowCount: overflow,
        eligibleTargetIds: eligibleOthers.map((p) => p.id),
        actorId,
      };
      addLog(
        state,
        'sabotage',
        `🍄 Excedente de Moho (${overflow}): ${target.name} debe elegir a otro jugador para descartar el excedente.`,
        { actorId: target.id },
      );
      return;
    }

    endCurrentTurn(state, rng);
    return;
  }

  // discardCount < currentFruitCount
  const uniqueTypes = new Set(target.tableFruits.map((f) => f.type));
  if (uniqueTypes.size === 1) {
    const removed = target.tableFruits.splice(0, discardCount);
    for (const f of removed) {
      releaseFruitToPool(state, f);
    }
    const removedNames = removed.map((f) => FRUIT_NAMES[f.type]).join(', ');
    addLog(
      state,
      'sabotage',
      `🍄 ${target.name} descarta ${removed.length} fruta(s) por Moho (${removedNames}).`,
      { actorId },
    );
    endCurrentTurn(state, rng);
    return;
  }

  // El jugador afectado elige cuáles `discardCount` frutas pierde
  state.phase = 'AWAITING_PROMPT';
  state.pendingPrompt = {
    kind: 'MOLD_DISCARD_SELECTION',
    responderId: target.id,
    count: discardCount,
    actorId,
  };
}

function handlePlayObject(
  originalState: GameState,
  state: GameState,
  actor: PlayerState,
  cardInstanceId: string,
  payload: PlayObjectPayload,
  rng: RngFn,
): EngineResult {
  const cardIndex = actor.hand.findIndex((c) => c.instanceId === cardInstanceId);
  if (cardIndex === -1) {
    return { state: originalState, error: 'La carta seleccionada no está en tu mano.' };
  }

  const card = actor.hand[cardIndex];
  if (card.hiddenForOwner) {
    return {
      state: originalState,
      error: 'No puedes jugar una carta oculta por Rata Ciega; debes revelarla primero.',
    };
  }

  const meta = OBJECT_CARD_META[card.type];
  if (!meta.playableOnTurn) {
    return {
      state: originalState,
      error: `${meta.name} no se puede jugar directamente como acción de objeto (${meta.usageBadge}).`,
    };
  }

  if (payload.objectType !== card.type) {
    return {
      state: originalState,
      error: 'Los parámetros enviados no coinciden con el tipo de carta de objeto.',
    };
  }

  const consumeCardFromHand = () => {
    const [removed] = actor.hand.splice(cardIndex, 1);
    discardObjectCard(state, removed);
  };

  switch (payload.objectType) {
    case 'abono': {
      const fIdx = actor.tableFruits.findIndex(
        (f) => f.instanceId === payload.discardFruitId,
      );
      if (fIdx === -1) {
        return {
          state: originalState,
          error: 'Debes elegir 1 fruta propia de tu mesa para descartar con Abono.',
        };
      }
      const [fruit] = actor.tableFruits.splice(fIdx, 1);
      releaseFruitToPool(state, fruit);
      consumeCardFromHand();
      actor.pendingBonusFruits += 2;
      addLog(
        state,
        'object',
        `🌿 ${actor.name} juega Abono: descarta ${FRUIT_NAMES[fruit.type]} y robará +2 frutas en su siguiente turno.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'fertilizante': {
      consumeCardFromHand();
      const roll = rollD6(rng);
      const extra = Math.floor(roll / 2);
      state.lastDiceRoll = { playerId: actor.id, value: roll, reason: 'Fertilizante' };
      actor.pendingBonusFruits += extra;
      addLog(
        state,
        'dice',
        `🎲 ${actor.name} juega Fertilizante y lanza ${roll}: robará +${extra} fruta(s) extra en su siguiente turno.`,
        { actorId: actor.id, diceRoll: roll },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'hormonas_vegetales': {
      const mIdx = state.megaFruitReserve.findIndex(
        (m) => m.type === payload.megaFruitType,
      );
      if (mIdx === -1) {
        return {
          state: originalState,
          error: 'Esa Mega Fruta no está disponible en la reserva.',
        };
      }
      const [mega] = state.megaFruitReserve.splice(mIdx, 1);
      actor.tableFruits.push(mega);
      consumeCardFromHand();
      addLog(
        state,
        'object',
        `🧬 ${actor.name} juega Hormonas Vegetales y toma ${FRUIT_NAMES[mega.type]} (vale x2) de la reserva.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'raiz_abundancia': {
      if (payload.mode === 'PICK_ONE') {
        const result = searchFruitFromDeck(state, payload.chosenFruitType, rng);
        if (!result.card) {
          return {
            state: originalState,
            error: `No quedan copias de ${FRUIT_NAMES[payload.chosenFruitType]} en el mazo de Frutas.`,
          };
        }
        if (result.reshuffled) {
          addLog(state, 'system', '♻️ Se barajó el descarte de Frutas antes de buscar en el mazo.');
        }
        actor.tableFruits.push(result.card);
        consumeCardFromHand();
        addLog(
          state,
          'object',
          `🫚 ${actor.name} juega Raíz de la Abundancia y elige ${FRUIT_NAMES[result.card.type]} del mazo.`,
          { actorId: actor.id },
        );
        endCurrentTurn(state, rng);
        return { state };
      }

      const drawnResult = drawFruitCards(state, 2, rng);
      if (drawnResult.reshuffled) {
        addLog(state, 'system', '♻️ Se barajó el descarte de Frutas para completar el robo.');
      }
      actor.tableFruits.push(...drawnResult.drawn);
      consumeCardFromHand();
      const names = drawnResult.drawn.map((f) => FRUIT_NAMES[f.type]).join(' y ');
      addLog(
        state,
        'object',
        `🫚 ${actor.name} juega Raíz de la Abundancia y roba ${drawnResult.drawn.length} fruta(s) al azar (${names || 'mazo vacío'}).`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'pesticida': {
      consumeCardFromHand();
      actor.hasPesticide = true;
      addLog(
        state,
        'object',
        `🛡️ ${actor.name} aplica Pesticida: sus frutas y licuadora son inmunes hasta su próximo turno.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'ajo': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return { state: originalState, error: 'Debes elegir a un rival válido para Ajo.' };
      }
      if (target.hasPesticide) {
        return {
          state: originalState,
          error: `${target.name} está protegido por Pesticida.`,
        };
      }
      if (!target.blender.inProgress) {
        return {
          state: originalState,
          error: `La licuadora de ${target.name} no tiene ninguna bebida en proceso.`,
        };
      }

      const destroyedJob = target.blender.inProgress;
      for (const f of destroyedJob.fruits) {
        releaseFruitToPool(state, f);
      }
      if (destroyedJob.ingredientObject) {
        discardObjectCard(state, destroyedJob.ingredientObject);
      }
      target.blender.inProgress = null;
      target.blender.isPaused = false;

      consumeCardFromHand();
      addLog(
        state,
        'sabotage',
        `🧄 ${actor.name} usa Ajo y destruye ${DRINK_RECIPES[destroyedJob.drink].name} en la licuadora de ${target.name}.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'ecolocalizacion': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target) {
        return { state: originalState, error: 'Objetivo inválido para Ecolocalización.' };
      }

      if (target.id === actor.id) {
        const hiddenOwn = actor.hand.filter(
          (c) => c.hiddenForOwner && c.instanceId !== card.instanceId,
        );
        if (hiddenOwn.length === 0) {
          return {
            state: originalState,
            error: 'No tienes cartas ocultas por Rata Ciega en tu mano.',
          };
        }
        consumeCardFromHand();
        const roll = rollD6(rng);
        state.lastDiceRoll = {
          playerId: actor.id,
          value: roll,
          reason: 'Ecolocalización',
        };
        const toReveal = actor.hand.filter((c) => c.hiddenForOwner).slice(0, roll);
        for (const c of toReveal) {
          c.hiddenForOwner = false;
        }
        addLog(
          state,
          'dice',
          `📡 ${actor.name} lanza ${roll} con Ecolocalización y destapa ${toReveal.length} carta(s) propia(s).`,
          { actorId: actor.id, diceRoll: roll },
        );
        endCurrentTurn(state, rng);
        return { state };
      }

      if (target.hand.length === 0) {
        return {
          state: originalState,
          error: `${target.name} no tiene cartas en su mano para espiar.`,
        };
      }

      consumeCardFromHand();
      const roll = rollD6(rng);
      state.lastDiceRoll = {
        playerId: actor.id,
        value: roll,
        reason: 'Ecolocalización',
      };

      const unknownCards = target.hand.filter(
        (c) => !c.knownToPlayerIds.includes(actor.id),
      );
      const alreadyKnown = target.hand.filter((c) =>
        c.knownToPlayerIds.includes(actor.id),
      );
      const orderedPool = [
        ...shuffleArray(unknownCards, rng),
        ...shuffleArray(alreadyKnown, rng),
      ];
      const revealed = orderedPool.slice(0, roll);
      for (const c of revealed) {
        if (!c.knownToPlayerIds.includes(actor.id)) {
          c.knownToPlayerIds.push(actor.id);
        }
      }

      addLog(
        state,
        'dice',
        `📡 ${actor.name} lanza ${roll} con Ecolocalización y revela ${revealed.length} carta(s) de ${target.name}.`,
        { actorId: actor.id, diceRoll: roll },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'rata_ciega': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return { state: originalState, error: 'Debes elegir a un rival para Rata Ciega.' };
      }
      if (target.hand.length === 0) {
        return {
          state: originalState,
          error: `${target.name} no tiene cartas en la mano para voltear.`,
        };
      }

      consumeCardFromHand();
      for (const c of target.hand) {
        c.hiddenForOwner = true;
        c.knownToPlayerIds = [];
      }
      target.hand = shuffleArray(target.hand, rng);
      addLog(
        state,
        'sabotage',
        `🐀 ${actor.name} lanza Rata Ciega: las ${target.hand.length} carta(s) de ${target.name} se voltean y revuelven.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'tormenta_electrica': {
      consumeCardFromHand();
      state.weather = 'storm';
      state.weatherTurnsRemaining = state.players.length;
      addLog(
        state,
        'sabotage',
        `⛈️ ${actor.name} desata una Tormenta Eléctrica sobre todas las licuadoras.`,
        { actorId: actor.id },
      );

      const affectedIds: string[] = [];
      for (const p of state.players) {
        if (p.id !== actor.id && p.hasPesticide) {
          addLog(
            state,
            'reaction',
            `🛡️ Pesticida protege la licuadora de ${p.name} contra la Tormenta Eléctrica.`,
            { actorId: p.id },
          );
          continue;
        }
        // Afecta al lanzador si tiene bebida en proceso, y a los rivales (en proceso o bloqueando inicio)
        if (p.id === actor.id && p.blender.inProgress === null) {
          continue;
        }
        affectedIds.push(p.id);
      }

      const reactors = affectedIds.filter((pid) => {
        const p = getPlayerById(state, pid);
        return Boolean(p && p.hand.some((c) => !c.hiddenForOwner && c.type === 'bateria'));
      });

      if (reactors.length > 0) {
        state.phase = 'AWAITING_PROMPT';
        state.pendingPrompt = {
          kind: 'REACTION_BATTERY',
          responderId: reactors[0],
          remainingResponderIds: reactors.slice(1),
          affectedPlayerIds: affectedIds,
          blockedByBatteryIds: [],
          sourceCard: 'tormenta_electrica',
          actorId: actor.id,
        };
        return { state };
      }

      applyBlenderInterruption(
        state,
        affectedIds,
        [],
        actor.id,
        'Tormenta Eléctrica',
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'desconexion': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return {
          state: originalState,
          error: 'Debes elegir a un rival para Desconexión.',
        };
      }
      if (target.hasPesticide) {
        return {
          state: originalState,
          error: `${target.name} está protegido por Pesticida.`,
        };
      }

      consumeCardFromHand();
      addLog(
        state,
        'sabotage',
        `🔌 ${actor.name} juega Desconexión contra la licuadora de ${target.name}.`,
        { actorId: actor.id },
      );

      const hasBattery = target.hand.some(
        (c) => !c.hiddenForOwner && c.type === 'bateria',
      );
      if (hasBattery) {
        state.phase = 'AWAITING_PROMPT';
        state.pendingPrompt = {
          kind: 'REACTION_BATTERY',
          responderId: target.id,
          remainingResponderIds: [],
          affectedPlayerIds: [target.id],
          blockedByBatteryIds: [],
          sourceCard: 'desconexion',
          actorId: actor.id,
        };
        return { state };
      }

      applyBlenderInterruption(state, [target.id], [], actor.id, 'Desconexión');
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'golpe_calor': {
      consumeCardFromHand();
      state.weather = 'heatwave';
      state.weatherTurnsRemaining = 2;
      addLog(
        state,
        'sabotage',
        `☀️ ${actor.name} juega Golpe de Calor: todos deben consumir 1 bebida terminada (o sufrir Sed).`,
        { actorId: actor.id },
      );
      const orderedIds = state.players.map(
        (_, offset) =>
          state.players[(state.currentPlayerIndex + offset) % state.players.length].id,
      );
      resolveHeatwaveQueue(state, orderedIds, actor.id, rng);
      return { state };
    }

    case 'plaga': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return { state: originalState, error: 'Debes elegir a un rival para Plaga.' };
      }
      if (target.hasPesticide) {
        return {
          state: originalState,
          error: `${target.name} está protegido por Pesticida.`,
        };
      }
      const fIdx = target.tableFruits.findIndex(
        (f) => f.instanceId === payload.targetFruitId,
      );
      if (fIdx === -1) {
        return {
          state: originalState,
          error: 'La fruta seleccionada no está en la mesa del rival.',
        };
      }

      const [stolen] = target.tableFruits.splice(fIdx, 1);
      actor.tableFruits.push(stolen);
      consumeCardFromHand();
      addLog(
        state,
        'sabotage',
        `🦗 ${actor.name} juega Plaga y roba ${FRUIT_NAMES[stolen.type]} de la mesa de ${target.name}.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'mosca_fruta': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return {
          state: originalState,
          error: 'Debes elegir a un rival para La Mosca de la Fruta.',
        };
      }
      if (target.hasPesticide) {
        return {
          state: originalState,
          error: `${target.name} está protegido por Pesticida.`,
        };
      }
      const fIdx = target.tableFruits.findIndex(
        (f) => f.instanceId === payload.targetFruitId,
      );
      if (fIdx === -1) {
        return {
          state: originalState,
          error: 'La fruta seleccionada no está en la mesa del rival.',
        };
      }

      const [discarded] = target.tableFruits.splice(fIdx, 1);
      releaseFruitToPool(state, discarded);
      consumeCardFromHand();
      addLog(
        state,
        'sabotage',
        `🪰 ${actor.name} usa La Mosca de la Fruta y descarta ${FRUIT_NAMES[discarded.type]} de ${target.name}.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'moho': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return { state: originalState, error: 'Debes elegir a un rival para Moho.' };
      }
      if (target.hasPesticide) {
        return {
          state: originalState,
          error: `${target.name} está protegido por Pesticida.`,
        };
      }
      if (target.tableFruits.length === 0) {
        return {
          state: originalState,
          error: `${target.name} no tiene frutas en su mesa.`,
        };
      }

      consumeCardFromHand();
      const roll = rollD6(rng);
      state.lastDiceRoll = { playerId: target.id, value: roll, reason: 'Moho' };
      addLog(
        state,
        'dice',
        `🍄 ${actor.name} infecta con Moho a ${target.name}: el dado marca ${roll}.`,
        { actorId: actor.id, diceRoll: roll },
      );

      applyMoldDiscardToTarget(state, actor.id, target, roll, true, rng);
      return { state };
    }

    case 'vampiro': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return { state: originalState, error: 'Debes elegir a un rival para Vampiro.' };
      }

      consumeCardFromHand();
      addLog(
        state,
        'sabotage',
        `🧛 ${actor.name} ataca a ${target.name} con Vampiro.`,
        { actorId: actor.id },
      );

      const hasGarlic = target.hand.some(
        (c) => !c.hiddenForOwner && c.type === 'ajo',
      );
      if (hasGarlic) {
        state.phase = 'AWAITING_PROMPT';
        state.pendingPrompt = {
          kind: 'REACTION_GARLIC',
          responderId: target.id,
          actorId: actor.id,
        };
        return { state };
      }

      target.skipNextTurn = true;
      addLog(
        state,
        'sabotage',
        `🧛 ${target.name} perderá su siguiente turno completo.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'cambio': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return { state: originalState, error: 'Debes elegir a un rival para Cambio.' };
      }
      if (target.hasPesticide) {
        return {
          state: originalState,
          error: `${target.name} está protegido por Pesticida.`,
        };
      }
      const ownIdx = actor.tableFruits.findIndex(
        (f) => f.instanceId === payload.ownFruitId,
      );
      const targetIdx = target.tableFruits.findIndex(
        (f) => f.instanceId === payload.targetFruitId,
      );
      if (ownIdx === -1 || targetIdx === -1) {
        return {
          state: originalState,
          error: 'Debes seleccionar 1 fruta propia y 1 fruta del rival válidas.',
        };
      }

      const [ownFruit] = actor.tableFruits.splice(ownIdx, 1);
      const [rivalFruit] = target.tableFruits.splice(targetIdx, 1);
      actor.tableFruits.push(rivalFruit);
      target.tableFruits.push(ownFruit);

      consumeCardFromHand();
      addLog(
        state,
        'sabotage',
        `🔄 ${actor.name} juega Cambio: entrega ${FRUIT_NAMES[ownFruit.type]} a ${target.name} y toma ${FRUIT_NAMES[rivalFruit.type]}.`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'trueque': {
      const target = getPlayerById(state, payload.targetPlayerId);
      if (!target || target.id === actor.id) {
        return { state: originalState, error: 'Debes elegir a un rival para Trueque.' };
      }
      if (target.hasPesticide) {
        return {
          state: originalState,
          error: `${target.name} está protegido por Pesticida.`,
        };
      }
      const ownFruit = actor.tableFruits.find(
        (f) => f.instanceId === payload.ownFruitId,
      );
      const rivalFruit = target.tableFruits.find(
        (f) => f.instanceId === payload.targetFruitId,
      );
      if (!ownFruit || !rivalFruit) {
        return {
          state: originalState,
          error: 'Debes seleccionar 1 fruta propia y 1 fruta del rival válidas.',
        };
      }

      state.phase = 'AWAITING_PROMPT';
      state.pendingPrompt = {
        kind: 'TRADE_RESPONSE',
        responderId: target.id,
        proposerId: actor.id,
        cardInstanceId: card.instanceId,
        proposerFruitId: ownFruit.instanceId,
        responderFruitId: rivalFruit.instanceId,
      };
      addLog(
        state,
        'object',
        `🤝 ${actor.name} propone Trueque a ${target.name}: ${FRUIT_NAMES[ownFruit.type]} por ${FRUIT_NAMES[rivalFruit.type]}.`,
        { actorId: actor.id },
      );
      return { state };
    }
  }
}

export function applyCommand(
  originalState: GameState,
  command: GameCommand,
  rng: RngFn = Math.random,
): EngineResult {
  if (originalState.phase === 'GAME_OVER') {
    return { state: originalState, error: 'La partida ya ha terminado.' };
  }

  const state = structuredClone(originalState);

  // 1. Fase de revelación gratuita de Rata Ciega al inicio del turno
  if (state.phase === 'BLIND_REVEAL') {
    const prompt = state.pendingPrompt;
    if (!prompt || prompt.kind !== 'BLIND_FREE_REVEAL') {
      return { state: originalState, error: 'Estado de Rata Ciega inválido.' };
    }
    if (command.playerId !== prompt.responderId) {
      return {
        state: originalState,
        error: 'No es el turno de este jugador para revelar una carta.',
      };
    }
    const player = getActivePlayer(state);

    if (command.type === 'REVEAL_BLIND_CARD') {
      const targetCard = player.hand.find(
        (c) => c.instanceId === command.cardInstanceId && c.hiddenForOwner,
      );
      if (!targetCard) {
        return {
          state: originalState,
          error: 'Debes elegir una carta que esté oculta en tu mano.',
        };
      }
      targetCard.hiddenForOwner = false;
      addLog(
        state,
        'turn',
        `👁️ ${player.name} revela gratis 1 carta oculta de su mano.`,
        { actorId: player.id },
      );
      state.pendingPrompt = null;
      performTurnStartDraws(state, player, rng);
      state.phase = 'MAIN_ACTION';
      return { state };
    }

    if (command.type === 'SKIP_BLIND_REVEAL') {
      state.pendingPrompt = null;
      performTurnStartDraws(state, player, rng);
      state.phase = 'MAIN_ACTION';
      return { state };
    }

    return {
      state: originalState,
      error: 'Primero debes revelar 1 carta oculta gratis (o saltar la revelación).',
    };
  }

  // 2. Ventanas de interrupción / reacciones / decisiones pendientes
  if (state.phase === 'AWAITING_PROMPT' && state.pendingPrompt !== null) {
    const prompt = state.pendingPrompt;
    if (command.playerId !== prompt.responderId) {
      return {
        state: originalState,
        error: 'Se está esperando la respuesta de otro jugador.',
      };
    }
    const responder = getPlayerById(state, prompt.responderId);
    if (!responder) {
      return { state: originalState, error: 'Jugador respondedor no encontrado.' };
    }

    switch (prompt.kind) {
      case 'REACTION_BATTERY': {
        if (command.type !== 'RESPOND_BATTERY_REACTION') {
          return { state: originalState, error: 'Debes responder si usas Batería.' };
        }
        const blockedIds = [...prompt.blockedByBatteryIds];
        if (command.useBattery) {
          const bIdx = responder.hand.findIndex(
            (c) => !c.hiddenForOwner && c.type === 'bateria',
          );
          if (bIdx === -1) {
            return {
              state: originalState,
              error: 'No tienes una Batería revelada disponible.',
            };
          }
          const [battery] = responder.hand.splice(bIdx, 1);
          discardObjectCard(state, battery);
          blockedIds.push(responder.id);
          addLog(
            state,
            'reaction',
            `🔋 ¡Reacción! ${responder.name} juega Batería y protege su licuadora.`,
            { actorId: responder.id },
          );
        }

        if (prompt.remainingResponderIds.length > 0) {
          state.pendingPrompt = {
            ...prompt,
            responderId: prompt.remainingResponderIds[0],
            remainingResponderIds: prompt.remainingResponderIds.slice(1),
            blockedByBatteryIds: blockedIds,
          };
          return { state };
        }

        applyBlenderInterruption(
          state,
          prompt.affectedPlayerIds,
          blockedIds,
          prompt.actorId,
          prompt.sourceCard === 'tormenta_electrica'
            ? 'Tormenta Eléctrica'
            : 'Desconexión',
        );
        endCurrentTurn(state, rng);
        return { state };
      }

      case 'REACTION_GARLIC': {
        if (command.type !== 'RESPOND_GARLIC_REACTION') {
          return {
            state: originalState,
            error: 'Debes responder si usas Ajo contra Vampiro.',
          };
        }
        if (command.useGarlic) {
          const gIdx = responder.hand.findIndex(
            (c) => !c.hiddenForOwner && c.type === 'ajo',
          );
          if (gIdx === -1) {
            return {
              state: originalState,
              error: 'No tienes un Ajo revelado disponible.',
            };
          }
          const [garlic] = responder.hand.splice(gIdx, 1);
          discardObjectCard(state, garlic);
          addLog(
            state,
            'reaction',
            `🧄 ¡Reacción! ${responder.name} usa Ajo y bloquea el ataque de Vampiro.`,
            { actorId: responder.id },
          );
        } else {
          responder.skipNextTurn = true;
          addLog(
            state,
            'sabotage',
            `🧛 ${responder.name} no bloquea a Vampiro y perderá su próximo turno.`,
            { actorId: prompt.actorId },
          );
        }
        endCurrentTurn(state, rng);
        return { state };
      }

      case 'REACTION_JUICE_SHIELD': {
        if (command.type !== 'RESPOND_JUICE_REACTION') {
          return {
            state: originalState,
            error: 'Debes responder si usas Jugo como escudo.',
          };
        }
        const juiceIndex = responder.completedDrinks.findIndex((d) => d.type === 'jugo');
        if (juiceIndex === -1) {
          return {
            state: originalState,
            error: 'No tienes Jugo en tus bebidas terminadas.',
          };
        }

        if (command.useJuice) {
          responder.completedDrinks.splice(juiceIndex, 1);
          addLog(
            state,
            'reaction',
            `🧃 ${responder.name} usa Jugo como escudo ante Golpe de Calor sin perder puntos.`,
            { actorId: responder.id },
          );
        } else {
          const nonJuiceDrinks = responder.completedDrinks.filter((d) => d.type !== 'jugo');
          if (nonJuiceDrinks.length === 0) {
            responder.hasThirst = true;
            addLog(
              state,
              'sabotage',
              `☀️ ${responder.name} conserva su Jugo pero no tiene otras bebidas terminadas y recibe estado "Sed".`,
              { actorId: responder.id },
            );
          } else {
            const distinctNonJuiceTypes = new Set(nonJuiceDrinks.map((d) => d.type));
            if (distinctNonJuiceTypes.size === 1) {
              consumeCompletedDrinkForHeatwave(state, responder, nonJuiceDrinks[0].instanceId);
            } else {
              state.phase = 'AWAITING_PROMPT';
              state.pendingPrompt = {
                kind: 'HEATWAVE_DECISION',
                responderId: responder.id,
                remainingPlayerIds: prompt.remainingPlayerIds,
                actorId: prompt.actorId,
              };
              return { state };
            }
          }
        }
        resolveHeatwaveQueue(state, prompt.remainingPlayerIds, prompt.actorId, rng);
        return { state };
      }

      case 'HEATWAVE_DECISION': {
        if (command.type !== 'RESPOND_HEATWAVE_DRINK') {
          return {
            state: originalState,
            error: 'Debes elegir qué bebida terminada consumir por Golpe de Calor.',
          };
        }
        const ok = consumeCompletedDrinkForHeatwave(
          state,
          responder,
          command.drinkInstanceId,
        );
        if (!ok) {
          return {
            state: originalState,
            error: 'La bebida seleccionada no existe en tu mesa.',
          };
        }
        resolveHeatwaveQueue(state, prompt.remainingPlayerIds, prompt.actorId, rng);
        return { state };
      }

      case 'MOLD_DISCARD_SELECTION': {
        if (command.type !== 'RESPOND_MOLD_DISCARD') {
          return {
            state: originalState,
            error: 'Debes seleccionar las frutas a descartar por Moho.',
          };
        }
        const uniqueIds = new Set(command.fruitInstanceIds);
        if (uniqueIds.size !== prompt.count) {
          return {
            state: originalState,
            error: `Debes elegir exactamente ${prompt.count} fruta(s) distinta(s).`,
          };
        }
        const toRemove = responder.tableFruits.filter((f) =>
          uniqueIds.has(f.instanceId),
        );
        if (toRemove.length !== prompt.count) {
          return {
            state: originalState,
            error: 'Alguna fruta seleccionada no pertenece a tu mesa.',
          };
        }

        responder.tableFruits = responder.tableFruits.filter(
          (f) => !uniqueIds.has(f.instanceId),
        );
        for (const f of toRemove) {
          releaseFruitToPool(state, f);
        }
        const names = toRemove.map((f) => FRUIT_NAMES[f.type]).join(', ');
        addLog(
          state,
          'sabotage',
          `🍄 ${responder.name} descarta ${toRemove.length} fruta(s) por Moho (${names}).`,
          { actorId: responder.id },
        );
        endCurrentTurn(state, rng);
        return { state };
      }

      case 'MOLD_OVERFLOW_TARGET': {
        if (command.type !== 'RESPOND_MOLD_OVERFLOW_TARGET') {
          return {
            state: originalState,
            error: 'Debes elegir a otro jugador para el excedente de Moho.',
          };
        }
        if (!prompt.eligibleTargetIds.includes(command.targetPlayerId)) {
          return {
            state: originalState,
            error: 'Ese jugador no es un objetivo válido para el excedente de Moho.',
          };
        }
        const secondaryTarget = getPlayerById(state, command.targetPlayerId)!;
        addLog(
          state,
          'sabotage',
          `🍄 ${responder.name} desvía el excedente de Moho (${prompt.overflowCount}) hacia ${secondaryTarget.name}.`,
          { actorId: responder.id },
        );
        applyMoldDiscardToTarget(
          state,
          prompt.actorId,
          secondaryTarget,
          prompt.overflowCount,
          false,
          rng,
        );
        return { state };
      }

      case 'TRADE_RESPONSE': {
        if (command.type !== 'RESPOND_TRADE') {
          return {
            state: originalState,
            error: 'Debes aceptar o rechazar la oferta de Trueque.',
          };
        }
        const proposer = getPlayerById(state, prompt.proposerId);
        if (!proposer) {
          return { state: originalState, error: 'Jugador proponente no encontrado.' };
        }

        if (!command.accept) {
          const tradeSignature = `${prompt.responderId}:${prompt.proposerFruitId}:${prompt.responderFruitId}`;
          state.turnRejectedTrades.push(tradeSignature);
          state.pendingPrompt = null;
          state.phase = 'MAIN_ACTION';
          addLog(
            state,
            'object',
            `✋ ${responder.name} rechaza el Trueque. ${proposer.name} conserva su carta y su acción.`,
            { actorId: responder.id },
          );
          return { state };
        }

        const cIdx = proposer.hand.findIndex(
          (c) => c.instanceId === prompt.cardInstanceId,
        );
        const ownIdx = proposer.tableFruits.findIndex(
          (f) => f.instanceId === prompt.proposerFruitId,
        );
        const rivalIdx = responder.tableFruits.findIndex(
          (f) => f.instanceId === prompt.responderFruitId,
        );
        if (cIdx === -1 || ownIdx === -1 || rivalIdx === -1) {
          return {
            state: originalState,
            error: 'Las cartas involucradas en el Trueque ya no están disponibles.',
          };
        }

        const [tradeCard] = proposer.hand.splice(cIdx, 1);
        discardObjectCard(state, tradeCard);

        const [proposerFruit] = proposer.tableFruits.splice(ownIdx, 1);
        const [responderFruit] = responder.tableFruits.splice(rivalIdx, 1);
        proposer.tableFruits.push(responderFruit);
        responder.tableFruits.push(proposerFruit);

        addLog(
          state,
          'object',
          `🤝 ¡${responder.name} acepta el Trueque! Recibe ${FRUIT_NAMES[proposerFruit.type]} y entrega ${FRUIT_NAMES[responderFruit.type]}.`,
          { actorId: responder.id },
        );
        endCurrentTurn(state, rng);
        return { state };
      }
    }
  }

  // 3. Fase de Acción Principal (máximo 1 acción por turno)
  if (state.phase !== 'MAIN_ACTION') {
    return { state: originalState, error: 'No estás en la fase de acción principal.' };
  }

  const actor = getActivePlayer(state);
  if (command.playerId !== actor.id) {
    return { state: originalState, error: `Ahora es el turno de ${actor.name}.` };
  }

  switch (command.type) {
    case 'PASS_TURN': {
      addLog(state, 'turn', `⏭️ ${actor.name} pasa su turno.`, { actorId: actor.id });
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'START_BLENDER': {
      if (actor.blender.inProgress !== null) {
        return {
          state: originalState,
          error: 'Tu licuadora ya está preparando una bebida.',
        };
      }
      if (actor.blender.isBlockedFromStarting) {
        return {
          state: originalState,
          error: 'Tu licuadora está pausada este turno y no puede iniciarse.',
        };
      }

      const uniqueFruitIds = new Set(command.fruitInstanceIds);
      if (uniqueFruitIds.size !== command.fruitInstanceIds.length) {
        return {
          state: originalState,
          error: 'No puedes seleccionar dos veces la misma carta de fruta.',
        };
      }

      const selectedFruits = command.fruitInstanceIds
        .map((id) => actor.tableFruits.find((f) => f.instanceId === id))
        .filter((f): f is NonNullable<typeof f> => Boolean(f));

      if (selectedFruits.length !== command.fruitInstanceIds.length) {
        return {
          state: originalState,
          error: 'Alguna fruta seleccionada no está en tu mesa.',
        };
      }

      const ingredientCard = command.ingredientCardId
        ? actor.hand.find((c) => c.instanceId === command.ingredientCardId) ?? null
        : null;

      if (command.ingredientCardId && !ingredientCard) {
        return {
          state: originalState,
          error: 'El ingrediente seleccionado no está en tu mano.',
        };
      }

      const validation = validateRecipeSelection(
        command.drink,
        selectedFruits,
        ingredientCard,
      );
      if (!validation.valid) {
        return {
          state: originalState,
          error: validation.reason ?? 'Receta inválida.',
        };
      }

      // Retirar frutas de la mesa e ingrediente de la mano y colocarlos dentro de la licuadora
      actor.tableFruits = actor.tableFruits.filter(
        (f) => !uniqueFruitIds.has(f.instanceId),
      );
      if (ingredientCard) {
        actor.hand = actor.hand.filter(
          (c) => c.instanceId !== ingredientCard.instanceId,
        );
      }

      const recipe = DRINK_RECIPES[command.drink];
      actor.blender.inProgress = {
        drink: command.drink,
        turnsRemaining: recipe.turns,
        totalTurns: recipe.turns,
        fruits: selectedFruits,
        ingredientObject: ingredientCard,
      };

      const fruitNames = selectedFruits.map((f) => FRUIT_NAMES[f.type]).join(', ');
      const ingText = ingredientCard
        ? ` + ${OBJECT_CARD_META[ingredientCard.type].name}`
        : '';
      addLog(
        state,
        'blender',
        `🌪️ ${actor.name} inicia ${recipe.name} en su licuadora (${fruitNames}${ingText} • ${recipe.turns} turno(s)).`,
        { actorId: actor.id },
      );

      endCurrentTurn(state, rng);
      return { state };
    }

    case 'DRINK_JUICE_ACTION': {
      const jIdx = actor.completedDrinks.findIndex(
        (d) => d.instanceId === command.drinkInstanceId && d.type === 'jugo',
      );
      if (jIdx === -1) {
        return {
          state: originalState,
          error: 'No tienes ese Jugo terminado en tu mesa.',
        };
      }
      actor.completedDrinks.splice(jIdx, 1);

      let fruitToDraw = 0;
      let objectToDraw = 0;
      if (command.reward === 'TWO_FRUITS') {
        fruitToDraw = 2;
      } else if (command.reward === 'TWO_OBJECTS') {
        objectToDraw = 2;
      } else {
        fruitToDraw = 1;
        objectToDraw = 1;
      }

      const fRes = fruitToDraw > 0 ? drawFruitCards(state, fruitToDraw, rng) : null;
      const oRes = objectToDraw > 0 ? drawObjectCards(state, objectToDraw, rng) : null;
      if (fRes?.reshuffled || oRes?.reshuffled) {
        addLog(state, 'system', '♻️ Se barajó un descarte al recolectar con Jugo.');
      }
      if (fRes) actor.tableFruits.push(...fRes.drawn);
      if (oRes) actor.hand.push(...oRes.drawn);

      addLog(
        state,
        'object',
        `🧃 ${actor.name} bebe su Jugo para recolectar ${fRes?.drawn.length ?? 0} fruta(s) y ${oRes?.drawn.length ?? 0} objeto(s).`,
        { actorId: actor.id },
      );
      endCurrentTurn(state, rng);
      return { state };
    }

    case 'PLAY_OBJECT': {
      return handlePlayObject(
        originalState,
        state,
        actor,
        command.cardInstanceId,
        command.payload,
        rng,
      );
    }

    default:
      return {
        state: originalState,
        error: 'Comando no permitido durante la fase de acción principal.',
      };
  }
}

/**
 * Devuelve qué tipos de frutas normales existen actualmente en el mazo de Frutas
 * (o en el descarte si el mazo está vacío), útil para Raíz de la Abundancia.
 */
export function getSearchableFruitTypesInDeck(state: GameState): NormalFruitType[] {
  const source = state.fruitDeck.length > 0 ? state.fruitDeck : state.fruitDiscard;
  const set = new Set<NormalFruitType>();
  for (const c of source) {
    if (!c.isMega) {
      set.add(c.baseFruit);
    }
  }
  return Array.from(set);
}
