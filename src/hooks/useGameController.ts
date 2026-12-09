import { useCallback, useEffect, useState } from 'react';
import {
  applyCommand,
  createInitialGame,
  decideBotCommand,
  getActivePlayer,
  getExpectedActorId,
} from '../engine/index.ts';
import type { GameCommand, GameState } from '../engine/types.ts';

export type BotSpeed = 'normal' | 'fast';

export function useGameController() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [botSpeed, setBotSpeed] = useState<BotSpeed>('normal');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const startNewGame = useCallback((humanName = 'Tú') => {
    const fresh = createInitialGame({ humanName: humanName.trim() || 'Tú' });
    setGameState(fresh);
    setErrorMessage(null);
  }, []);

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
