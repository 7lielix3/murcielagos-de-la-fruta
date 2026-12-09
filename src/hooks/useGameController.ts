import { useCallback, useEffect, useState } from 'react';
import {
  applyCommand,
  createInitialGame,
  decideBotCommand,
  getActivePlayer,
  getExpectedActorId,
} from '../engine/index.ts';
import type { GameCommand, GameState, PlayerState } from '../engine/types.ts';

export type BotSpeed = 'normal' | 'fast';
export type BotCount = 2 | 3;

export function useGameController() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [botSpeed, setBotSpeed] = useState<BotSpeed>('normal');
  const [botCount, setBotCount] = useState<BotCount>(2);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const startNewGame = useCallback(
    (humanName = 'Tú', selectedBotCount?: BotCount) => {
      const count = selectedBotCount ?? botCount;
      setBotCount(count);
      const fresh = createInitialGame({ humanName: humanName.trim() || 'Tú' });

      if (count === 3) {
        const startingFruit = fresh.fruitDeck.pop();
        const extraBot: PlayerState = {
          id: 'bot_3',
          name: 'Pteropo (Bot 3)',
          isBot: true,
          botPersonality: 'tactical',
          tableFruits: startingFruit ? [startingFruit] : [],
          hand: [],
          hasPermanentBlender: true,
          blender: {
            inProgress: null,
            isPaused: false,
            isBlockedFromStarting: false,
          },
          completedDrinks: [],
          hasPesticide: false,
          hasThirst: false,
          skipNextTurn: false,
          pendingBonusFruits: 0,
        };
        fresh.players.push(extraBot);
        fresh.log.push({
          id: `log_extra_bot_${fresh.nextIdCounter++}`,
          turn: fresh.turnNumber,
          round: fresh.roundNumber,
          category: 'system',
          message: `🦇 ${extraBot.name} se une a la mesa (modo 3 bots).`,
          actorId: extraBot.id,
        });
      }

      setGameState(fresh);
      setErrorMessage(null);
    },
    [botCount],
  );

  const returnToTitle = useCallback(() => {
    setGameState(null);
    setErrorMessage(null);
  }, []);

  const dispatchCommand = useCallback((command: GameCommand): boolean => {
    let succeeded = false;
    setGameState((prev) => {
      if (!prev) return prev;
      const result = applyCommand(prev, command);
      if (result.error) {
        setErrorMessage(result.error);
        succeeded = false;
        return prev;
      }
      setErrorMessage(null);
      succeeded = true;
      return result.state;
    });
    return succeeded;
  }, []);

  // Limpiar mensajes de error transitorios automáticamente
  useEffect(() => {
    if (!errorMessage) return;
    const timer = window.setTimeout(() => setErrorMessage(null), 3800);
    return () => window.clearTimeout(timer);
  }, [errorMessage]);

  // Orquestar automáticamente turnos y reacciones de los 2 Bots
  useEffect(() => {
    if (!gameState || gameState.phase === 'GAME_OVER') return;

    const expectedActorId = getExpectedActorId(gameState);
    if (!expectedActorId || expectedActorId === 'human') return;

    const delayMs = botSpeed === 'fast' ? 350 : 900;
    const timer = window.setTimeout(() => {
      setGameState((current) => {
        if (!current || current.phase === 'GAME_OVER') return current;
        const actorNow = getExpectedActorId(current);
        if (!actorNow || actorNow === 'human') return current;

        const botCmd = decideBotCommand(current, actorNow);
        const res = applyCommand(current, botCmd);
        if (res.error) {
          // Salvaguarda: si alguna heurística fallase en turno principal, pasar turno limpiamente
          if (current.phase === 'MAIN_ACTION') {
            return applyCommand(current, { type: 'PASS_TURN', playerId: actorNow })
              .state;
          }
          return current;
        }
        return res.state;
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [gameState, botSpeed]);

  const humanPlayer = gameState?.players.find((p) => p.id === 'human') ?? null;
  const botPlayers = gameState?.players.filter((p) => p.isBot) ?? [];
  const activePlayer = gameState ? getActivePlayer(gameState) : null;
  const expectedActorId = gameState ? getExpectedActorId(gameState) : null;
  const isHumanMainTurn =
    Boolean(gameState) &&
    gameState?.phase === 'MAIN_ACTION' &&
    activePlayer?.id === 'human';

  return {
    gameState,
    botSpeed,
    setBotSpeed,
    botCount,
    setBotCount,
    errorMessage,
    clearError: () => setErrorMessage(null),
    startNewGame,
    returnToTitle,
    dispatchCommand,
    humanPlayer,
    botPlayers,
    activePlayer,
    expectedActorId,
    isHumanMainTurn,
  };
}
