import { DRINK_RECIPES, POINTS_TO_WIN } from './constants.ts';
import {
  getActivePlayer,
  getPlayerById,
  getPlayerPoints,
  getSearchableFruitTypesInDeck,
} from './gameEngine.ts';
import { findAvailableRecipesForPlayer } from './recipes.ts';
import type {
  GameCommand,
  GameState,
  NormalFruitType,
  PlayerState,
  RngFn,
  TableFruitCard,
} from './types.ts';

function countFruitUnitsByType(
  fruits: readonly TableFruitCard[],
): Map<NormalFruitType, number> {
  const counts = new Map<NormalFruitType, number>();
  for (const f of fruits) {
    counts.set(f.baseFruit, (counts.get(f.baseFruit) ?? 0) + (f.isMega ? 2 : 1));
  }
  return counts;
}

function chooseLeastValuableFruits(
  player: PlayerState,
  count: number,
): TableFruitCard[] {
  const unitCounts = countFruitUnitsByType(player.tableFruits);
  const sorted = [...player.tableFruits].sort((a, b) => {
    // Conservar Mega Frutas siempre que sea posible
    if (a.isMega !== b.isMega) return Number(a.isMega) - Number(b.isMega);
    // Descartar primero frutas sueltas (menor acumulación hacia trío)
    const countA = unitCounts.get(a.baseFruit) ?? 0;
    const countB = unitCounts.get(b.baseFruit) ?? 0;
    return countA - countB;
  });
  return sorted.slice(0, count);
}

function chooseMostValuableRivalFruit(
  rival: PlayerState,
  preferForBot?: PlayerState,
): TableFruitCard | null {
  if (rival.tableFruits.length === 0) return null;
  const rivalCounts = countFruitUnitsByType(rival.tableFruits);
  const botCounts = preferForBot
    ? countFruitUnitsByType(preferForBot.tableFruits)
    : new Map<NormalFruitType, number>();

  const sorted = [...rival.tableFruits].sort((a, b) => {
    const scoreCard = (c: TableFruitCard) => {
      let score = c.isMega ? 10 : 3;
      score += (rivalCounts.get(c.baseFruit) ?? 0) * 2;
      if (preferForBot) {
        score += (botCounts.get(c.baseFruit) ?? 0) * 4;
      }
      return score;
    };
    return scoreCard(b) - scoreCard(a);
  });

  return sorted[0];
}

function rankRivalsByThreat(state: GameState, selfId: string): PlayerState[] {
  return state.players
    .filter((p) => p.id !== selfId)
    .sort((a, b) => {
      const threatScore = (p: PlayerState) => {
        let s = getPlayerPoints(p) * 10;
        if (p.blender.inProgress) {
          const pts = DRINK_RECIPES[p.blender.inProgress.drink].points;
          s += pts * 6 + Math.max(0, 4 - p.blender.inProgress.turnsRemaining) * 3;
        }
        s += p.tableFruits.reduce((acc, f) => acc + (f.isMega ? 2 : 1), 0);
        return s;
      };
      return threatScore(b) - threatScore(a);
    });
}

/**
 * Devuelve quién debe actuar ahora mismo en `state` (ya sea el jugador del turno o quien responde un prompt).
 */
export function getExpectedActorId(state: GameState): string | null {
  if (state.phase === 'GAME_OVER') return null;
  if (state.pendingPrompt) return state.pendingPrompt.responderId;
  return getActivePlayer(state).id;
}

/**
 * Decide de forma determinista/heurística el siguiente comando de un Bot
 * tanto para respuestas fuera de turno (reacciones, trueques, moho, golpe de calor)
 * como para su acción principal de turno.
 */
export function decideBotCommand(
  state: GameState,
  botId: string,
  _rng: RngFn = Math.random,
): GameCommand {
  const bot = getPlayerById(state, botId);
  if (!bot) {
    throw new Error(`Bot ${botId} no existe en la partida.`);
  }

  // 1. Revelación gratuita al inicio del turno por Rata Ciega
  if (state.phase === 'BLIND_REVEAL' && state.pendingPrompt?.kind === 'BLIND_FREE_REVEAL') {
    const hidden = bot.hand.find((c) => c.hiddenForOwner);
    if (hidden) {
      return {
        type: 'REVEAL_BLIND_CARD',
        playerId: botId,
        cardInstanceId: hidden.instanceId,
      };
    }
    return { type: 'SKIP_BLIND_REVEAL', playerId: botId };
  }

  // 2. Respuestas a ventanas de interrupción / reacciones
  if (state.phase === 'AWAITING_PROMPT' && state.pendingPrompt) {
    const prompt = state.pendingPrompt;

    switch (prompt.kind) {
      case 'REACTION_JUICE_SHIELD': {
        const hasPointsAtRisk = getPlayerPoints(bot) > 0;
        const craftingScoring =
          bot.blender.inProgress !== null &&
          DRINK_RECIPES[bot.blender.inProgress.drink].points > 0;
        const useJuice = hasPointsAtRisk || craftingScoring || bot.completedDrinks.length <= 1;
        return {
          type: 'RESPOND_JUICE_REACTION',
          playerId: botId,
          useJuice,
        };
      }

      case 'REACTION_BATTERY': {
        const hasDrinkRunning = bot.blender.inProgress !== null;
        const canCraftScoringSoon = findAvailableRecipesForPlayer(bot).some(
          (r) => DRINK_RECIPES[r.drink].points > 0,
        );
        return {
          type: 'RESPOND_BATTERY_REACTION',
          playerId: botId,
          useBattery: hasDrinkRunning || canCraftScoringSoon,
        };
      }

      case 'REACTION_GARLIC': {
        return {
          type: 'RESPOND_GARLIC_REACTION',
          playerId: botId,
          useGarlic: true,
        };
      }

      case 'HEATWAVE_DECISION': {
        // Priorizar beber Jugo (0 pts) antes que Agua (1 pt) o Batido (2 pts)
        const sortedDrinks = [...bot.completedDrinks].sort(
          (a, b) => a.points - b.points,
        );
        return {
          type: 'RESPOND_HEATWAVE_DRINK',
          playerId: botId,
          drinkInstanceId: sortedDrinks[0].instanceId,
        };
      }

      case 'MOLD_DISCARD_SELECTION': {
        const toDiscard = chooseLeastValuableFruits(bot, prompt.count);
        return {
          type: 'RESPOND_MOLD_DISCARD',
          playerId: botId,
          fruitInstanceIds: toDiscard.map((f) => f.instanceId),
        };
      }

      case 'MOLD_OVERFLOW_TARGET': {
        const candidates = prompt.eligibleTargetIds
          .map((id) => getPlayerById(state, id)!)
          .filter(Boolean)
          .sort((a, b) => getPlayerPoints(b) - getPlayerPoints(a));
        return {
          type: 'RESPOND_MOLD_OVERFLOW_TARGET',
          playerId: botId,
          targetPlayerId: candidates[0].id,
        };
      }

      case 'TRADE_RESPONSE': {
        const proposer = getPlayerById(state, prompt.proposerId);
        const offered = proposer?.tableFruits.find(
          (f) => f.instanceId === prompt.proposerFruitId,
        );
        const requested = bot.tableFruits.find(
          (f) => f.instanceId === prompt.responderFruitId,
        );
        if (!offered || !requested) {
          return { type: 'RESPOND_TRADE', playerId: botId, accept: false };
        }
        // Nunca entregar una Mega Fruta por una normal
        if (requested.isMega && !offered.isMega) {
          return { type: 'RESPOND_TRADE', playerId: botId, accept: false };
        }
        const botUnits = countFruitUnitsByType(bot.tableFruits);
        const gainMatches = botUnits.get(offered.baseFruit) ?? 0;
        const lossMatches = (botUnits.get(requested.baseFruit) ?? 1) - (requested.isMega ? 2 : 1);

        const proposerUnits = proposer
          ? countFruitUnitsByType(proposer.tableFruits)
          : new Map<NormalFruitType, number>();
        const helpsProposerTrio = (proposerUnits.get(requested.baseFruit) ?? 0) >= 2;

        const accept =
          (offered.isMega && !requested.isMega) ||
          (gainMatches > lossMatches && !helpsProposerTrio);
        return { type: 'RESPOND_TRADE', playerId: botId, accept };
      }

      case 'BLIND_FREE_REVEAL': {
        const hidden = bot.hand.find((c) => c.hiddenForOwner);
        return hidden
          ? {
              type: 'REVEAL_BLIND_CARD',
              playerId: botId,
              cardInstanceId: hidden.instanceId,
            }
          : { type: 'SKIP_BLIND_REVEAL', playerId: botId };
      }
    }
  }

  // 3. Acción principal del turno del Bot
  const currentPoints = getPlayerPoints(bot);
  const availableRecipes = findAvailableRecipesForPlayer(bot);
  const revealedHand = bot.hand.filter((c) => !c.hiddenForOwner);
  const rivalsByThreat = rankRivalsByThreat(state, botId);
  const vulnerableRivals = rivalsByThreat.filter((r) => !r.hasPesticide);

  // Prioridad A: Si tiene Sed y puede preparar Jugo rápido (1 turno, barato) para limpiarse la Sed sin gastar 3 frutas
  if (bot.hasThirst) {
    const juiceRecipe = availableRecipes.find((r) => r.drink === 'jugo');
    if (juiceRecipe) {
      return {
        type: 'START_BLENDER',
        playerId: botId,
        drink: juiceRecipe.drink,
        fruitInstanceIds: juiceRecipe.fruitInstanceIds,
        ingredientCardId: juiceRecipe.ingredientCardId,
      };
    }
  }

  // Prioridad B: Iniciar receta que otorgue la victoria al completarse (si no tiene Sed)
  if (!bot.hasThirst) {
    const winningRecipes = availableRecipes
      .filter((r) => currentPoints + DRINK_RECIPES[r.drink].points >= POINTS_TO_WIN)
      .sort(
        (a, b) =>
          DRINK_RECIPES[a.drink].turns - DRINK_RECIPES[b.drink].turns ||
          DRINK_RECIPES[b.drink].points - DRINK_RECIPES[a.drink].points,
      );

    if (winningRecipes.length > 0) {
      const bestWin = winningRecipes[0];
      return {
        type: 'START_BLENDER',
        playerId: botId,
        drink: bestWin.drink,
        fruitInstanceIds: bestWin.fruitInstanceIds,
        ingredientCardId: bestWin.ingredientCardId,
      };
    }
  }

  // Prioridad C: Sabotear emergencia si un rival está preparando una bebida con puntos (especialmente victoria inminente)
  const dangerousBlendingRival = vulnerableRivals.find((r) => {
    if (!r.blender.inProgress) return false;
    const job = r.blender.inProgress;
    const pts = DRINK_RECIPES[job.drink].points;
    return pts >= 2 || getPlayerPoints(r) + pts >= POINTS_TO_WIN;
  });

  if (dangerousBlendingRival) {
    const garlicCard = revealedHand.find((c) => c.type === 'ajo');
    if (garlicCard) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: garlicCard.instanceId,
        payload: {
          objectType: 'ajo',
          targetPlayerId: dangerousBlendingRival.id,
        },
      };
    }

    const unplugCard = revealedHand.find((c) => c.type === 'desconexion');
    if (unplugCard && !dangerousBlendingRival.blender.isPaused) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: unplugCard.instanceId,
        payload: {
          objectType: 'desconexion',
          targetPlayerId: dangerousBlendingRival.id,
        },
      };
    }

    const stormCard = revealedHand.find((c) => c.type === 'tormenta_electrica');
    if (
      stormCard &&
      !dangerousBlendingRival.blender.isPaused &&
      bot.blender.inProgress === null
    ) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: stormCard.instanceId,
        payload: { objectType: 'tormenta_electrica' },
      };
    }
  }

  // Prioridad D: Si ya está licuando Pulpa o Batido, protegerse con Pesticida
  if (
    bot.blender.inProgress &&
    DRINK_RECIPES[bot.blender.inProgress.drink].points >= 2 &&
    !bot.hasPesticide
  ) {
    const pesticideCard = revealedHand.find((c) => c.type === 'pesticida');
    if (pesticideCard) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: pesticideCard.instanceId,
        payload: { objectType: 'pesticida' },
      };
    }
  }

  // Prioridad E: Iniciar Batido (2 pts), Pulpa (3 pts) o Agua de fruta (1 pt)
  const scoringRecipes = availableRecipes
    .filter((r) => DRINK_RECIPES[r.drink].points > 0)
    .sort((a, b) => {
      const effA = DRINK_RECIPES[a.drink].points / DRINK_RECIPES[a.drink].turns;
      const effB = DRINK_RECIPES[b.drink].points / DRINK_RECIPES[b.drink].turns;
      return effB - effA;
    });

  if (scoringRecipes.length > 0) {
    const chosen = scoringRecipes[0];
    return {
      type: 'START_BLENDER',
      playerId: botId,
      drink: chosen.drink,
      fruitInstanceIds: chosen.fruitInstanceIds,
      ingredientCardId: chosen.ingredientCardId,
    };
  }

  // Prioridad F: Si el bot sufre Rata Ciega con >= 1 carta oculta y tiene Ecolocalización revelada, destaparse
  const blindCount = bot.hand.filter((c) => c.hiddenForOwner).length;
  const echoCard = revealedHand.find((c) => c.type === 'ecolocalizacion');
  if (echoCard && blindCount >= 1) {
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: echoCard.instanceId,
      payload: {
        objectType: 'ecolocalizacion',
        targetPlayerId: botId,
      },
    };
  }

  // Prioridad G: Aceleración de frutas (Hormonas Vegetales / Raíz de la Abundancia)
  const botFruitCounts = countFruitUnitsByType(bot.tableFruits);

  const hormonesCard = revealedHand.find((c) => c.type === 'hormonas_vegetales');
  if (hormonesCard && state.megaFruitReserve.length > 0) {
    const bestMega = [...state.megaFruitReserve].sort(
      (a, b) =>
        (botFruitCounts.get(b.baseFruit) ?? 0) -
        (botFruitCounts.get(a.baseFruit) ?? 0),
    )[0];
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: hormonesCard.instanceId,
      payload: {
        objectType: 'hormonas_vegetales',
        megaFruitType: bestMega.type as `mega_${NormalFruitType}`,
      },
    };
  }

  const rootCard = revealedHand.find((c) => c.type === 'raiz_abundancia');
  if (rootCard) {
    const searchable = getSearchableFruitTypesInDeck(state);
    const pairMatch = searchable.find((ft) => (botFruitCounts.get(ft) ?? 0) >= 2);
    if (pairMatch) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: rootCard.instanceId,
        payload: {
          objectType: 'raiz_abundancia',
          mode: 'PICK_ONE',
          chosenFruitType: pairMatch,
        },
      };
    }
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: rootCard.instanceId,
      payload: {
        objectType: 'raiz_abundancia',
        mode: 'DRAW_TWO',
      },
    };
  }

  // Prioridad H: Plaga (robar la mejor fruta de un rival vulnerable)
  const plagueCard = revealedHand.find((c) => c.type === 'plaga');
  const rivalWithFruits = vulnerableRivals.find((r) => r.tableFruits.length > 0);
  if (plagueCard && rivalWithFruits) {
    const targetFruit = chooseMostValuableRivalFruit(rivalWithFruits, bot);
    if (targetFruit) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: plagueCard.instanceId,
        payload: {
          objectType: 'plaga',
          targetPlayerId: rivalWithFruits.id,
          targetFruitId: targetFruit.instanceId,
        },
      };
    }
  }

  // Prioridad I: Golpe de Calor si algún rival tiene bebidas con puntos y el bot no pierde puntos (o tiene Jugo)
  const heatwaveCard = revealedHand.find((c) => c.type === 'golpe_calor');
  const botHasJuice = bot.completedDrinks.some((d) => d.type === 'jugo');
  const rivalHasPoints = rivalsByThreat.some((r) => getPlayerPoints(r) > 0);
  if (heatwaveCard && rivalHasPoints && (botHasJuice || currentPoints === 0)) {
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: heatwaveCard.instanceId,
      payload: { objectType: 'golpe_calor' },
    };
  }

  // Prioridad J: Sabotajes ofensivos
  const vampireCard = revealedHand.find((c) => c.type === 'vampiro');
  if (vampireCard && rivalsByThreat.length > 0) {
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: vampireCard.instanceId,
      payload: {
        objectType: 'vampiro',
        targetPlayerId: rivalsByThreat[0].id,
      },
    };
  }

  const anyBlendingRival = vulnerableRivals.find((r) => r.blender.inProgress !== null);
  const garlicSabotage = revealedHand.find((c) => c.type === 'ajo');
  if (garlicSabotage && anyBlendingRival) {
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: garlicSabotage.instanceId,
      payload: {
        objectType: 'ajo',
        targetPlayerId: anyBlendingRival.id,
      },
    };
  }

  const moldCard = revealedHand.find((c) => c.type === 'moho');
  const rivalManyFruits = vulnerableRivals.find((r) => r.tableFruits.length >= 2);
  if (moldCard && rivalManyFruits) {
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: moldCard.instanceId,
      payload: {
        objectType: 'moho',
        targetPlayerId: rivalManyFruits.id,
      },
    };
  }

  const flyCard = revealedHand.find((c) => c.type === 'mosca_fruta');
  if (flyCard && rivalWithFruits) {
    const targetFruit = chooseMostValuableRivalFruit(rivalWithFruits);
    if (targetFruit) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: flyCard.instanceId,
        payload: {
          objectType: 'mosca_fruta',
          targetPlayerId: rivalWithFruits.id,
          targetFruitId: targetFruit.instanceId,
        },
      };
    }
  }

  const blindRatCard = revealedHand.find((c) => c.type === 'rata_ciega');
  const rivalWithUnblindHand = rivalsByThreat.find(
    (r) => r.hand.some((c) => !c.hiddenForOwner) && r.hand.length >= 2,
  );
  if (blindRatCard && rivalWithUnblindHand) {
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: blindRatCard.instanceId,
      payload: {
        objectType: 'rata_ciega',
        targetPlayerId: rivalWithUnblindHand.id,
      },
    };
  }

  // Cambio / Trueque
  if (bot.tableFruits.length > 0 && rivalWithFruits) {
    const worstOwn = chooseLeastValuableFruits(bot, 1)[0];
    const bestRival = chooseMostValuableRivalFruit(rivalWithFruits, bot);
    if (
      worstOwn &&
      bestRival &&
      !worstOwn.isMega &&
      bestRival.baseFruit !== worstOwn.baseFruit &&
      (bestRival.isMega || (botFruitCounts.get(bestRival.baseFruit) ?? 0) >= 1)
    ) {
      const swapCard = revealedHand.find((c) => c.type === 'cambio');
      if (swapCard) {
        return {
          type: 'PLAY_OBJECT',
          playerId: botId,
          cardInstanceId: swapCard.instanceId,
          payload: {
            objectType: 'cambio',
            ownFruitId: worstOwn.instanceId,
            targetPlayerId: rivalWithFruits.id,
            targetFruitId: bestRival.instanceId,
          },
        };
      }

      const tradeCard = revealedHand.find((c) => c.type === 'trueque');
      const sig = `${rivalWithFruits.id}:${worstOwn.instanceId}:${bestRival.instanceId}`;
      if (tradeCard && !state.turnRejectedTrades.includes(sig)) {
        return {
          type: 'PLAY_OBJECT',
          playerId: botId,
          cardInstanceId: tradeCard.instanceId,
          payload: {
            objectType: 'trueque',
            ownFruitId: worstOwn.instanceId,
            targetPlayerId: rivalWithFruits.id,
            targetFruitId: bestRival.instanceId,
          },
        };
      }
    }
  }

  // Fertilizante, Abono, Beber Jugo, etc.
  const fertilizerCard = revealedHand.find((c) => c.type === 'fertilizante');
  if (fertilizerCard) {
    return {
      type: 'PLAY_OBJECT',
      playerId: botId,
      cardInstanceId: fertilizerCard.instanceId,
      payload: { objectType: 'fertilizante' },
    };
  }

  const compostCard = revealedHand.find((c) => c.type === 'abono');
  if (compostCard && bot.tableFruits.length > 0) {
    const expendable = chooseLeastValuableFruits(bot, 1)[0];
    if (expendable && !expendable.isMega && (botFruitCounts.get(expendable.baseFruit) ?? 0) === 1) {
      return {
        type: 'PLAY_OBJECT',
        playerId: botId,
        cardInstanceId: compostCard.instanceId,
        payload: {
          objectType: 'abono',
          discardFruitId: expendable.instanceId,
        },
      };
    }
  }

  const extraJuices = bot.completedDrinks.filter((d) => d.type === 'jugo');
  if (extraJuices.length >= 2 || (extraJuices.length === 1 && bot.tableFruits.length <= 1)) {
    return {
      type: 'DRINK_JUICE_ACTION',
      playerId: botId,
      drinkInstanceId: extraJuices[0].instanceId,
      reward: 'TWO_FRUITS',
    };
  }

  const juiceRecipe = availableRecipes.find((r) => r.drink === 'jugo');
  if (juiceRecipe && bot.tableFruits.length >= 2) {
    return {
      type: 'START_BLENDER',
      playerId: botId,
      drink: 'jugo',
      fruitInstanceIds: juiceRecipe.fruitInstanceIds,
      ingredientCardId: juiceRecipe.ingredientCardId,
    };
  }

  return { type: 'PASS_TURN', playerId: botId };
}
