import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Dices, Flame, Zap } from 'lucide-react';
import { getPlayerPoints } from '../engine/gameEngine.ts';
import type { CardAssetId, GameState, PlayerState } from '../engine/types.ts';
import {
  playBlenderHum,
  playDangerAlert,
  playDiceRoll,
  playFruitDrop,
  playPointEarned,
  playThunder,
  playVictoryFanfare,
} from '../utils/soundFX.ts';
import { BatAvatar } from './BatAvatar.tsx';
import { CardArtwork } from './CardArtwork.tsx';

/**
 * Devuelve true si el jugador está a 1 turno de ganar:
 * ya tiene 2 puntos O está preparando una Pulpa de fruta (3 puntos).
 */
export function isPlayerDangerClose(player: PlayerState): boolean {
  return (
    getPlayerPoints(player) >= 2 ||
    player.blender.inProgress?.drink === 'pulpa_fruta'
  );
}

type SpecialCardKey =
  | 'vampiro'
  | 'tormenta_electrica'
  | 'golpe_calor'
  | 'rata_ciega'
  | 'moho';

interface SpecialBannerEvent {
  id: number;
  cardId: SpecialCardKey;
  title: string;
  subtitle: string;
  effect: 'electric' | 'heat' | 'shake';
}

interface DangerBannerEvent {
  id: number;
  playerName: string;
  reason: string;
}

interface DiceRollEvent {
  id: number;
  value: number;
  label: string;
}

const DICE_FACE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 180, y: 0 },
};

const DICE_PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const DiceFace: React.FC<{ value: number; transform: string }> = ({
  value,
  transform,
}) => (
  <div
    style={{ transform, backfaceVisibility: 'hidden' }}
    className="absolute inset-0 flex items-center justify-center rounded-xl border-2 border-[#4a2b16] bg-gradient-to-br from-[#f7dcb4] to-[#d9a76c] shadow-inner"
  >
    <svg viewBox="0 0 100 100" className="h-full w-full">
      {(DICE_PIPS[value] ?? DICE_PIPS[1]).map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="9" fill="#2b1609" />
      ))}
    </svg>
  </div>
);

interface GameImpactOverlayProps {
  state: GameState;
  onShakePlayer: (playerId: string) => void;
}

export const GameImpactOverlay: React.FC<GameImpactOverlayProps> = ({
  state,
  onShakePlayer,
}) => {
  const [dangerBanner, setDangerBanner] = useState<DangerBannerEvent | null>(null);
  const [specialBanner, setSpecialBanner] = useState<SpecialBannerEvent | null>(null);
  const [diceEvent, setDiceEvent] = useState<DiceRollEvent | null>(null);
  const [comicVfx, setComicVfx] = useState<{
    id: number;
    kind: 'sparks' | 'smoke' | 'sonar' | 'dizzy' | 'shield';
  } | null>(null);

  const eventIdRef = useRef(1);
  const prevDangerIdsRef = useRef<Set<string>>(new Set());
  const prevDrinkCountsRef = useRef<Map<string, number>>(
    new Map(state.players.map((p) => [p.id, p.completedDrinks.length])),
  );
  const prevWinnerRef = useRef<string | null>(state.winnerId);
  const lastLogIdRef = useRef<string | null>(
    state.log.length > 0 ? state.log[state.log.length - 1].id : null,
  );
  const lastDiceSigRef = useRef<string | null>(null);

  // 1. Detectar jugadores que entran en peligro ("¡A 1 TURNO DE GANAR!")
  useEffect(() => {
    const currentDanger = new Set<string>();
    let newlyDangerous: PlayerState | null = null;

    for (const p of state.players) {
      if (isPlayerDangerClose(p)) {
        currentDanger.add(p.id);
        if (!prevDangerIdsRef.current.has(p.id) && !state.winnerId) {
          newlyDangerous = p;
        }
      }
    }
    prevDangerIdsRef.current = currentDanger;

    if (newlyDangerous) {
      const reason =
        newlyDangerous.blender.inProgress?.drink === 'pulpa_fruta'
          ? '¡Está preparando Pulpa de fruta (3 pts)!'
          : '¡Ya alcanzó 2 puntos en mesa!';
      setDangerBanner({
        id: eventIdRef.current++,
        playerName: newlyDangerous.name,
        reason,
      });
      playDangerAlert();
      const timer = window.setTimeout(() => setDangerBanner(null), 2200);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [state.players, state.winnerId]);

  // 2. Detectar bebidas completadas -> confeti sobre la zona del jugador + sonido
  useEffect(() => {
    const bots = state.players.filter((p) => p.isBot);
    for (const p of state.players) {
      const prevCount = prevDrinkCountsRef.current.get(p.id) ?? 0;
      if (p.completedDrinks.length > prevCount) {
        let originX = 0.5;
        let originY = 0.72;
        if (p.isBot) {
          const bIdx = bots.findIndex((b) => b.id === p.id);
          originX = bots.length === 2 ? (bIdx === 0 ? 0.28 : 0.72) : 0.2 + bIdx * 0.3;
          originY = 0.18;
        }
        try {
          void confetti({
            particleCount: 44,
            spread: 64,
            startVelocity: 26,
            origin: { x: originX, y: originY },
            colors: ['#f59e0b', '#22c55e', '#f472b6', '#38bdf8', '#fde047'],
            disableForReducedMotion: true,
          });
        } catch {
          // Ignorar si canvas-confetti no está disponible en entorno headless
        }
        playPointEarned();
      }
      prevDrinkCountsRef.current.set(p.id, p.completedDrinks.length);
    }
  }, [state.players]);

  // 3. Fanfarria y confeti de victoria
  useEffect(() => {
    if (state.winnerId && state.winnerId !== prevWinnerRef.current) {
      prevWinnerRef.current = state.winnerId;
      playVictoryFanfare();
      try {
        void confetti({
          particleCount: 85,
          spread: 95,
          origin: { x: 0.5, y: 0.52 },
          colors: ['#fbbf24', '#22c55e', '#f97316', '#38bdf8', '#f43f5e'],
          disableForReducedMotion: true,
        });
      } catch {
        // Ignorar
      }
    } else if (!state.winnerId) {
      prevWinnerRef.current = null;
    }
  }, [state.winnerId]);

  // 4. Dado 3D animado para Fertilizante, Moho y Ecolocalización
  useEffect(() => {
    const roll = state.lastDiceRoll;
    if (!roll) return;
    const sig = `${roll.playerId}-${roll.reason}-${roll.value}-${state.turnNumber}-${state.log.length}`;
    if (sig === lastDiceSigRef.current) return;
    lastDiceSigRef.current = sig;

    const actor = state.players.find((p) => p.id === roll.playerId);
    setDiceEvent({
      id: eventIdRef.current++,
      value: roll.value,
      label: `${actor?.name ?? 'Jugador'} • ${roll.reason}`,
    });
    playDiceRoll();

    const timer = window.setTimeout(() => setDiceEvent(null), 1650);
    return () => window.clearTimeout(timer);
  }, [state.lastDiceRoll, state.turnNumber, state.log.length, state.players]);

  // 5. Banners de cartas especiales (1.2s) + efectos visuales + sonidos de eventos del log
  useEffect(() => {
    if (state.log.length === 0) return;
    const lastId = lastLogIdRef.current;
    const lastIdx = lastId ? state.log.findIndex((e) => e.id === lastId) : state.log.length - 1;
    const newEntries = lastIdx >= 0 ? state.log.slice(lastIdx + 1) : [];
    lastLogIdRef.current = state.log[state.log.length - 1].id;

    if (newEntries.length === 0) return;

    let specialToShow: SpecialBannerEvent | null = null;
    let soundPlayed = false;

    for (const entry of newEntries) {
      const msg = entry.message.toLowerCase();

      const findTargetId = (): string | null => {
        for (const p of state.players) {
          if (p.id !== entry.actorId && entry.message.includes(p.name)) {
            return p.id;
          }
        }
        return null;
      };

      if (msg.includes('tormenta eléctrica') || msg.includes('tormenta electrica')) {
        specialToShow = {
          id: eventIdRef.current++,
          cardId: 'tormenta_electrica',
          title: '¡Tormenta Eléctrica!',
          subtitle: entry.message,
          effect: 'electric',
        };
        playThunder();
        soundPlayed = true;
      } else if (msg.includes('golpe de calor')) {
        specialToShow = {
          id: eventIdRef.current++,
          cardId: 'golpe_calor',
          title: '¡Golpe de Calor!',
          subtitle: entry.message,
          effect: 'heat',
        };
        playDangerAlert();
        soundPlayed = true;
      } else if (msg.includes('vampiro') && !msg.includes('bloquea')) {
        specialToShow = {
          id: eventIdRef.current++,
          cardId: 'vampiro',
          title: '¡Ataque de Vampiro!',
          subtitle: entry.message,
          effect: 'shake',
        };
        const targetId = findTargetId();
        if (targetId) onShakePlayer(targetId);
      } else if (msg.includes('rata ciega')) {
        specialToShow = {
          id: eventIdRef.current++,
          cardId: 'rata_ciega',
          title: '¡Rata Ciega!',
          subtitle: entry.message,
          effect: 'shake',
        };
        setComicVfx({ id: eventIdRef.current++, kind: 'dizzy' });
        const targetId = findTargetId();
        if (targetId) onShakePlayer(targetId);
      } else if (msg.includes('moho')) {
        specialToShow = {
          id: eventIdRef.current++,
          cardId: 'moho',
          title: '¡Plaga de Moho!',
          subtitle: entry.message,
          effect: 'shake',
        };
        setComicVfx({ id: eventIdRef.current++, kind: 'smoke' });
        const targetId = findTargetId();
        if (targetId) onShakePlayer(targetId);
      } else if (msg.includes('plaga') || msg.includes('mosca')) {
        setComicVfx({ id: eventIdRef.current++, kind: 'smoke' });
      } else if (msg.includes('ecolocalización') || msg.includes('ecolocalizacion')) {
        setComicVfx({ id: eventIdRef.current++, kind: 'sonar' });
      } else if (msg.includes('pesticida')) {
        setComicVfx({ id: eventIdRef.current++, kind: 'shield' });
      } else if (msg.includes('desconexión') || msg.includes('desconexion')) {
        setComicVfx({ id: eventIdRef.current++, kind: 'sparks' });
        if (!soundPlayed) {
          playThunder();
          soundPlayed = true;
        }
      } else if (entry.category === 'blender' && msg.includes('inicia')) {
        if (!soundPlayed) {
          playBlenderHum();
          soundPlayed = true;
        }
      } else if (entry.category === 'draw') {
        if (!soundPlayed) {
          playFruitDrop();
          soundPlayed = true;
        }
      }
    }

    if (specialToShow?.cardId === 'tormenta_electrica') {
      setComicVfx({ id: eventIdRef.current++, kind: 'sparks' });
    }

    const timers: number[] = [];
    if (specialToShow) {
      setSpecialBanner(specialToShow);
      timers.push(window.setTimeout(() => setSpecialBanner(null), 1200));
    }
    timers.push(window.setTimeout(() => setComicVfx(null), 1150));

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [state.log, state.players, onShakePlayer]);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {/* VFX estilo caricatura/cómic con trazo negro grueso */}
      <AnimatePresence>
        {comicVfx && (
          <motion.div
            key={`comic-${comicVfx.id}`}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.15 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-40 flex items-center justify-center"
          >
            {comicVfx.kind === 'sparks' && (
              <svg viewBox="0 0 220 220" className="h-56 w-56 drop-shadow-xl">
                <polygon
                  points="118,16 74,106 112,106 96,204 154,94 114,94"
                  fill="#fde047"
                  stroke="#160d07"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
                <polygon
                  points="44,64 62,84 36,96 68,116 42,126"
                  fill="#38bdf8"
                  stroke="#160d07"
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
                <polygon
                  points="182,58 164,78 190,92 162,110"
                  fill="#38bdf8"
                  stroke="#160d07"
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {comicVfx.kind === 'smoke' && (
              <svg viewBox="0 0 240 160" className="h-44 w-64 drop-shadow-xl">
                <g fill="#c2c9a9" stroke="#160d07" strokeWidth="6" strokeLinejoin="round">
                  <circle cx="72" cy="92" r="34" />
                  <circle cx="122" cy="70" r="44" />
                  <circle cx="170" cy="94" r="32" />
                  <circle cx="114" cy="108" r="28" />
                </g>
              </svg>
            )}
            {comicVfx.kind === 'sonar' && (
              <svg viewBox="0 0 220 220" className="h-60 w-60">
                <circle cx="110" cy="110" r="36" fill="none" stroke="#ef4444" strokeWidth="8" />
                <circle cx="110" cy="110" r="66" fill="none" stroke="#160d07" strokeWidth="11" />
                <circle cx="110" cy="110" r="66" fill="none" stroke="#ef4444" strokeWidth="6" />
                <circle cx="110" cy="110" r="96" fill="none" stroke="#ef4444" strokeWidth="5" strokeDasharray="16 10" />
              </svg>
            )}
            {comicVfx.kind === 'dizzy' && (
              <svg viewBox="0 0 220 140" className="h-36 w-56 drop-shadow-xl">
                <ellipse cx="110" cy="74" rx="76" ry="24" fill="none" stroke="#160d07" strokeWidth="8" />
                <ellipse cx="110" cy="74" rx="76" ry="24" fill="none" stroke="#fde047" strokeWidth="4" strokeDasharray="14 8" />
                <polygon points="48,46 54,60 68,62 57,72 60,86 48,79 36,86 39,72 28,62 42,60" fill="#fde047" stroke="#160d07" strokeWidth="4" />
                <polygon points="172,42 178,56 192,58 181,68 184,82 172,75 160,82 163,68 152,58 166,56" fill="#fb923c" stroke="#160d07" strokeWidth="4" />
              </svg>
            )}
            {comicVfx.kind === 'shield' && (
              <svg viewBox="0 0 200 200" className="h-48 w-48 drop-shadow-xl">
                <circle cx="100" cy="100" r="76" fill="#22c55e" fillOpacity="0.32" stroke="#160d07" strokeWidth="7" />
                <circle cx="100" cy="100" r="71" fill="none" stroke="#4ade80" strokeWidth="5" />
                <path d="M58 72 Q76 52 104 54" fill="none" stroke="#dcfce7" strokeWidth="8" strokeLinecap="round" />
              </svg>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Efecto de pantalla: Flash azul eléctrico (Tormenta Eléctrica) */}
      <AnimatePresence>
        {specialBanner?.effect === 'electric' && (
          <motion.div
            key={`flash-${specialBanner.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.72, 0.12, 0.55, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75 }}
            className="fixed inset-0 bg-sky-400/35 mix-blend-screen"
          />
        )}
      </AnimatePresence>

      {/* Efecto de pantalla: Borde naranja cálido (Golpe de Calor) */}
      <AnimatePresence>
        {specialBanner?.effect === 'heat' && (
          <motion.div
            key={`heat-${specialBanner.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 border-[6px] border-orange-500/80 shadow-[inset_0_0_70px_rgba(249,115,22,0.75)]"
          />
        )}
      </AnimatePresence>

      {/* Banner dramático estilo UNO: "¡ALERTA: A 1 TURNO DE GANAR!" */}
      <AnimatePresence>
        {dangerBanner && (
          <motion.div
            key={`danger-${dangerBanner.id}`}
            initial={{ scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.08, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className="fixed inset-x-0 top-1/3 z-50 flex justify-center px-4"
          >
            <div className="flex w-full max-w-md items-center gap-3 rounded-3xl border-2 border-rose-400 bg-gradient-to-r from-rose-950/95 via-red-900/95 to-amber-900/95 px-4 py-3.5 shadow-[0_0_40px_rgba(244,63,94,0.8)] backdrop-blur-sm">
              <BatAvatar expression="feliz" size="md" dangerPulse />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
                  <AlertTriangle className="h-4 w-4 animate-bounce text-rose-300" />
                  ¡ALERTA: A 1 TURNO DE GANAR!
                </p>
                <p className="truncate font-display text-lg font-extrabold text-white">
                  {dangerBanner.playerName}
                </p>
                <p className="text-xs font-medium text-rose-100">{dangerBanner.reason}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Banner rápido de carta especial (1.2s) entrando de lado con carta gigante */}
      <AnimatePresence>
        {specialBanner && (
          <motion.div
            key={`special-${specialBanner.id}`}
            initial={{ x: '-100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '110%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="fixed inset-x-0 top-[22%] z-50 flex justify-center px-4"
          >
            <div
              className={`flex w-full max-w-md items-center gap-3.5 rounded-3xl border-2 px-4 py-3 shadow-2xl backdrop-blur-sm ${
                specialBanner.effect === 'electric'
                  ? 'border-sky-400 bg-sky-950/92 shadow-sky-500/40'
                  : specialBanner.effect === 'heat'
                    ? 'border-orange-400 bg-orange-950/92 shadow-orange-500/40'
                    : 'border-rose-400/90 bg-[#271115]/92 shadow-rose-500/40'
              }`}
            >
              <motion.div
                initial={{ rotate: -14, scale: 0.8 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ duration: 0.25 }}
                className="shrink-0"
              >
                <CardArtwork
                  assetId={specialBanner.cardId as CardAssetId}
                  alt={specialBanner.title}
                  className="aspect-[2/3] w-24 sm:w-28"
                />
              </motion.div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  {specialBanner.effect === 'electric' && <Zap className="h-4 w-4 text-sky-300" />}
                  {specialBanner.effect === 'heat' && <Flame className="h-4 w-4 text-orange-300" />}
                  <span>Carta Especial</span>
                </div>
                <h3 className="mt-0.5 font-display text-xl font-extrabold text-white">
                  {specialBanner.title}
                </h3>
                <p className="mt-1 line-clamp-3 text-xs leading-snug text-stone-200">
                  {specialBanner.subtitle}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dado 3D animado girando y rebotando (Fertilizante, Moho, Ecolocalización) */}
      <AnimatePresence>
        {diceEvent && (
          <motion.div
            key={`dice-${diceEvent.id}`}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            className="fixed inset-x-0 bottom-[26%] z-50 flex flex-col items-center justify-center px-4"
          >
            <div
              className="flex flex-col items-center rounded-3xl border border-[#9e6730]/70 bg-[#22160d]/95 px-6 py-4 shadow-2xl backdrop-blur-sm"
              style={{ perspective: 700 }}
            >
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Dices className="h-4 w-4" />
                <span>{diceEvent.label}</span>
              </div>

              {/* Cubo 3D que gira y rebota antes de aterrizar en la cara del resultado */}
              <motion.div
                initial={{ y: -110 }}
                animate={{ y: [-110, 0, -34, 0, -10, 0] }}
                transition={{ duration: 0.78, ease: 'easeOut' }}
                className="relative h-16 w-16"
              >
                <motion.div
                  initial={{ rotateX: 0, rotateY: 0, rotateZ: 0 }}
                  animate={{
                    rotateX: 360 * 2 + (DICE_FACE_ROTATIONS[diceEvent.value]?.x ?? 0),
                    rotateY: 360 * 2 + (DICE_FACE_ROTATIONS[diceEvent.value]?.y ?? 0),
                    rotateZ: 0,
                  }}
                  transition={{ duration: 0.82, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className="relative h-16 w-16"
                >
                  <DiceFace value={1} transform="translateZ(32px)" />
                  <DiceFace value={6} transform="rotateY(180deg) translateZ(32px)" />
                  <DiceFace value={3} transform="rotateY(90deg) translateZ(32px)" />
                  <DiceFace value={4} transform="rotateY(-90deg) translateZ(32px)" />
                  <DiceFace value={2} transform="rotateX(90deg) translateZ(32px)" />
                  <DiceFace value={5} transform="rotateX(-90deg) translateZ(32px)" />
                </motion.div>
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65 }}
                className="mt-3 font-mono text-sm font-extrabold text-[#f7dcb4]"
              >
                Resultado: <span className="text-amber-400">{diceEvent.value}</span>
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
