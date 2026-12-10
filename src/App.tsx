import React, { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, Layers, Volume2, VolumeX } from 'lucide-react';
import { CardCollectionModal } from './components/CardCollectionModal.tsx';
import { GameImpactOverlay } from './components/GameImpactOverlay.tsx';
import { GameLogDrawer } from './components/GameLogDrawer.tsx';
import { GameModalsHub, InspectedCardContext } from './components/modals/GameModalsHub.tsx';
import { PlayerHandDock } from './components/PlayerHandDock.tsx';
import { PlayerTableZone } from './components/PlayerTableZone.tsx';
import { RivalStrip } from './components/RivalStrip.tsx';
import { RulesModal } from './components/RulesModal.tsx';
import { StartScreen } from './components/StartScreen.tsx';
import { TableCenterBar } from './components/TableCenterBar.tsx';
import { TableScene3D } from './components/TableScene3D.tsx';
import { useGameController } from './hooks/useGameController.ts';
import { isSoundMuted, toggleSoundMuted } from './utils/soundFX.ts';

export const App: React.FC = () => {
  const {
    gameState,
    botSpeed,
    setBotSpeed,
    botCount,
    setBotCount,
    errorMessage,
    clearError,
    startNewGame,
    returnToTitle,
    dispatchCommand,
    humanPlayer,
    botPlayers,
    activePlayer,
    expectedActorId,
    isHumanMainTurn,
  } = useGameController();

  const [isBlenderOpen, setIsBlenderOpen] = useState(false);
  const [isLogOpenMobile, setIsLogOpenMobile] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [isCollectionOpen, setIsCollectionOpen] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<InspectedCardContext | null>(null);
  const [shakenPlayerId, setShakenPlayerId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(() => isSoundMuted());
  const [is3DMode, setIs3DMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('murcielagos_3d_mode');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const handleToggleMute = () => {
    setIsMuted(toggleSoundMuted());
  };

  const triggerShakePlayer = useCallback((playerId: string) => {
    setShakenPlayerId(playerId);
    window.setTimeout(() => {
      setShakenPlayerId((curr) => (curr === playerId ? null : curr));
    }, 620);
  }, []);

  const toggle3DMode = () => {
    setIs3DMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('murcielagos_3d_mode', String(next));
      } catch {
        // Ignorar errores de almacenamiento privado
      }
      return next;
    });
  };

  const isInMatch = Boolean(gameState && humanPlayer && activePlayer);

  return (
    <>
      <AnimatePresence mode="wait">
        {!isInMatch ? (
          <motion.div
            key="screen-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.25 }}
          >
            <StartScreen
              botSpeed={botSpeed}
              botCount={botCount}
              onChangeBotSpeed={setBotSpeed}
              onChangeBotCount={setBotCount}
              onStartGame={(name, count) => startNewGame(name, count)}
              onOpenCollection={() => setIsCollectionOpen(true)}
              onOpenRules={() => setIsRulesOpen(true)}
            />
          </motion.div>
        ) : (
          <motion.div
            key="screen-match"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className={`relative flex min-h-dvh flex-col lg:h-dvh lg:flex-row lg:overflow-hidden ${
              is3DMode ? 'bg-transparent' : 'canopy-surface'
            }`}
          >
            {/* Escenario 3D interactivo de fondo (se desmonta en modo 2D ligero) */}
            {is3DMode && <TableScene3D state={gameState!} />}

            {/* Capa de impacto estilo UNO: alertas, banners de cartas, confeti y dado 3D */}
            <GameImpactOverlay
              state={gameState!}
              onShakePlayer={triggerShakePlayer}
            />

            {/* Columna principal del tablero mobile-first */}
            <main className="relative z-10 flex min-w-0 flex-1 flex-col justify-between lg:overflow-y-auto">
              <div>
                {/* Barra superior accesible con h1 único en partida, toggle 3D/2D y audio */}
                <header className="flex items-center justify-between gap-2 border-b border-emerald-900/60 bg-[#08100d]/85 px-3 py-2 backdrop-blur-xs sm:px-4">
                  <h1 className="truncate font-display text-sm font-bold text-amber-300 sm:text-base">
                    Murciélagos de la Fruta
                  </h1>
                  <div className="flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap sm:gap-2">
                    <button
                      id="btn-toggle-3d-mode"
                      type="button"
                      onClick={toggle3DMode}
                      title={
                        is3DMode
                          ? 'Cambiar a modo 2D ligero para ahorrar batería'
                          : 'Activar escenario interactivo 3D'
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                        is3DMode
                          ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                          : 'border-emerald-700/70 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900/80'
                      }`}
                    >
                      {is3DMode ? (
                        <>
                          <Box className="h-3.5 w-3.5" />
                          <span>3D</span>
                        </>
                      ) : (
                        <>
                          <Layers className="h-3.5 w-3.5" />
                          <span>2D ligero</span>
                        </>
                      )}
                    </button>
                    <button
                      id="btn-toggle-sound"
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? 'Activar sonido' : 'Silenciar sonido'}
                      title={isMuted ? 'Activar efectos de sonido' : 'Silenciar efectos de sonido'}
                      className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition ${
                        isMuted
                          ? 'border-stone-700 bg-stone-900/80 text-stone-400 hover:text-stone-200'
                          : 'border-emerald-700/70 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900/80'
                      }`}
                    >
                      {isMuted ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <span className="hidden font-mono text-[11px] text-emerald-300 sm:inline">
                      Ronda {gameState!.roundNumber}
                    </span>
                    <span className="rounded-md bg-emerald-950/90 px-2 py-0.5 font-semibold text-amber-200">
                      {activePlayer!.name}
                    </span>
                  </div>
                </header>

                {/* Alerta de error de regla en caso de selección inválida */}
                {errorMessage && (
                  <div
                    role="alert"
                    className="mx-2.5 mt-2 flex items-center justify-between rounded-xl border border-rose-500/60 bg-rose-950/80 px-3 py-2 text-xs text-rose-100 sm:mx-4"
                  >
                    <span>{errorMessage}</span>
                    <button
                      type="button"
                      onClick={clearError}
                      className="ml-2 font-bold text-rose-200"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Rivales (2 o 3 Bots) */}
                <RivalStrip
                  state={gameState!}
                  bots={botPlayers}
                  activePlayerId={activePlayer!.id}
                  expectedActorId={expectedActorId}
                  shakenPlayerId={shakenPlayerId}
                />

                {/* Mazos centrales, Reserva Mega Frutas y último evento */}
                <TableCenterBar
                  state={gameState!}
                  onOpenLog={() => setIsLogOpenMobile((prev) => !prev)}
                  onOpenRules={() => setIsRulesOpen(true)}
                  onRestart={returnToTitle}
                />

                {/* Mesa visible del Jugador Humano */}
                <PlayerTableZone
                  state={gameState!}
                  player={humanPlayer!}
                  isHumanMainTurn={isHumanMainTurn}
                  isShaken={shakenPlayerId === humanPlayer!.id}
                  onOpenBlenderSheet={() => setIsBlenderOpen(true)}
                  onDrinkJuice={(drinkInstanceId, reward) =>
                    dispatchCommand({
                      type: 'DRINK_JUICE_ACTION',
                      playerId: humanPlayer!.id,
                      drinkInstanceId,
                      reward,
                    })
                  }
                />
              </div>

              {/* Mano oculta del Jugador Humano */}
              <PlayerHandDock
                state={gameState!}
                human={humanPlayer!}
                isHumanMainTurn={isHumanMainTurn}
                onRevealBlindCard={(cardInstanceId) =>
                  dispatchCommand({
                    type: 'REVEAL_BLIND_CARD',
                    playerId: humanPlayer!.id,
                    cardInstanceId,
                  })
                }
                onSkipBlindReveal={() =>
                  dispatchCommand({
                    type: 'SKIP_BLIND_REVEAL',
                    playerId: humanPlayer!.id,
                  })
                }
                onPlayObject={(cardInstanceId, payload) =>
                  dispatchCommand({
                    type: 'PLAY_OBJECT',
                    playerId: humanPlayer!.id,
                    cardInstanceId,
                    payload,
                  })
                }
                onPassTurn={() =>
                  dispatchCommand({
                    type: 'PASS_TURN',
                    playerId: humanPlayer!.id,
                  })
                }
              />
            </main>

            {/* Registro de Eventos (Game Log) */}
            <div className="relative z-10 flex">
              <GameLogDrawer
                entries={gameState!.log}
                isOpenMobile={isLogOpenMobile}
                onCloseMobile={() => setIsLogOpenMobile(false)}
              />
            </div>

            {/* Hub de Modales Interactivos (Reacciones, Selección de Objetivos, Blender, Fin de Partida) */}
            <GameModalsHub
              state={gameState!}
              human={humanPlayer!}
              isHumanMainTurn={isHumanMainTurn}
              isBlenderOpen={isBlenderOpen}
              onCloseBlender={() => setIsBlenderOpen(false)}
              inspectedCard={inspectedCard}
              onCloseInspectedCard={() => setInspectedCard(null)}
              onDispatch={dispatchCommand}
              onPlayAgain={() => startNewGame(humanPlayer!.name, botCount)}
              onOpenLog={() => setIsLogOpenMobile(true)}
              onPlayObject={(cardInstanceId, payload) =>
                dispatchCommand({
                  type: 'PLAY_OBJECT',
                  playerId: humanPlayer!.id,
                  cardInstanceId,
                  payload,
                })
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Galería Colección de Cartas */}
      <CardCollectionModal
        isOpen={isCollectionOpen}
        onClose={() => setIsCollectionOpen(false)}
      />

      {/* Guía Cómo Jugar */}
      <RulesModal isOpen={isRulesOpen} onClose={() => setIsRulesOpen(false)} />
    </>
  );
};

export default App;
