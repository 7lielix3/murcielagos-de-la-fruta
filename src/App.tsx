import React, { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Box,
  Layers,
  LogOut,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CardCollectionModal } from './components/CardCollectionModal.tsx';
import { GameImpactOverlay } from './components/GameImpactOverlay.tsx';
import { GameLogDrawer } from './components/GameLogDrawer.tsx';
import { GameModalsHub, InspectedCardContext } from './components/modals/GameModalsHub.tsx';
import { PlayerHandDock } from './components/PlayerHandDock.tsx';
import { PlayerTableZone } from './components/PlayerTableZone.tsx';
import { RivalStrip } from './components/RivalStrip.tsx';
import { RulesModal } from './components/RulesModal.tsx';
import { StartScreen } from './components/StartScreen.tsx';
import { TableScene3D } from './components/TableScene3D.tsx';
import { useBotChatter } from './hooks/useBotChatter.ts';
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

  const { botBubbles, humanReaction, triggerPlayerReaction } = useBotChatter(gameState);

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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="relative h-dvh w-screen overflow-hidden"
          >
            {/* 1. ESCENARIO 3D COMO PROTAGONISTA (100% viewport en z-0) */}
            {is3DMode ? (
              <TableScene3D state={gameState!} />
            ) : (
              <div className="wood-forest-surface fixed inset-0 z-0" aria-hidden="true" />
            )}

            {/* Capa de impacto estilo UNO: alertas, banners, confeti y dado 3D */}
            <GameImpactOverlay
              state={gameState!}
              onShakePlayer={triggerShakePlayer}
            />

            {/* 2. CAPA HUD FLOTANTE ESTILO UNO (pointer-events-none, centro >=60% libre) */}
            <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between overflow-hidden">
              {/* ZONA SUPERIOR: Pill ultra-compacto centrado + Cápsulas de Bots en esquinas */}
              <div className="pointer-events-none flex flex-col items-center pt-2">
                {/* Barra superior ultra-compacta */}
                <header className="pointer-events-auto flex max-w-[96vw] items-center gap-2 rounded-full border border-[#9e6730]/50 bg-black/55 px-3 py-1.5 text-[11px] shadow-lg backdrop-blur-sm sm:gap-3 sm:px-4">
                  {/* Contadores de mazos */}
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold sm:text-[11px]">
                    <span title="Mazo de Frutas" className="text-emerald-300">
                      🍎{gameState!.fruitDeck.length}
                    </span>
                    <span title="Mazo de Objetos" className="text-amber-300">
                      🃏{gameState!.objectDeck.length}
                    </span>
                    <span title="Reserva Mega Frutas" className="text-fuchsia-300">
                      ⭐{gameState!.megaFruitReserve.length}
                    </span>
                  </div>

                  <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />

                  {/* Ronda / Turno */}
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-mono text-[10px] text-emerald-300/90">
                      R{gameState!.roundNumber}
                    </span>
                    <h1 className="max-w-[92px] truncate font-semibold text-[#f7dcb4] sm:max-w-[140px]">
                      {activePlayer!.name.replace(/\s*\(Bot \d\)/i, '')}
                    </h1>
                  </div>

                  <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />

                  {/* Botones de ícono: 3D, Audio, Reglas, Salir */}
                  <div className="flex items-center gap-1">
                    <button
                      id="btn-toggle-3d-mode"
                      type="button"
                      onClick={toggle3DMode}
                      aria-label={is3DMode ? 'Cambiar a 2D ligero' : 'Activar modo 3D'}
                      title={is3DMode ? 'Modo 3D activo (clic para 2D ligero)' : 'Modo 2D ligero (clic para 3D)'}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition ${
                        is3DMode
                          ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
                          : 'border-white/15 bg-white/5 text-stone-300'
                      }`}
                    >
                      {is3DMode ? <Box className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
                    </button>

                    <button
                      id="btn-toggle-sound"
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? 'Activar sonido' : 'Silenciar sonido'}
                      title={isMuted ? 'Activar audio' : 'Silenciar audio'}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition ${
                        isMuted
                          ? 'border-white/10 bg-white/5 text-stone-400'
                          : 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                      }`}
                    >
                      {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    </button>

                    <button
                      id="btn-open-rules-match"
                      type="button"
                      onClick={() => setIsRulesOpen(true)}
                      aria-label="Cómo jugar"
                      title="Reglas y Recetas"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#f7dcb4] transition hover:border-amber-400/60"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                    </button>

                    <button
                      id="btn-exit-match"
                      type="button"
                      onClick={returnToTitle}
                      aria-label="Salir al menú"
                      title="Volver al Menú Principal"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/40 bg-rose-950/50 text-rose-200 transition hover:bg-rose-900/70"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </header>

                {/* Alerta transitoria de regla */}
                {errorMessage && (
                  <div
                    role="alert"
                    className="pointer-events-auto mt-1.5 flex items-center gap-2 rounded-full border border-rose-400/70 bg-rose-950/90 px-3.5 py-1 text-xs font-semibold text-rose-100 shadow-lg backdrop-blur-sm"
                  >
                    <span>{errorMessage}</span>
                    <button type="button" onClick={clearError} className="font-bold text-rose-200">
                      ✕
                    </button>
                  </div>
                )}

                {/* Rivales (Cápsulas compactas flotando en esquinas superiores) */}
                <RivalStrip
                  state={gameState!}
                  bots={botPlayers}
                  activePlayerId={activePlayer!.id}
                  expectedActorId={expectedActorId}
                  shakenPlayerId={shakenPlayerId}
                  botBubbles={botBubbles}
                />
              </div>

              {/* ÁREA CENTRAL LIBRE (>=60% de la pantalla) PARA EL ESCENARIO 3D */}
              <div className="pointer-events-none flex-1" aria-hidden="true" />

              {/* ZONA INFERIOR: Widget compacto esquina izq + Mano en abanico centro + Pasar Turno esquina der */}
              <div className="pointer-events-none flex flex-col items-stretch gap-1 px-2.5 pb-2 sm:flex-row sm:items-end sm:justify-between sm:px-4 sm:pb-3">
                {/* Esquina inferior izquierda: Tu estado, frutas y Licuar */}
                <div className="self-start">
                  <PlayerTableZone
                    state={gameState!}
                    player={humanPlayer!}
                    isHumanMainTurn={isHumanMainTurn}
                    isShaken={shakenPlayerId === humanPlayer!.id}
                    humanReaction={humanReaction}
                    onSendReaction={triggerPlayerReaction}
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

                {/* Centro inferior: Mano en abanico 100% transparente + botón Pasar Turno en esquina derecha */}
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
              </div>
            </div>

            {/* Historial colapsable flotante en borde derecho + toast discreto */}
            <GameLogDrawer
              entries={gameState!.log}
              isOpenMobile={isLogOpenMobile}
              onOpen={() => setIsLogOpenMobile(true)}
              onCloseMobile={() => setIsLogOpenMobile(false)}
            />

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
